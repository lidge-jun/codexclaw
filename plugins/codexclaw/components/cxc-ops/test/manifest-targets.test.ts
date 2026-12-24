/**
 * manifest-targets: shared build/doctor validator (WP7 / plan 080).
 *
 * Expected messages are hardcoded, never derived from the module under test —
 * otherwise the oracle would just echo whatever the implementation produces
 * (TEST-ORACLE-INDEPENDENCE-01).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { supportsSymlinks, symlinkDirSync } from "../test-support/symlink-support.ts";
import { TargetParseError, validateManifestTargets } from "../src/manifest-targets.ts";
import { runDoctor } from "../src/doctor.ts";

const REPO_PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

interface RootOpts {
  /** the raw "hooks" manifest value; the key is left out when undefined is passed. */
  hooks?: unknown;
  /** dist files to actually create, relative to the plugin root. */
  present?: string[];
  mcpArgs?: string[];
  /** write these raw instead of valid JSON. */
  brokenManifest?: boolean;
  brokenMcpJson?: boolean;
  omitMcpFile?: boolean;
}

function makeRoot(opts: RootOpts = {}): string {
  const root = mkdtempSync(join(tmpdir(), "cxc-targets-"));
  mkdirSync(join(root, ".codex-plugin"), { recursive: true });
  writeFileSync(
    join(root, ".codex-plugin", "plugin.json"),
    opts.brokenManifest ? "{not json"
      : JSON.stringify({ name: "t", version: "0.0.1", hooks: "hooks" in opts ? opts.hooks : {}, mcpServers: "./.mcp.json" }),
  );

  if (!opts.omitMcpFile) {
    writeFileSync(
      join(root, ".mcp.json"),
      opts.brokenMcpJson ? "{not json" : JSON.stringify({ mcpServers: { t: { command: "node", args: opts.mcpArgs ?? [] } } }),
    );
  }

  for (const rel of opts.present ?? []) {
    const abs = join(root, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, "// stub\n");
  }
  return root;
}

// ---- A. guards --------------------------------------------------------------

const MUST_BE_EMPTY = { kind: "hook", message: 'plugin.json must declare "hooks": {} so that Codex loads no lifecycle hook' };

test("A1: only an empty object counts as no lifecycle hook", () => {
  assert.deepEqual(validateManifestTargets(makeRoot()), []);
  // [] , null and a missing field make Codex look for hooks/hooks.json.
  for (const hooks of [[], undefined, null, "./hooks/a.json", ["./hooks/a.json"], { Stop: [] }]) {
    assert.deepEqual(validateManifestTargets(makeRoot({ hooks })), [MUST_BE_EMPTY], JSON.stringify(hooks));
  }
});

test("A2: a hooks folder in the payload is refused", () => {
  const root = makeRoot();
  mkdirSync(join(root, "hooks"));
  assert.deepEqual(validateManifestTargets(root), [{ kind: "hook", message: "hooks/ must not exist in the payload" }]);
});

test("A5: a malformed manifest throws a hook-kinded SyntaxError", () => {
  const root = makeRoot({ brokenManifest: true });
  assert.throws(
    () => validateManifestTargets(root),
    (err: unknown) => {
      assert.ok(err instanceof SyntaxError, "must stay a SyntaxError for build compatibility");
      assert.ok(err instanceof TargetParseError);
      assert.equal(err.kind, "hook");
      assert.equal(err.path, join(root, ".codex-plugin", "plugin.json"));
      return true;
    },
  );
});

test("A3: manifest declares an mcp file that does not exist", () => {
  const root = makeRoot({ omitMcpFile: true });
  assert.deepEqual(validateManifestTargets(root), [
    { kind: "mcp", message: "manifest mcpServers file missing: ./.mcp.json" },
  ]);
});

test("A4: mcp args point at a missing dist file", () => {
  const root = makeRoot({ mcpArgs: ["./components/y/dist/mcp.js"] });
  assert.deepEqual(validateManifestTargets(root), [
    { kind: "mcp", message: "mcp server t references missing dist: ./components/y/dist/mcp.js" },
  ]);
});

test("A6: malformed mcp json throws an mcp-kinded SyntaxError", () => {
  const root = makeRoot({ brokenMcpJson: true });
  assert.throws(
    () => validateManifestTargets(root),
    (err: unknown) => {
      assert.ok(err instanceof SyntaxError);
      assert.ok(err instanceof TargetParseError);
      assert.equal(err.kind, "mcp");
      return true;
    },
  );
});

// ---- B. new checks ---------------------------------------------------------

test("B1: a zero-byte target is rejected", () => {
  const root = makeRoot({
    mcpArgs: ["./components/y/dist/mcp.js"],
  });
  mkdirSync(join(root, "components/y/dist"), { recursive: true });
  writeFileSync(join(root, "components/y/dist/mcp.js"), "");
  assert.deepEqual(validateManifestTargets(root), [
    { kind: "mcp", message: "target is empty: ./components/y/dist/mcp.js" },
  ]);
});

test("B2: a ../ target resolving outside the plugin root is rejected", () => {
  const root = makeRoot({ mcpArgs: ["../escape.js"] });
  writeFileSync(join(root, "..", "escape.js"), "// outside\n");
  assert.deepEqual(validateManifestTargets(root), [
    { kind: "mcp", message: "target escapes plugin root: ../escape.js" },
  ]);
});

test("B3: a symlink pointing outside the plugin root is rejected", (t) => {
  // escapesRoot compares realpaths, so linking the containing DIRECTORY reaches
  // the same guard as a leaf link and works unprivileged on Windows via junction.
  if (!supportsSymlinks().dir) {
    t.skip("directory links unavailable on this host: symlink escape of the plugin root not exercised");
    return;
  }
  const root = makeRoot({ mcpArgs: ["./components/x/dist/cli.js"] });
  const outside = mkdtempSync(join(tmpdir(), "cxc-outside-"));
  writeFileSync(join(outside, "cli.js"), "// elsewhere\n");
  mkdirSync(join(root, "components", "x"), { recursive: true });
  symlinkDirSync(outside, join(root, "components", "x", "dist"));
  assert.deepEqual(validateManifestTargets(root), [
    { kind: "mcp", message: "target escapes plugin root: ./components/x/dist/cli.js" },
  ]);
});

// ---- C. real installed-shape payload --------------------------------------

function copyRealPayload(): string {
  const root = join(mkdtempSync(join(tmpdir(), "cxc-payload-")), "codexclaw");
  cpSync(REPO_PLUGIN_ROOT, root, { recursive: true, dereference: true });
  return root;
}

test("C1: the real payload copied to a fresh absolute root validates clean", () => {
  const root = copyRealPayload();
  assert.deepEqual(validateManifestTargets(root), []);
});

test("C2: deleting a target referenced exactly once yields exactly one issue", () => {
  const root = copyRealPayload();
  rmSync(join(root, "components/subagent-config/dist/mcp.js"));
  const issues = validateManifestTargets(root);
  // 1 is hardcoded: .mcp.json names this file once.
  assert.equal(issues.length, 1);
  assert.equal(issues[0]?.kind, "mcp");
  assert.match(issues[0]?.message ?? "", /subagent-config\/dist\/mcp\.js/);
});

// ---- D. doctor integration -------------------------------------------------

test("D6: malformed manifest -> hooks FAIL, mcp-targets WARN not evaluated", () => {
  const root = makeRoot({ brokenManifest: true });
  const report = runDoctor(root);
  const hooks = report.checks.find((c) => c.name === "hooks");
  const mcp = report.checks.find((c) => c.name === "mcp-targets");
  assert.equal(hooks?.severity, "FAIL");
  assert.equal(mcp?.severity, "WARN");
  assert.match(mcp?.evidence ?? "", /not evaluated after hook parse failure/);
});

test("D7: malformed mcp json -> mcp-targets FAIL, hooks not blamed", () => {
  const root = makeRoot({ brokenMcpJson: true });
  const report = runDoctor(root);
  assert.equal(report.checks.find((c) => c.name === "mcp-targets")?.severity, "FAIL");
  assert.notEqual(report.checks.find((c) => c.name === "hooks")?.severity, "FAIL");
});

test("D8: a non-parse failure lands in a generic check, not hooks or mcp-targets", () => {
  const root = makeRoot();
  // Replace the MCP file with a directory: reading it raises EISDIR, which
  // carries no kind. chmod 000 would be a no-op under a root CI user.
  rmSync(join(root, ".mcp.json"));
  mkdirSync(join(root, ".mcp.json"));
  const report = runDoctor(root);
  const generic = report.checks.find((c) => c.name === "manifest-targets");
  assert.equal(generic?.severity, "FAIL");
  assert.equal(report.checks.find((c) => c.name === "hooks"), undefined);
  assert.equal(report.checks.find((c) => c.name === "mcp-targets"), undefined);
});
