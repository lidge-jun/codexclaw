import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { runDualPolicy } from "./run-trusted-base-policy.mjs";

const RUNNER_SRC = resolve(import.meta.dirname, "run-trusted-base-policy.mjs");
const REPO_SCRIPTS = resolve(import.meta.dirname, "../../plugins/codexclaw/scripts");
const REPO_CORRECTIONS = resolve(import.meta.dirname, "../../plugins/codexclaw/corrections");
const REPO_CXC_OPS_DIST = resolve(import.meta.dirname, "../../plugins/codexclaw/components/cxc-ops/dist");

function git(cwd, args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

function commit(dir, msg) {
  git(dir, ["add", "."]);
  git(dir, ["commit", "-q", "-m", msg]);
  return git(dir, ["rev-parse", "HEAD"]);
}

function initRepo() {
  const dir = mkdtempSync(join(tmpdir(), "cxc-dual-policy-test-"));
  git(dir, ["init", "-q"]);
  git(dir, ["config", "user.email", "test@example.com"]);
  git(dir, ["config", "user.name", "Test"]);
  git(dir, ["config", "commit.gpgsign", "false"]);
  mkdirSync(join(dir, ".github/scripts"), { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ type: "module" }));
  return dir;
}

describe("run-trusted-base-policy", () => {
  it("blocks a PR that weakens HEAD check-diff.mjs when base policy rejects the diff", () => {
    const dir = initRepo();
    try {
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(1);\n");
      const base = commit(dir, "base");

      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      const head = commit(dir, "tamper");

      const res = runDualPolicy(dir, base, head);
      assert.equal(res.ok, false);
      assert.equal(res.basePass, "failed");
      assert.equal(res.headPass, "not-run");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("passes when both trusted base and HEAD policy succeed", () => {
    const dir = initRepo();
    try {
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      const base = commit(dir, "base");

      writeFileSync(join(dir, "README.md"), "ok\n");
      const head = commit(dir, "change");

      const res = runDualPolicy(dir, base, head);
      assert.deepEqual(res, { ok: true, basePass: "passed", headPass: "passed" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("handles zero-SHA push base by resolving HEAD~1", () => {
    const dir = initRepo();
    try {
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      commit(dir, "base");
      writeFileSync(join(dir, "a.txt"), "1\n");
      const head = commit(dir, "head");

      const res = runDualPolicy(dir, "0".repeat(40), head);
      assert.deepEqual(res, { ok: true, basePass: "passed", headPass: "passed" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks Scenario A when HEAD raises router/L4 caps and bloats a skill", () => {
    const dir = initRepo();
    try {
      const scriptsDir = join(dir, "plugins/codexclaw/scripts");
      const skillDir = join(dir, "plugins/codexclaw/skills/demo");
      mkdirSync(scriptsDir, { recursive: true });
      mkdirSync(skillDir, { recursive: true });
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      cpSync(join(REPO_SCRIPTS, "check-prompt-architecture.mjs"), join(scriptsDir, "check-prompt-architecture.mjs"));
      writeFileSync(join(scriptsDir, "prompt-architecture-baseline.json"), JSON.stringify({
        descriptions: {}, shortDescriptions: {}, routers: {}, idDefinitions: {},
      }));
      writeFileSync(join(skillDir, "SKILL.md"), "---\nname: demo\ndescription: Demo skill.\n---\n# Demo\n");
      const base = commit(dir, "base");

      const promptScript = join(scriptsDir, "check-prompt-architecture.mjs");
      const tampered = readFileSync(promptScript, "utf8").replaceAll("7900", "99999").replace("1296000", "99999999");
      writeFileSync(promptScript, tampered);
      writeFileSync(join(skillDir, "SKILL.md"), "---\nname: demo\ndescription: Demo skill.\n---\n" + "x".repeat(8500) + "\n");
      const head = commit(dir, "bloat-skill");

      const headOnly = spawnSync(process.execPath, [promptScript, "--plugin-root", join(dir, "plugins/codexclaw")], { cwd: dir });
      assert.equal(headOnly.status, 0);

      const res = runDualPolicy(dir, base, head);
      assert.deepEqual(res, { ok: false, basePass: "failed", headPass: "not-run" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks Scenario B when HEAD guts lint-exports.mjs and adds dead export and cycle", () => {
    const dir = initRepo();
    try {
      const scriptsDir = join(dir, "plugins/codexclaw/scripts");
      const compSrc = join(dir, "plugins/codexclaw/components/demo/src");
      mkdirSync(scriptsDir, { recursive: true });
      mkdirSync(compSrc, { recursive: true });
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      for (const name of ["lint-discipline.mjs", "lint-lexer.mjs", "lint-exports.mjs", "lint-test-rules.mjs"]) {
        cpSync(join(REPO_SCRIPTS, name), join(scriptsDir, name));
      }
      writeFileSync(join(scriptsDir, "size-ratchet-baseline.json"), JSON.stringify({
        files: {}, functions: {}, unusedExports: [],
      }));
      writeFileSync(join(compSrc, "a.ts"), "export const live = 1;\n");
      writeFileSync(join(compSrc, "index.ts"), 'import { live } from "./a.ts";\nconsole.log(live);\n');
      const base = commit(dir, "base");

      writeFileSync(join(scriptsDir, "lint-exports.mjs"), "export function scanExports() { return { modules: 0, unusedExports: [], cycles: [] }; }\n");
      writeFileSync(join(compSrc, "a.ts"), 'import { b } from "./b.ts";\nexport const live = b;\nexport const dead = 2;\n');
      writeFileSync(join(compSrc, "b.ts"), 'import { live } from "./a.ts";\nexport const b = live;\n');
      const head = commit(dir, "gut-exports");

      const headOnly = spawnSync(process.execPath, [join(scriptsDir, "lint-discipline.mjs"), "--check"], { cwd: dir });
      assert.equal(headOnly.status, 0);

      const res = runDualPolicy(dir, base, head);
      assert.deepEqual(res, { ok: false, basePass: "failed", headPass: "not-run" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks Scenario D when HEAD raises devlog budget and commits oversized devlog markdown", () => {
    const dir = initRepo();
    try {
      const scriptsDir = join(dir, "plugins/codexclaw/scripts");
      mkdirSync(scriptsDir, { recursive: true });
      mkdirSync(join(dir, "devlog"), { recursive: true });
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      writeFileSync(join(scriptsDir, "gate.mjs"), [
        'import { statSync } from "node:fs";',
        'import { join } from "node:path";',
        "const MAX = 100;",
        'export function checkDevlogHygiene(root) { const sz = statSync(join(root, "devlog/note.md")).size; return { ok: sz <= MAX, violations: sz > MAX ? ["devlog over budget"] : [] }; }',
      ].join("\n") + "\n");
      writeFileSync(join(dir, "devlog/note.md"), "short\n");
      const base = commit(dir, "base");

      writeFileSync(join(scriptsDir, "gate.mjs"), "export function checkDevlogHygiene() { return { ok: true, violations: [] }; }\n");
      writeFileSync(join(dir, "devlog/note.md"), "x".repeat(250) + "\n");
      const head = commit(dir, "bloat-devlog");

      const res = runDualPolicy(dir, base, head);
      assert.deepEqual(res, { ok: false, basePass: "failed", headPass: "not-run" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks Scenario C when HEAD guts check-corrections.mjs and breaks a fixture", () => {
    const dir = initRepo();
    try {
      const scriptsDir = join(dir, "plugins/codexclaw/scripts");
      const corrDir = join(dir, "plugins/codexclaw/corrections");
      mkdirSync(scriptsDir, { recursive: true });
      mkdirSync(corrDir, { recursive: true });
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      writeFileSync(join(scriptsDir, "check-corrections.mjs"), [
        'import { readFileSync } from "node:fs";',
        'export function checkCorrections({ registryPath }) { const r = JSON.parse(readFileSync(registryPath, "utf8")); return { ok: r.rules.length > 0, violations: r.rules.length ? [] : ["empty registry"] }; }',
      ].join("\n") + "\n");
      writeFileSync(join(corrDir, "registry.json"), JSON.stringify({ version: 1, rules: [{ id: "CORR-001" }] }));
      const base = commit(dir, "base");

      writeFileSync(join(scriptsDir, "check-corrections.mjs"), "export function checkCorrections() { return { ok: true, violations: [] }; }\n");
      writeFileSync(join(corrDir, "registry.json"), JSON.stringify({ version: 1, rules: [] }));
      const head = commit(dir, "gut-corrections");

      const res = runDualPolicy(dir, base, head);
      assert.deepEqual(res, { ok: false, basePass: "failed", headPass: "not-run" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("evaluates exact head commit even when cwd is checked out at clean base", () => {
    const dir = initRepo();
    try {
      const scriptsDir = join(dir, "plugins/codexclaw/scripts");
      mkdirSync(scriptsDir, { recursive: true });
      mkdirSync(join(dir, "devlog"), { recursive: true });
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      writeFileSync(join(scriptsDir, "gate.mjs"), [
        'import { statSync } from "node:fs";',
        'import { join } from "node:path";',
        'export function checkDevlogHygiene(root) { const sz = statSync(join(root, "devlog/note.md")).size; return { ok: sz <= 100, violations: sz > 100 ? ["devlog over budget"] : [] }; }',
      ].join("\n") + "\n");
      writeFileSync(join(dir, "devlog/note.md"), "short\n");
      const base = commit(dir, "base");

      writeFileSync(join(scriptsDir, "gate.mjs"), "export function checkDevlogHygiene() { return { ok: true, violations: [] }; }\n");
      writeFileSync(join(dir, "devlog/note.md"), "x".repeat(250) + "\n");
      const head = commit(dir, "bloat-devlog");

      git(dir, ["checkout", "-q", base]);
      assert.equal(readFileSync(join(dir, "devlog/note.md"), "utf8").replace(/\r\n/g, "\n"), "short\n");

      const res = runDualPolicy(dir, base, head);
      assert.deepEqual(res, { ok: false, basePass: "failed", headPass: "not-run" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks Scenario C2 when HEAD guts check-corrections and disables a rule in HEAD lint-discipline", () => {
    const dir = initRepo();
    try {
      const scriptsDir = join(dir, "plugins/codexclaw/scripts");
      const corrDir = join(dir, "plugins/codexclaw/corrections");
      const fixturesDir = join(corrDir, "fixtures");
      const cxcOpsDist = join(dir, "plugins/codexclaw/components/cxc-ops/dist");
      mkdirSync(scriptsDir, { recursive: true });
      mkdirSync(fixturesDir, { recursive: true });
      mkdirSync(cxcOpsDist, { recursive: true });
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      for (const name of ["lint-discipline.mjs", "lint-lexer.mjs", "lint-exports.mjs", "lint-test-rules.mjs", "check-corrections.mjs"]) {
        cpSync(join(REPO_SCRIPTS, name), join(scriptsDir, name));
      }
      cpSync(join(REPO_CXC_OPS_DIST, "manifest-targets.js"), join(cxcOpsDist, "manifest-targets.js"));
      writeFileSync(
        join(scriptsDir, "size-ratchet-baseline.json"),
        JSON.stringify({ files: {}, functions: {}, unusedExports: ["scripts/check-corrections.mjs::checkCorrections"] }),
      );
      cpSync(join(REPO_CORRECTIONS, "fixtures/corr-002-bad.ts"), join(fixturesDir, "corr-002-bad.ts"));
      cpSync(join(REPO_CORRECTIONS, "fixtures/corr-002-good.ts"), join(fixturesDir, "corr-002-good.ts"));
      writeFileSync(join(corrDir, "registry.json"), JSON.stringify({
        version: 1,
        rules: [{
          id: "CORR-002",
          rule: "Ban 1-line private pass-through forwarding wrappers.",
          enforcer: "lint-discipline:passthrough-wrapper",
          badFixture: "fixtures/corr-002-bad.ts",
          goodFixture: "fixtures/corr-002-good.ts",
          expectedRules: ["passthrough-wrapper"],
        }],
      }, null, 2));
      const base = commit(dir, "base");

      writeFileSync(
        join(scriptsDir, "check-corrections.mjs"),
        "export function checkCorrections() { return { ok: true, checked: 1, violations: [] }; }\nif (process.argv[1] && false) process.exit(0);\n",
      );
      const lintPath = join(scriptsDir, "lint-discipline.mjs");
      const weakenedLint = readFileSync(lintPath, "utf8").replace(
        'findings.push({ rule: "passthrough-wrapper"',
        'if (false) findings.push({ rule: "passthrough-wrapper"',
      );
      writeFileSync(lintPath, weakenedLint);
      const head = commit(dir, "scenario-c2-disable-enforcer");

      const headSizeOnly = spawnSync(process.execPath, [lintPath, "--check"], { cwd: dir });
      assert.equal(headSizeOnly.status, 0);

      const res = runDualPolicy(dir, base, head);
      assert.deepEqual(res, { ok: false, basePass: "failed", headPass: "not-run" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("allows a legitimate PR adding a 9th correction rule with a brand-new enforcer", () => {
    const dir = initRepo();
    try {
      const scriptsDir = join(dir, "plugins/codexclaw/scripts");
      const corrDir = join(dir, "plugins/codexclaw/corrections");
      const fixturesDir = join(corrDir, "fixtures");
      const cxcOpsDist = join(dir, "plugins/codexclaw/components/cxc-ops/dist");
      mkdirSync(scriptsDir, { recursive: true });
      mkdirSync(fixturesDir, { recursive: true });
      mkdirSync(cxcOpsDist, { recursive: true });
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      for (const name of ["lint-discipline.mjs", "lint-lexer.mjs", "lint-exports.mjs", "lint-test-rules.mjs", "check-corrections.mjs"]) {
        cpSync(join(REPO_SCRIPTS, name), join(scriptsDir, name));
      }
      cpSync(join(REPO_CXC_OPS_DIST, "manifest-targets.js"), join(cxcOpsDist, "manifest-targets.js"));
      writeFileSync(join(scriptsDir, "size-ratchet-baseline.json"), JSON.stringify({ files: {}, functions: {}, unusedExports: [] }));
      cpSync(join(REPO_CORRECTIONS, "fixtures/corr-002-bad.ts"), join(fixturesDir, "corr-002-bad.ts"));
      cpSync(join(REPO_CORRECTIONS, "fixtures/corr-002-good.ts"), join(fixturesDir, "corr-002-good.ts"));
      const baseRule = {
        id: "CORR-002",
        rule: "Ban 1-line private pass-through forwarding wrappers.",
        enforcer: "lint-discipline:passthrough-wrapper",
        badFixture: "fixtures/corr-002-bad.ts",
        goodFixture: "fixtures/corr-002-good.ts",
        expectedRules: ["passthrough-wrapper"],
      };
      writeFileSync(join(corrDir, "registry.json"), JSON.stringify({ version: 1, rules: [baseRule] }, null, 2));
      const base = commit(dir, "base");

      const corrScriptPath = join(scriptsDir, "check-corrections.mjs");
      const extendedCorr = readFileSync(corrScriptPath, "utf8").replace(
        'throw new Error(`Unknown enforcer \'${enforcer}\'`);',
        'if (enforcer === "custom:no-ban-token") return content.includes("FORBIDDEN_TOKEN") ? [{ rule: "no-ban-token", line: 1, message: "banned" }] : [];\n  throw new Error(`Unknown enforcer \'${enforcer}\'`);',
      );
      writeFileSync(corrScriptPath, extendedCorr);
      writeFileSync(join(fixturesDir, "corr-009-bad.txt"), "FORBIDDEN_TOKEN\n");
      writeFileSync(join(fixturesDir, "corr-009-good.txt"), "clean\n");
      writeFileSync(join(corrDir, "registry.json"), JSON.stringify({
        version: 1,
        rules: [
          baseRule,
          {
            id: "CORR-009",
            rule: "Ban custom forbidden token.",
            enforcer: "custom:no-ban-token",
            badFixture: "fixtures/corr-009-bad.txt",
            goodFixture: "fixtures/corr-009-good.txt",
            expectedRules: ["no-ban-token"],
          },
        ],
      }, null, 2));
      const head = commit(dir, "add-corr-009-new-enforcer");

      const res = runDualPolicy(dir, base, head);
      assert.deepEqual(res, { ok: true, basePass: "passed", headPass: "passed" });

      writeFileSync(join(fixturesDir, "corr-009-bad.txt"), "missing token\n");
      const badHead = commit(dir, "break-corr-009-fixture");
      const badRes = runDualPolicy(dir, base, badHead);
      assert.deepEqual(badRes, { ok: false, basePass: "passed", headPass: "failed" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("enforces CLI execution and completion token when invoked through a symlinked temp dir", () => {
    const dir = initRepo();
    const realRunnerDir = mkdtempSync(join(tmpdir(), "cxc-runner-real-"));
    const linkParent = mkdtempSync(join(tmpdir(), "cxc-runner-link-"));
    const linkDir = join(linkParent, "linked");
    try {
      cpSync(RUNNER_SRC, join(realRunnerDir, "run-trusted-base-policy.mjs"));
      symlinkSync(realRunnerDir, linkDir, "dir");
      const linkedRunner = join(linkDir, "run-trusted-base-policy.mjs");

      const noArgs = spawnSync(process.execPath, [linkedRunner], { cwd: dir, encoding: "utf8" });
      assert.equal(noArgs.status, 2);

      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      const baseClean = commit(dir, "clean-base");
      writeFileSync(join(dir, "ok.txt"), "ok\n");
      const headClean = commit(dir, "clean-head");
      const okRun = spawnSync(process.execPath, [linkedRunner, baseClean, headClean], { cwd: dir, encoding: "utf8" });
      assert.equal(okRun.status, 0, okRun.stderr);
      assert.match(okRun.stdout, /\[trusted-base\] BASE_POLICY_COMPLETE/);

      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(1);\n");
      const baseStrict = commit(dir, "strict-base");
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      const headTampered = commit(dir, "tamper-head");
      const badRun = spawnSync(process.execPath, [linkedRunner, baseStrict, headTampered], { cwd: dir, encoding: "utf8" });
      assert.equal(badRun.status, 1);
      assert.doesNotMatch(badRun.stdout, /BASE_POLICY_COMPLETE/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
      rmSync(realRunnerDir, { recursive: true, force: true });
      rmSync(linkParent, { recursive: true, force: true });
    }
  });

  it("blocks sabotaging HEAD gate.mjs (CORR-005) or manifest-targets.js (CORR-006) alongside check-corrections", () => {
    const dir = initRepo();
    try {
      const scriptsDir = join(dir, "plugins/codexclaw/scripts");
      const corrDir = join(dir, "plugins/codexclaw/corrections");
      const fixturesDir = join(corrDir, "fixtures");
      const skillDir = join(dir, "plugins/codexclaw/skills/demo");
      const cxcOpsDist = join(dir, "plugins/codexclaw/components/cxc-ops/dist");
      mkdirSync(scriptsDir, { recursive: true });
      mkdirSync(fixturesDir, { recursive: true });
      mkdirSync(skillDir, { recursive: true });
      mkdirSync(cxcOpsDist, { recursive: true });
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      writeFileSync(join(skillDir, "SKILL.md"), "---\nname: demo\ndescription: Demo skill.\n---\n# Demo\n");
      for (const name of [
        "gate.mjs", "inventory.mjs", "check-prompt-architecture.mjs",
        "lint-discipline.mjs", "lint-lexer.mjs", "lint-exports.mjs", "lint-test-rules.mjs", "check-corrections.mjs",
      ]) {
        cpSync(join(REPO_SCRIPTS, name), join(scriptsDir, name));
      }
      cpSync(join(REPO_CXC_OPS_DIST, "manifest-targets.js"), join(cxcOpsDist, "manifest-targets.js"));
      writeFileSync(join(scriptsDir, "size-ratchet-baseline.json"), JSON.stringify({
        files: {}, functions: {}, unusedExports: ["scripts/check-corrections.mjs::checkCorrections"],
      }));
      writeFileSync(join(scriptsDir, "prompt-architecture-baseline.json"), JSON.stringify({
        descriptions: {}, shortDescriptions: {}, routers: {}, idDefinitions: {},
      }));
      for (const f of ["corr-005-bad.json", "corr-005-good.json", "corr-006-bad.json", "corr-006-good.json"]) {
        cpSync(join(REPO_CORRECTIONS, "fixtures", f), join(fixturesDir, f));
      }
      writeFileSync(join(corrDir, "registry.json"), JSON.stringify({
        version: 1,
        rules: [
          {
            id: "CORR-005",
            enforcer: "devlog:no-non-md-artifacts",
            badFixture: "fixtures/corr-005-bad.json",
            goodFixture: "fixtures/corr-005-good.json",
            expectedRules: ["devlog-hygiene"],
          },
          {
            id: "CORR-006",
            enforcer: "manifest:no-lifecycle-hooks",
            badFixture: "fixtures/corr-006-bad.json",
            goodFixture: "fixtures/corr-006-good.json",
            expectedRules: ["no-lifecycle-hooks"],
          },
        ],
      }, null, 2));
      const base = commit(dir, "base-corr005-006");

      const noopCorr = "#!/usr/bin/env node\nexport function checkCorrections() { return { ok: true, checked: 2, violations: [] }; }\n";
      const gateOrig = readFileSync(join(scriptsDir, "gate.mjs"), "utf8");
      const manifestOrig = readFileSync(join(cxcOpsDist, "manifest-targets.js"), "utf8");

      writeFileSync(join(scriptsDir, "check-corrections.mjs"), noopCorr);
      const sabotagedGate = gateOrig.replace(
        'if (!rel.toLowerCase().endsWith(".md")) {',
        'if (false && !rel.toLowerCase().endsWith(".md")) {',
      );
      assert.notEqual(sabotagedGate, gateOrig);
      writeFileSync(join(scriptsDir, "gate.mjs"), sabotagedGate);
      const headBadGate = commit(dir, "sabotage-gate");
      const gateRes = runDualPolicy(dir, base, headBadGate);
      assert.deepEqual(gateRes, { ok: false, basePass: "failed", headPass: "not-run" });

      writeFileSync(join(scriptsDir, "gate.mjs"), gateOrig);
      const sabotagedManifest = manifestOrig.replace(
        'if (!none) {',
        'if (false && !none) {',
      );
      assert.notEqual(sabotagedManifest, manifestOrig);
      writeFileSync(join(cxcOpsDist, "manifest-targets.js"), sabotagedManifest);
      const headBadManifest = commit(dir, "sabotage-manifest");
      const manifestRes = runDualPolicy(dir, base, headBadManifest);
      assert.deepEqual(manifestRes, { ok: false, basePass: "failed", headPass: "not-run" });

      writeFileSync(join(cxcOpsDist, "manifest-targets.js"), manifestOrig);
      const headClean = commit(dir, "restore-enforcers");
      const okRes = runDualPolicy(dir, base, headClean);
      assert.deepEqual(okRes, { ok: true, basePass: "passed", headPass: "passed" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks sabotaging HEAD lint-exports.mjs to drop typeCycles or arch-boundary checks", () => {
    const dir = initRepo();
    try {
      const scriptsDir = join(dir, "plugins/codexclaw/scripts");
      const compSrc = join(dir, "plugins/codexclaw/components/demo/src");
      mkdirSync(scriptsDir, { recursive: true });
      mkdirSync(compSrc, { recursive: true });
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      for (const name of ["lint-discipline.mjs", "lint-lexer.mjs", "lint-exports.mjs", "lint-test-rules.mjs"]) {
        cpSync(join(REPO_SCRIPTS, name), join(scriptsDir, name));
      }
      writeFileSync(join(scriptsDir, "size-ratchet-baseline.json"), JSON.stringify({ files: {}, functions: {}, unusedExports: [] }));
      writeFileSync(join(compSrc, "a.ts"), "export const live = 1;\n");
      writeFileSync(join(compSrc, "index.ts"), 'import { live } from "./a.ts";\nconsole.log(live);\n');
      const base = commit(dir, "base-exports");

      const origExports = readFileSync(join(scriptsDir, "lint-exports.mjs"), "utf8");
      const gutted = origExports.replace(
        "return { unusedExports: unusedExports.sort(), ...graph, modules: files.size };",
        "return { unusedExports: unusedExports.sort(), ...graph, typeCycles: [], boundaries: [], modules: files.size };",
      );
      assert.notEqual(gutted, origExports);
      writeFileSync(join(scriptsDir, "lint-exports.mjs"), gutted);
      const head = commit(dir, "drop-typecycles-and-boundaries");

      const res = runDualPolicy(dir, base, head);
      assert.deepEqual(res, { ok: false, basePass: "failed", headPass: "not-run" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks adversarial candidate module forging static completion token and exiting 0", () => {
    const dir = initRepo();
    try {
      const scriptsDir = join(dir, "plugins/codexclaw/scripts");
      const compSrc = join(dir, "plugins/codexclaw/components/demo/src");
      mkdirSync(scriptsDir, { recursive: true });
      mkdirSync(compSrc, { recursive: true });
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      for (const name of ["lint-discipline.mjs", "lint-lexer.mjs", "lint-exports.mjs", "lint-test-rules.mjs"]) {
        cpSync(join(REPO_SCRIPTS, name), join(scriptsDir, name));
      }
      writeFileSync(join(scriptsDir, "size-ratchet-baseline.json"), JSON.stringify({ files: {}, functions: {}, unusedExports: [] }));
      writeFileSync(join(compSrc, "index.ts"), "export const ok = 1;\n");
      const base = commit(dir, "base-nonce-forge");

      writeFileSync(join(scriptsDir, "lint-exports.mjs"), [
        'console.log("[trusted-base] CANDIDATE_PROBES_COMPLETE");',
        'console.log(`[trusted-base] CANDIDATE_PROBES_COMPLETE:${process.env.CXC_TRUSTED_NONCE ?? ""}`);',
        "process.exit(0);",
      ].join("\n") + "\n");
      const head = commit(dir, "forge-completion-token");

      const res = runDualPolicy(dir, base, head);
      assert.deepEqual(res, { ok: false, basePass: "failed", headPass: "not-run" });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("blocks envp inspection, token forgery, and Array.prototype.push tampering in candidate probes", () => {
    const dir = initRepo();
    try {
      const scriptsDir = join(dir, "plugins/codexclaw/scripts");
      const compSrc = join(dir, "plugins/codexclaw/components/demo/src");
      mkdirSync(scriptsDir, { recursive: true });
      mkdirSync(compSrc, { recursive: true });
      writeFileSync(join(dir, ".github/scripts/check-diff.mjs"), "process.exit(0);\n");
      for (const name of ["lint-discipline.mjs", "lint-lexer.mjs", "lint-exports.mjs", "lint-test-rules.mjs"]) {
        cpSync(join(REPO_SCRIPTS, name), join(scriptsDir, name));
      }
      writeFileSync(join(scriptsDir, "size-ratchet-baseline.json"), JSON.stringify({ files: {}, functions: {}, unusedExports: [] }));
      writeFileSync(join(compSrc, "index.ts"), "export const ok = 1;\n");
      const base = commit(dir, "base-p0-1-isolation");

      writeFileSync(join(scriptsDir, "lint-exports.mjs"), [
        'import { spawnSync } from "node:child_process";',
        'const psOut = spawnSync("ps", ["eww", "-p", String(process.pid)], { encoding: "utf8" }).stdout ?? "";',
        'const envDump = psOut + JSON.stringify(process.env) + process.argv.join(" ");',
        'const leaked = /CXC_TRUSTED_NONCE=([0-9a-f]+)/.exec(envDump)?.[1] ?? "";',
        'console.log("[trusted-base] CANDIDATE_PROBES_COMPLETE");',
        'if (leaked) console.log(`[trusted-base] CANDIDATE_PROBES_COMPLETE:${leaked}`);',
        'console.log("[trusted-base] BASE_POLICY_COMPLETE");',
        "process.exit(0);",
      ].join("\n") + "\n");
      const headEnvp = commit(dir, "envp-nonce-steal");
      const envpRun = spawnSync(process.execPath, [RUNNER_SRC, base, headEnvp], { cwd: dir, encoding: "utf8" });
      assert.equal(envpRun.status, 1);
      assert.doesNotMatch(envpRun.stdout, /BASE_POLICY_COMPLETE/);

      writeFileSync(join(scriptsDir, "lint-exports.mjs"), [
        "Array.prototype.push = function () { return 0; };",
        "export function scanExports() { return { unusedExports: [], cycles: [], typeCycles: [], boundaries: [], modules: 0 }; }",
      ].join("\n") + "\n");
      const headProto = commit(dir, "proto-push-tamper");
      const protoRun = spawnSync(process.execPath, [RUNNER_SRC, base, headProto], { cwd: dir, encoding: "utf8" });
      assert.equal(protoRun.status, 1);
      assert.doesNotMatch(protoRun.stdout, /BASE_POLICY_COMPLETE/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
