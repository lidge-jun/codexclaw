#!/usr/bin/env node
/**
 * check-corrections.mjs — Deterministic `/correct` promotion fixture verifier.
 * Proves every registered correction fails on its bad fixture and passes on its good fixture.
 */
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, relative, isAbsolute, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { validateManifestTargets } from "../components/cxc-ops/dist/manifest-targets.js";
import { inspectSource, sizeFindings } from "./lint-discipline.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_PLUGIN_ROOT = resolve(HERE, "..");

function runEnforcer(enforcer, fixturePath, content) {
  if (enforcer === "lint-discipline:size") return sizeFindings(inspectSource(fixturePath, content));
  const groups = new Map([
    ["lint-discipline:comment", /^comment-/],
    ["lint-discipline:passthrough-wrapper", /^passthrough-wrapper$/],
    ["lint-discipline:single-reexport-shim", /^single-reexport-shim$/],
    ["lint-discipline:test-slop", /^test-/],
    ["lint-discipline:production", /^(empty-catch|prod-test-env)$/],
  ]);
  const pattern = groups.get(enforcer);
  if (pattern) return inspectSource(fixturePath, content).findings.filter(f => pattern.test(f.rule));
  if (enforcer === "devlog:no-non-md-artifacts" || enforcer === "manifest:no-lifecycle-hooks") {
    const root = mkdtempSync(join(tmpdir(), "cxc-correction-"));
    try {
      if (enforcer === "devlog:no-non-md-artifacts") return devlogFindings(root, JSON.parse(content).files);
      mkdirSync(join(root, ".codex-plugin"));
      writeFileSync(join(root, ".codex-plugin", "plugin.json"), content);
      return validateManifestTargets(root).filter(issue => issue.kind === "hook")
        .map(({ message }) => ({ rule: "no-lifecycle-hooks", line: 1, message }));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
  throw new Error(`Unknown enforcer '${enforcer}'`);
}

function devlogFindings(root, files) {
  if (!Array.isArray(files) || !files.length) throw new Error("Expected devlog fixture files");
  for (const file of files) {
    if (typeof file !== "string" || !/^devlog\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*$/.test(file)) {
      throw new Error("Invalid devlog fixture path");
    }
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, "", { flag: "wx" });
  }
  // gate imports this synchronous verifier. Isolate its module graph and devlog resolver.
  const code = 'const {checkDevlogHygiene} = await import(process.argv[1]); console.log(JSON.stringify(checkDevlogHygiene(process.cwd())))';
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", code, new URL("./gate.mjs", import.meta.url).href], {
    cwd: root, encoding: "utf8", env: { CODEXCLAW_STATE_MODE: "repo", CODEXCLAW_HOME: root, SystemRoot: process.env.SystemRoot },
  });
  const { violations } = JSON.parse(out);
  return violations.map(message => {
    if (!message.startsWith("devlog-hygiene: tracked non-Markdown file ")) throw new Error(message);
    return { rule: "devlog-hygiene", line: 1, message };
  });
}

function fixture(root, file) {
  const path = realpathSync(resolve(root, file));
  const rel = relative(root, path);
  if (rel.startsWith(".." + sep) || isAbsolute(rel) || !statSync(path).isFile()) {
    throw new Error(`Invalid fixture path: ${file}`);
  }
  return readFileSync(path, "utf8");
}

export function checkCorrections({ pluginRoot = DEFAULT_PLUGIN_ROOT, registryPath = join(pluginRoot, "corrections", "registry.json") } = {}) {
  try {
    return { registryPath, ...verifyRegistry(registryPath) };
  } catch (error) {
    return { registryPath, ok: false, checked: 0, violations: [error.message] };
  }
}

function verifyRegistry(registryPath) {
  if (!existsSync(registryPath)) {
    return { ok: false, checked: 0, violations: [`missing corrections registry: ${registryPath}`] };
  }
  const registry = JSON.parse(readFileSync(registryPath, "utf8"));
  const rules = Array.isArray(registry.rules) ? registry.rules : [];
  if (rules.length === 0) {
    return { ok: false, checked: 0, violations: ["corrections/registry.json has no rules"] };
  }
  const violations = [];
  const root = realpathSync(dirname(registryPath));
  for (const item of rules) {
    const expected = item.expectedRules;
    if (!Array.isArray(expected) || !expected.length || expected.some(id => typeof id !== "string" || !id.trim())) {
      violations.push(`${item.id}: expectedRules must be a nonempty array of rule IDs`);
      continue;
    }
    const badFindings = runEnforcer(item.enforcer, item.badFixture, fixture(root, item.badFixture));
    const actual = new Set(badFindings.map(f => f.rule));
    for (const id of expected) {
      if (!actual.has(id)) violations.push(`${item.id}: badFixture '${item.badFixture}' missing ${id}`);
    }
    for (const id of actual) {
      if (!expected.includes(id)) violations.push(`${item.id}: unexpected rule ${id} in badFixture`);
    }
    const goodFindings = runEnforcer(item.enforcer, item.goodFixture, fixture(root, item.goodFixture));
    if (goodFindings.length > 0) {
      violations.push(`${item.id}: goodFixture '${item.goodFixture}' unexpectedly FAILED: ${goodFindings.map((f) => f.message).join("; ")}`);
    }
  }
  return { ok: violations.length === 0, checked: rules.length, violations, rules };
}

const HELP = [
  "Usage: cxc correct [options]",
  "",
  "Verify promoted /correct rules against their red/green fixture pairs.",
  "",
  "Options:",
  "  --check       Verify every registered correction fails badFixture and passes goodFixture (default)",
  "  --registry <path>  Override .codexclaw/corrections/registry.json or the bundled registry",
  "  --list        List all promoted rules and their enforcers",
  "  --json        Emit JSON output",
  "  --help, -h    Print this usage and change nothing",
].join("\n");

export function runCorrectCli(argv = process.argv.slice(2), { pluginRoot = DEFAULT_PLUGIN_ROOT } = {}) {
  if (argv.includes("--help") || argv.includes("-h") || argv[0] === "help") {
    console.log(HELP);
    return 0;
  }
  let mode = "check";
  let json = false;
  const local = resolve(".codexclaw/corrections/registry.json");
  let registryPath = existsSync(local) && resolve("plugins/codexclaw") !== pluginRoot
    ? local : join(pluginRoot, "corrections", "registry.json");
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--check") mode = "check";
    else if (a === "--registry") {
      const path = argv[++i];
      if (!path?.trim() || path.startsWith("-")) {
        console.error("cxc correct: --registry requires a path");
        return 1;
      }
      registryPath = resolve(path);
    }
    else if (a === "--list") mode = "list";
    else if (a === "--json") json = true;
    else {
      console.error(`cxc correct: unknown flag '${a}'\n${HELP}`);
      return 1;
    }
  }
  const res = checkCorrections({ registryPath });
  if (!json) console.log(`[cxc correct] registry: ${registryPath}`);
  if (mode === "list" && res.ok) {
    if (json) console.log(JSON.stringify(res.rules ?? [], null, 2));
    else for (const r of res.rules ?? []) console.log(`${r.id}  [${r.enforcer}]  ${r.rule}`);
    return 0;
  }
  if (json) console.log(JSON.stringify({ registryPath, ok: res.ok, checked: res.checked, violations: res.violations }, null, 2));
  else {
    for (const v of res.violations) console.error("  - " + v);
    console.log(`[cxc correct] ${res.ok ? `OK — ${res.checked} correction fixture pair(s) verified.` : `FAIL — ${res.violations.length} violation(s).`}`);
  }
  return res.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exit(runCorrectCli());
}
