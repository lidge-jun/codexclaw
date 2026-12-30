import { parseReceiptCliArgs } from "../src/receipt-cli.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { captureSourceIdentity } from "../src/source-identity.ts";
import { validateCheckReceipt } from "../src/check-gate.ts";
import type { State } from "../src/state.ts";

const EPOCH = "c-20260829000000-testep";
const SESSION = "test-session-0001";

/** A repo with a tracked source file and a tracked generated artifact. */
function repo(): string {
  const root = mkdtempSync(join(tmpdir(), "cxc-cg-"));
  const git = (...a: string[]) => execFileSync("git", a, { cwd: root, encoding: "utf8" });
  git("init", "-q");
  git("config", "user.email", "t@t");
  git("config", "user.name", "t");
  mkdirSync(join(root, "build"), { recursive: true });
  writeFileSync(join(root, "build", "graph.json"), '{"nodes":0}');
  writeFileSync(join(root, "src.txt"), "source");
  git("add", "-A");
  git("commit", "-qm", "init");
  return root;
}

/** Write a receipt the way `cxc receipt test` does, into the evidence root. */
function writeReceipt(root: string, generatedPaths?: string[]): string {
  const dir = join(root, ".codexclaw", "evidence", SESSION);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, "test-receipt.json");
  writeFileSync(
    path,
    JSON.stringify({
      kind: "test",
      sourceIdentity: captureSourceIdentity(root, {
        excludeCodexclawArtifacts: true,
        ...(generatedPaths ? { generatedPaths } : {}),
      }),
      command: "npm test",
      exitCode: 0,
      createdAt: new Date().toISOString(),
      ownerSessionId: SESSION,
      checkEpoch: EPOCH,
      ...(generatedPaths ? { generatedPaths } : {}),
    }),
  );
  return path;
}

function stateAtC(): State {
  // Only the two fields the gate reads; the cast keeps the fixture from tracking
  // every unrelated State field.
  return { phase: "C", checkEpoch: EPOCH } as unknown as State;
}

for (const [paths, change, accepted] of [
  [["build"], "build/graph.json", true],
  [["build"], "src.txt", false],
  [undefined, "build/graph.json", false],
  [["docs"], "build/graph.json", false],
  [["build/graph.json"], "build/graph.json", true],
  [["build/graph.json"], "build/other.json", false],
] as const) {
  test(`C->D checks ${change} with exclusions ${JSON.stringify(paths)}`, t => {
    const root = repo();
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const receipt = writeReceipt(root, paths && [...paths]);
    const check = () => validateCheckReceipt(stateAtC(), SESSION, receipt, root);
    assert.equal(check().ok, true);
    writeFileSync(join(root, change), "rewritten");
    const result = check();
    assert.equal(result.ok, accepted);
    if (!accepted && !result.ok) assert.match(result.reason, /source changed after the check ran/);
  });
}

test("a malformed generatedPaths list degrades to no exclusions, not a rejection", () => {
  const root = repo();
  try {
    const dir = join(root, ".codexclaw", "evidence", SESSION);
    mkdirSync(dir, { recursive: true });
    const path = join(dir, "test-receipt.json");
    writeFileSync(
      path,
      JSON.stringify({
        kind: "test",
        sourceIdentity: captureSourceIdentity(root, { excludeCodexclawArtifacts: true }),
        command: "npm test",
        exitCode: 0,
        createdAt: new Date().toISOString(),
        ownerSessionId: SESSION,
        checkEpoch: EPOCH,
        generatedPaths: [42, "", null],
      }),
    );
    // Unchanged tree: the receipt is still usable, so a bad list did not reject it.
    assert.equal(validateCheckReceipt(stateAtC(), SESSION, path, root).ok, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("--generated is repeatable and normalizes separators", () => {
  const args = parseReceiptCliArgs(
    ["test", "--session", "s1", "--generated", "build", "--generated", ".\\docs\\api", "--", "npm", "test"],
    "/unused",
  );
  assert.ok(!("error" in args));
  assert.deepEqual((args as { generated?: string[] }).generated, ["build", "docs/api"]);
  assert.deepEqual((args as { command: string[] }).command, ["npm", "test"]);
});

test("--generated without a value is a parse error, not a silent skip", () => {
  const args = parseReceiptCliArgs(["test", "--session", "s1", "--generated"], "/unused");
  assert.ok("error" in args);
  assert.match((args as { error: string }).error, /--generated needs a repo-relative path/);
});
