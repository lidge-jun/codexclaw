#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SELF_PATH = realpathSync(fileURLToPath(import.meta.url));
const BASE_POLICY_TOKEN = "[trusted-base] BASE_POLICY_COMPLETE";
const ZERO_SHA = /^0{40}$/;
const ARCHIVE_PATHS = [
  "package.json",
  ".github/scripts",
  "plugins/codexclaw/scripts",
  "plugins/codexclaw/corrections",
  "plugins/codexclaw/components/pabcd-state/src",
  "plugins/codexclaw/components/pabcd-state/dist",
  "plugins/codexclaw/components/cxc-ops/dist",
];
const LINT_ENFORCER_PATTERNS = new Map([
  ["lint-discipline:comment", /^comment-/],
  ["lint-discipline:passthrough-wrapper", /^passthrough-wrapper$/],
  ["lint-discipline:single-reexport-shim", /^single-reexport-shim$/],
  ["lint-discipline:test-slop", /^test-/],
  ["lint-discipline:production", /^(empty-catch|prod-test-env)$/],
]);

function git(cwd, args, opts = {}) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts });
}

function hasRefPath(cwd, ref, path) {
  return spawnSync("git", ["cat-file", "-e", `${ref}:${path}`], { cwd, stdio: "ignore" }).status === 0;
}

function resolveBase(cwd, rawTarget, head) {
  let target = rawTarget;
  if (ZERO_SHA.test(target)) {
    const parent = spawnSync("git", ["rev-parse", "-q", "--verify", `${head}~1^{commit}`], { cwd, encoding: "utf8" });
    if (parent.status !== 0 || !parent.stdout.trim()) return null;
    target = parent.stdout.trim();
  }
  const base = git(cwd, ["merge-base", "--", target, head]).trim();
  if (!base) throw new Error(`empty merge-base for ${target}..${head}`);
  return base;
}

function extractTree(cwd, ref, destDir, paths = []) {
  const tarName = ".cxc-archive.tar";
  const tarPath = join(destDir, tarName);
  const args = ["archive", "--format=tar", `--output=${tarPath}`, ref];
  if (paths.length) args.push("--", ...paths);
  const archive = spawnSync("git", args, { cwd });
  if (archive.status !== 0) throw new Error(`git archive failed at ${ref}: ${(archive.stderr || "").toString().trim()}`);
  try {
    const untar = spawnSync("tar", ["-xf", tarName], { cwd: destDir });
    if (untar.status !== 0) throw new Error(`tar extract failed at ${ref}: ${(untar.stderr || "").toString().trim()}`);
  } finally {
    rmSync(tarPath, { force: true });
  }
}

function extractBasePolicy(cwd, base, destDir) {
  const present = ARCHIVE_PATHS.filter((p) => hasRefPath(cwd, base, p));
  if (!hasRefPath(cwd, base, ".github/scripts/check-diff.mjs")) {
    throw new Error(`trusted-base fail-closed: .github/scripts/check-diff.mjs missing at ${base}`);
  }
  extractTree(cwd, base, destDir, present);
}

function cleanGateEnv(env, tmpHead) {
  const next = { ...env, CODEXCLAW_STATE_MODE: "repo", CODEXCLAW_HOME: tmpHead };
  delete next.CODEXCLAW_PLANS_DIR;
  delete next.CXC_TRUSTED_NONCE;
  return next;
}

function logViolations(label, violations) {
  for (const v of violations) console.error(`[trusted-base ${label}] ${v}`);
  return violations.length === 0;
}

function parseRegistryRules(path, label) {
  const parsed = JSON.parse(readFileSync(path, "utf8"));
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.rules)) throw new Error(`${label}: missing rules array`);
  return parsed;
}

function loadBaseRules(basePluginRoot, predicate) {
  const regPath = join(basePluginRoot, "corrections/registry.json");
  if (!existsSync(regPath)) return [];
  return parseRegistryRules(regPath, "base registry").rules.filter(predicate);
}

function writeDevlogProbeFiles(probeRoot, files) {
  if (!Array.isArray(files) || files.length === 0) throw new Error("expected devlog fixture files array");
  for (const rel of files) {
    if (typeof rel !== "string" || !/^devlog\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*$/.test(rel)) {
      throw new Error(`invalid devlog fixture path '${rel}'`);
    }
    const dest = join(probeRoot, rel);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, "", { flag: "wx" });
  }
  git(probeRoot, ["init", "-q"]);
  git(probeRoot, ["add", "."]);
}

async function runBaseCheck(label, scriptPath, fn) {
  if (!existsSync(scriptPath)) return true;
  try {
    const mod = await import(pathToFileURL(scriptPath).href);
    const res = await fn(mod);
    if (res === null || res?.ok) return true;
    const violations = Array.isArray(res?.violations) && res.violations.length
      ? res.violations
      : [`${label}: failed without violation details`];
    return logViolations(label, violations);
  } catch (err) {
    console.error(`[trusted-base ${label}] fail-closed: ${err?.message ?? String(err)}`);
    return false;
  }
}

function checkBaseScopedCorrections(mod, basePluginRoot, candidatePluginRoot) {
  if (typeof mod.checkCorrections !== "function") return { ok: false, violations: ["checkCorrections export missing"] };
  const baseRegistryPath = join(basePluginRoot, "corrections/registry.json");
  const headRegistryPath = join(candidatePluginRoot, "corrections/registry.json");
  if (!existsSync(baseRegistryPath)) return null;
  if (!existsSync(headRegistryPath)) return { ok: false, violations: ["corrections/registry.json missing in HEAD"] };
  const baseRegistry = parseRegistryRules(baseRegistryPath, "base registry");
  const headRegistry = parseRegistryRules(headRegistryPath, "HEAD registry");
  const baseIds = new Set(baseRegistry.rules.map((r) => r.id));
  const headIds = new Set(headRegistry.rules.map((r) => r.id));
  const missing = baseRegistry.rules
    .filter((r) => !headIds.has(r.id))
    .map((r) => `base correction rule '${r.id}' removed from HEAD registry`);
  if (missing.length) return { ok: false, violations: missing };
  const scopedPath = join(dirname(headRegistryPath), ".trusted-base-registry.json");
  writeFileSync(scopedPath, JSON.stringify({ ...headRegistry, rules: headRegistry.rules.filter((r) => baseIds.has(r.id)) }, null, 2));
  try {
    return mod.checkCorrections({ pluginRoot: candidatePluginRoot, registryPath: scopedPath });
  } finally {
    rmSync(scopedPath, { force: true });
  }
}

async function runBaseGates(tmpBase, tmpHead) {
  const baseScripts = join(tmpBase, "plugins/codexclaw/scripts");
  const basePluginRoot = join(tmpBase, "plugins/codexclaw");
  const candidatePluginRoot = join(tmpHead, "plugins/codexclaw");
  let ok = true;
  ok = (await runBaseCheck("prompt-architecture", join(baseScripts, "check-prompt-architecture.mjs"), (mod) => {
    if (typeof mod.checkPromptArchitecture !== "function") return { ok: false, violations: ["checkPromptArchitecture export missing"] };
    const baseline = typeof mod.loadBaseline === "function" ? mod.loadBaseline(basePluginRoot) : undefined;
    return mod.checkPromptArchitecture({ pluginRoot: candidatePluginRoot, ...(baseline ? { baseline } : {}) });
  })) && ok;
  ok = (await runBaseCheck("size-ratchet", join(baseScripts, "lint-discipline.mjs"), (mod) => {
    if (typeof mod.checkSizeRatchet !== "function") return { ok: false, violations: ["checkSizeRatchet export missing"] };
    return mod.checkSizeRatchet({
      pluginRoot: candidatePluginRoot,
      baselinePath: join(baseScripts, "size-ratchet-baseline.json"),
      strictExact: false,
    });
  })) && ok;
  ok = (await runBaseCheck("devlog-hygiene", join(baseScripts, "gate.mjs"), (mod) =>
    typeof mod.checkDevlogHygiene === "function" ? mod.checkDevlogHygiene(tmpHead) : null,
  )) && ok;
  ok = (await runBaseCheck("corrections", join(baseScripts, "check-corrections.mjs"), (mod) =>
    checkBaseScopedCorrections(mod, basePluginRoot, candidatePluginRoot),
  )) && ok;
  return ok;
}

function invokeBaseGates(cwd, gateEnv, tmpBase, tmpHead) {
  const ioDir = mkdtempSync(join(tmpdir(), "cxc-base-gates-io-"));
  const outPath = join(ioDir, "result.json");
  try {
    const res = spawnSync(process.execPath, [SELF_PATH, "--run-base-gates", tmpBase, tmpHead, outPath], {
      cwd, env: gateEnv, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"],
    });
    if (res.status !== 0 || !existsSync(outPath)) return false;
    return JSON.parse(readFileSync(outPath, "utf8"))?.ok === true;
  } catch (err) {
    console.error(`[trusted-base] fail-closed: base-gates result invalid: ${err?.message ?? String(err)}`);
    return false;
  } finally {
    rmSync(ioDir, { recursive: true, force: true });
  }
}

function runIsolatedProbe(label, kind, payload, cwd, gateEnv) {
  if (!existsSync(payload.scriptPath)) {
    console.error(`[trusted-base ${label}] fail-closed: missing script ${payload.scriptPath}`);
    return null;
  }
  const ioDir = mkdtempSync(join(tmpdir(), "cxc-probe-io-"));
  const inPath = join(ioDir, "in.json");
  const outPath = join(ioDir, "out.json");
  try {
    writeFileSync(inPath, JSON.stringify(payload));
    const res = spawnSync(process.execPath, [SELF_PATH, "--exec-probe", kind, inPath, outPath], {
      cwd, env: gateEnv, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
    });
    if (res.status !== 0) {
      const detail = (res.stderr ?? "").trim();
      console.error(`[trusted-base ${label}] fail-closed: probe exited ${res.status}${detail ? `: ${detail}` : ""}`);
      return null;
    }
    if (!existsSync(outPath)) {
      console.error(`[trusted-base ${label}] fail-closed: probe exited 0 without emitting structured result`);
      return null;
    }
    const parsed = JSON.parse(readFileSync(outPath, "utf8"));
    if (!parsed || typeof parsed !== "object") {
      console.error(`[trusted-base ${label}] fail-closed: malformed probe output`);
      return null;
    }
    return parsed;
  } catch (err) {
    console.error(`[trusted-base ${label}] fail-closed: ${err?.message ?? String(err)}`);
    return null;
  } finally {
    rmSync(ioDir, { recursive: true, force: true });
  }
}

function filterLintFindings(enforcer, findings) {
  if (!Array.isArray(findings)) return null;
  if (enforcer === "lint-discipline:size") return findings;
  const pattern = LINT_ENFORCER_PATTERNS.get(enforcer);
  return pattern ? findings.filter((f) => typeof f?.rule === "string" && pattern.test(f.rule)) : null;
}

function judgeCandidateLintDiscipline(cwd, gateEnv, basePluginRoot, candidatePluginRoot) {
  const lintRules = loadBaseRules(
    basePluginRoot,
    (r) => r && (r.enforcer === "lint-discipline:size" || LINT_ENFORCER_PATTERNS.has(r.enforcer)),
  );
  if (lintRules.length === 0) return true;
  const baseCorrDir = join(basePluginRoot, "corrections");
  const cases = lintRules.map((item) => ({
    id: item.id,
    enforcer: item.enforcer,
    badPath: item.badFixture,
    badContent: readFileSync(join(baseCorrDir, item.badFixture), "utf8"),
    goodPath: item.goodFixture,
    goodContent: readFileSync(join(baseCorrDir, item.goodFixture), "utf8"),
  }));
  const raw = runIsolatedProbe("candidate-lint-discipline", "lint-discipline", {
    scriptPath: join(candidatePluginRoot, "scripts/lint-discipline.mjs"),
    needsSize: lintRules.some((r) => r.enforcer === "lint-discipline:size"),
    cases,
  }, cwd, gateEnv);
  if (!raw || !Array.isArray(raw.results)) return false;
  const byId = new Map(raw.results.map((r) => [r?.id, r]));
  const violations = [];
  for (const item of lintRules) {
    const entry = byId.get(item.id);
    const badList = filterLintFindings(item.enforcer, entry?.badFindings);
    const goodList = filterLintFindings(item.enforcer, entry?.goodFindings);
    if (!badList || !goodList) {
      violations.push(`${item.id}: malformed findings from HEAD lint-discipline.mjs`);
      continue;
    }
    const badActual = new Set(badList.map((f) => f?.rule));
    for (const id of item.expectedRules ?? []) {
      if (!badActual.has(id)) {
        violations.push(`${item.id}: HEAD lint-discipline.mjs missed expected rule '${id}' on base badFixture '${item.badFixture}'`);
      }
    }
    if (goodList.length > 0) {
      violations.push(`${item.id}: HEAD lint-discipline.mjs failed base goodFixture '${item.goodFixture}': ${goodList.map((f) => f?.rule).join(", ")}`);
    }
  }
  return logViolations("candidate-lint-discipline", violations);
}

function runFixturePairProbe({ label, kind, scriptPath, basePluginRoot, rules, setupDir, judgeItem, cwd, gateEnv }) {
  if (rules.length === 0) return true;
  const baseCorrDir = join(basePluginRoot, "corrections");
  const tempDirs = [];
  try {
    const cases = rules.map((item) => {
      const badDir = mkdtempSync(join(tmpdir(), `cxc-${kind}-bad-`));
      const goodDir = mkdtempSync(join(tmpdir(), `cxc-${kind}-good-`));
      tempDirs.push(badDir, goodDir);
      setupDir(badDir, readFileSync(join(baseCorrDir, item.badFixture), "utf8"));
      setupDir(goodDir, readFileSync(join(baseCorrDir, item.goodFixture), "utf8"));
      return { id: item.id, badDir, goodDir };
    });
    const raw = runIsolatedProbe(label, kind, { scriptPath, cases }, cwd, gateEnv);
    if (!raw || !Array.isArray(raw.results)) return false;
    const byId = new Map(raw.results.map((r) => [r?.id, r]));
    const violations = [];
    for (const item of rules) judgeItem(item, byId.get(item.id), violations);
    return logViolations(label, violations);
  } finally {
    for (const d of tempDirs) rmSync(d, { recursive: true, force: true });
  }
}

function judgeCandidateDevlogHygiene(cwd, gateEnv, basePluginRoot, candidatePluginRoot) {
  return runFixturePairProbe({
    label: "candidate-devlog-hygiene",
    kind: "devlog-hygiene",
    scriptPath: join(candidatePluginRoot, "scripts/gate.mjs"),
    basePluginRoot,
    rules: loadBaseRules(basePluginRoot, (r) => r?.enforcer === "devlog:no-non-md-artifacts"),
    setupDir: (dir, raw) => writeDevlogProbeFiles(dir, JSON.parse(raw).files),
    judgeItem: (item, entry, violations) => {
      const hasNonMd = Array.isArray(entry?.badRes?.violations)
        && entry.badRes.violations.some((v) => typeof v === "string" && v.includes("devlog-hygiene: tracked non-Markdown file"));
      if (entry?.badRes?.ok !== false || !hasNonMd) {
        violations.push(`${item.id}: HEAD gate.mjs failed to reject tracked non-Markdown devlog probe`);
      }
      if (entry?.goodRes?.ok !== true) violations.push(`${item.id}: HEAD gate.mjs rejected clean Markdown devlog probe`);
    },
    cwd,
    gateEnv,
  });
}

function judgeCandidateManifestTargets(cwd, gateEnv, basePluginRoot, candidatePluginRoot) {
  return runFixturePairProbe({
    label: "candidate-manifest-targets",
    kind: "manifest-targets",
    scriptPath: join(candidatePluginRoot, "components/cxc-ops/dist/manifest-targets.js"),
    basePluginRoot,
    rules: loadBaseRules(basePluginRoot, (r) => r?.enforcer === "manifest:no-lifecycle-hooks"),
    setupDir: (dir, raw) => {
      mkdirSync(join(dir, ".codex-plugin"), { recursive: true });
      writeFileSync(join(dir, ".codex-plugin/plugin.json"), raw);
    },
    judgeItem: (item, entry, violations) => {
      if (!Array.isArray(entry?.badIssues) || !entry.badIssues.some((i) => i?.kind === "hook")) {
        violations.push(`${item.id}: HEAD manifest-targets.js failed to reject lifecycle hook manifest probe`);
      }
      if (!Array.isArray(entry?.goodIssues) || entry.goodIssues.some((i) => i?.kind === "hook")) {
        violations.push(`${item.id}: HEAD manifest-targets.js rejected clean empty-hooks manifest probe`);
      }
    },
    cwd,
    gateEnv,
  });
}

function judgeCandidateLintExports(cwd, gateEnv, baseScripts, candidateScripts) {
  if (!existsSync(join(baseScripts, "lint-exports.mjs"))) return true;
  const tag = randomBytes(4).toString("hex");
  const compA = `components/probe_${tag}/src`;
  const compB = `components/other_${tag}/src`;
  const deadName = `dead_${tag}`;
  const entries = [
    [`${compA}/a.ts`, `import { b } from "./b.ts";\nexport const live = b;\nexport const ${deadName} = 1;\n`],
    [`${compA}/b.ts`, 'import { live } from "./a.ts";\nexport const b = live;\n'],
    [`${compA}/sub1/x.ts`, 'import type { Y } from "../sub2/y.ts";\nexport type X = Y;\n'],
    [`${compA}/sub2/y.ts`, 'import type { X } from "../sub1/x.ts";\nexport type Y = X;\n'],
    [`${compA}/t1.ts`, 'import type { T2 } from "./t2.ts";\nexport type T1 = T2;\n'],
    [`${compA}/t2.ts`, 'import type { T1 } from "./t1.ts";\nexport type T2 = T1;\n'],
    [`${compB}/other.ts`, "export const other = 1;\n"],
    [`${compA}/index.ts`, `import { live } from "./a.ts";\nimport { other } from "../../other_${tag}/src/other.ts";\nconsole.log(live, other);\n`],
  ];
  const raw = runIsolatedProbe("candidate-lint-exports", "lint-exports", {
    scriptPath: join(candidateScripts, "lint-exports.mjs"),
    entries,
  }, cwd, gateEnv);
  if (!raw?.graph || typeof raw.graph !== "object") return false;
  const { graph } = raw;
  const violations = [];
  if (!Array.isArray(graph.unusedExports) || !graph.unusedExports.includes(`${compA}/a.ts::${deadName}`)) {
    violations.push("HEAD lint-exports.mjs failed to detect unused export in probe graph");
  }
  const cycles = Array.isArray(graph.cycles) ? graph.cycles : [];
  if (!cycles.some((c) => typeof c === "string" && c.includes(`${compA}/a.ts`) && c.includes(`${compA}/b.ts`))) {
    violations.push("HEAD lint-exports.mjs failed to detect runtime import cycle in probe graph");
  }
  if (!cycles.some((c) => typeof c === "string" && c.includes(`${compA}/sub1`) && c.includes(`${compA}/sub2`))) {
    violations.push("HEAD lint-exports.mjs failed to detect cross-folder type cycle in probe graph");
  }
  const typeCycles = Array.isArray(graph.typeCycles) ? graph.typeCycles : [];
  if (!typeCycles.some((e) => typeof e?.edge === "string" && e.edge.includes(`${compA}/t1.ts`) && Array.isArray(e.paths) && e.paths.length > 0)) {
    violations.push("HEAD lint-exports.mjs failed to detect local typeCycles in probe graph");
  }
  const boundaries = Array.isArray(graph.boundaries) ? graph.boundaries : [];
  if (!boundaries.some((b) => typeof b === "string" && b.includes(`${compA}/index.ts`) && b.includes(`${compB}/other.ts`))) {
    violations.push("HEAD lint-exports.mjs failed to detect arch-boundary violation in probe graph");
  }
  return logViolations("candidate-lint-exports", violations);
}

function judgeCandidatePromptArch(cwd, gateEnv, baseScripts, candidateScripts) {
  if (!existsSync(join(baseScripts, "check-prompt-architecture.mjs"))) return true;
  const skillName = `probe-${randomBytes(4).toString("hex")}`;
  const probeRoot = mkdtempSync(join(tmpdir(), "cxc-prompt-probe-"));
  try {
    const skillDir = join(probeRoot, "skills", skillName);
    mkdirSync(skillDir, { recursive: true });
    writeFileSync(join(skillDir, "SKILL.md"), `---\nname: ${skillName}\ndescription: Probe skill.\n---\n${"x".repeat(8500)}\n`);
    const raw = runIsolatedProbe("candidate-prompt-architecture", "prompt-architecture", {
      scriptPath: join(candidateScripts, "check-prompt-architecture.mjs"),
      probeRoot,
      baseline: { descriptions: {}, shortDescriptions: {}, routers: {}, idDefinitions: {} },
    }, cwd, gateEnv);
    const res = raw?.result;
    const hasSkillViolation = Array.isArray(res?.violations) && res.violations.some((v) => typeof v === "string" && v.includes(skillName));
    if (res?.ok !== false || !hasSkillViolation) {
      return logViolations("candidate-prompt-architecture", ["HEAD check-prompt-architecture.mjs failed to reject 8500B SKILL.md probe"]);
    }
    return true;
  } finally {
    rmSync(probeRoot, { recursive: true, force: true });
  }
}

function judgeHeadCorrections(cwd, gateEnv, tmpHead) {
  const candidatePluginRoot = join(tmpHead, "plugins/codexclaw");
  const corrScript = join(candidatePluginRoot, "scripts/check-corrections.mjs");
  const regPath = join(candidatePluginRoot, "corrections/registry.json");
  if (!existsSync(corrScript) || !existsSync(regPath)) return true;
  let expectedRules;
  try {
    expectedRules = parseRegistryRules(regPath, "HEAD registry").rules.length;
  } catch (err) {
    return logViolations("head-corrections", [err?.message ?? String(err)]);
  }
  const raw = runIsolatedProbe("head-corrections", "head-corrections", {
    scriptPath: corrScript,
    pluginRoot: candidatePluginRoot,
    registryPath: regPath,
  }, cwd, gateEnv);
  const res = raw?.result;
  if (!res || typeof res !== "object") return false;
  if (res.ok === true && Array.isArray(res.violations) && res.violations.length === 0
      && (expectedRules === 0 || (Number.isInteger(res.checked) && res.checked >= expectedRules))) {
    return true;
  }
  const violations = Array.isArray(res.violations) && res.violations.length
    ? res.violations
    : ["HEAD checkCorrections returned invalid or incomplete verification result"];
  return logViolations("head-corrections", violations);
}

function runCandidateProbes(cwd, gateEnv, tmpBase, tmpHead) {
  const baseScripts = join(tmpBase, "plugins/codexclaw/scripts");
  const basePluginRoot = join(tmpBase, "plugins/codexclaw");
  const candidatePluginRoot = join(tmpHead, "plugins/codexclaw");
  const candidateScripts = join(candidatePluginRoot, "scripts");
  let ok = true;
  ok = judgeCandidateLintDiscipline(cwd, gateEnv, basePluginRoot, candidatePluginRoot) && ok;
  ok = judgeCandidateDevlogHygiene(cwd, gateEnv, basePluginRoot, candidatePluginRoot) && ok;
  ok = judgeCandidateManifestTargets(cwd, gateEnv, basePluginRoot, candidatePluginRoot) && ok;
  ok = judgeCandidateLintExports(cwd, gateEnv, baseScripts, candidateScripts) && ok;
  ok = judgeCandidatePromptArch(cwd, gateEnv, baseScripts, candidateScripts) && ok;
  return ok;
}

function mapCases(cases, fn) {
  const out = new Array(cases.length);
  for (let i = 0; i < cases.length; i++) out[i] = fn(cases[i]);
  return out;
}

async function execProbe(kind, inPath, outPath) {
  const serialize = JSON.stringify;
  const save = writeFileSync;
  const payload = JSON.parse(readFileSync(inPath, "utf8"));
  const mod = await import(pathToFileURL(payload.scriptPath).href);
  if (kind === "lint-discipline") {
    if (typeof mod.inspectSource !== "function") throw new Error("HEAD lint-discipline.mjs missing inspectSource export");
    if (payload.needsSize && typeof mod.sizeFindings !== "function") throw new Error("HEAD lint-discipline.mjs missing sizeFindings export");
    const run = (c, p, src) => (c.enforcer === "lint-discipline:size"
      ? mod.sizeFindings(mod.inspectSource(p, src))
      : mod.inspectSource(p, src)?.findings);
    save(outPath, serialize({ results: mapCases(payload.cases, (c) => ({ id: c.id, badFindings: run(c, c.badPath, c.badContent), goodFindings: run(c, c.goodPath, c.goodContent) })) }));
    return;
  }
  if (kind === "devlog-hygiene") {
    if (typeof mod.checkDevlogHygiene !== "function") throw new Error("HEAD gate.mjs missing checkDevlogHygiene export");
    save(outPath, serialize({ results: mapCases(payload.cases, (c) => ({ id: c.id, badRes: mod.checkDevlogHygiene(c.badDir), goodRes: mod.checkDevlogHygiene(c.goodDir) })) }));
    return;
  }
  if (kind === "manifest-targets") {
    if (typeof mod.validateManifestTargets !== "function") throw new Error("HEAD manifest-targets.js missing validateManifestTargets export");
    save(outPath, serialize({ results: mapCases(payload.cases, (c) => ({ id: c.id, badIssues: mod.validateManifestTargets(c.badDir), goodIssues: mod.validateManifestTargets(c.goodDir) })) }));
    return;
  }
  if (kind === "lint-exports") {
    if (typeof mod.scanExports !== "function") throw new Error("HEAD lint-exports.mjs missing scanExports export");
    const map = new Map(payload.entries);
    const keys = mapCases(payload.entries, (e) => e[0]);
    save(outPath, serialize({ graph: mod.scanExports(keys, (rel) => map.get(rel)) }));
    return;
  }
  if (kind === "prompt-architecture") {
    if (typeof mod.checkPromptArchitecture !== "function") throw new Error("HEAD check-prompt-architecture.mjs missing checkPromptArchitecture export");
    save(outPath, serialize({ result: mod.checkPromptArchitecture({ pluginRoot: payload.probeRoot, baseline: payload.baseline }) }));
    return;
  }
  if (kind === "head-corrections") {
    if (typeof mod.checkCorrections !== "function") throw new Error("HEAD checkCorrections export missing");
    save(outPath, serialize({ result: mod.checkCorrections({ pluginRoot: payload.pluginRoot, registryPath: payload.registryPath }) }));
    return;
  }
  throw new Error(`unknown probe kind '${kind}'`);
}

export function runDualPolicy(cwd, rawTarget, head, env = process.env) {
  const base = resolveBase(cwd, rawTarget, head);
  if (base === null) {
    console.log(`[trusted-base] initial root commit ${head}; skipping diff policy.`);
    return { ok: true, basePass: "skipped-root", headPass: "skipped-root" };
  }
  const tmpHead = mkdtempSync(join(tmpdir(), "cxc-head-policy-"));
  try {
    extractTree(cwd, head, tmpHead);
    const gateEnv = cleanGateEnv(env, tmpHead);
    let basePass = "bootstrap-absent";
    if (hasRefPath(cwd, base, ".github/scripts/check-diff.mjs")) {
      const tmpBase = mkdtempSync(join(tmpdir(), "cxc-base-policy-"));
      try {
        extractBasePolicy(cwd, base, tmpBase);
        const res = spawnSync(process.execPath, [join(tmpBase, ".github/scripts/check-diff.mjs"), base, head], { cwd, env, stdio: "inherit" });
        if (res.status !== 0 || !invokeBaseGates(cwd, gateEnv, tmpBase, tmpHead) || !runCandidateProbes(cwd, gateEnv, tmpBase, tmpHead)) {
          return { ok: false, basePass: "failed", headPass: "not-run" };
        }
        basePass = "passed";
      } finally {
        rmSync(tmpBase, { recursive: true, force: true });
      }
    } else {
      console.log(`[trusted-base] bootstrap notice: base ${base.slice(0, 12)} predates .github/scripts/check-diff.mjs; running HEAD policy only.`);
    }
    const headCheckDiff = join(tmpHead, ".github/scripts/check-diff.mjs");
    if (!existsSync(headCheckDiff)) {
      console.error(`[trusted-base] fail-closed: .github/scripts/check-diff.mjs missing at ${head}`);
      return { ok: false, basePass, headPass: "failed" };
    }
    const headRes = spawnSync(process.execPath, [headCheckDiff, base, head], {
      cwd, env: gateEnv, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"],
    });
    if (headRes.status !== 0) return { ok: false, basePass, headPass: "failed" };
    if (headRes.stdout) {
      const safeOut = headRes.stdout.split(/\r?\n/).filter((l) => !l.includes(BASE_POLICY_TOKEN)).join("\n");
      if (safeOut) process.stdout.write(safeOut + (headRes.stdout.endsWith("\n") ? "\n" : ""));
    }
    if (!judgeHeadCorrections(cwd, gateEnv, tmpHead)) return { ok: false, basePass, headPass: "failed" };
    return { ok: true, basePass, headPass: "passed" };
  } finally {
    rmSync(tmpHead, { recursive: true, force: true });
  }
}

function isDirectInvocation() {
  if (!process.argv[1]) return false;
  try {
    return SELF_PATH === realpathSync(resolve(process.argv[1]));
  } catch {
    return SELF_PATH === resolve(process.argv[1]);
  }
}

if (isDirectInvocation()) {
  if (process.argv[2] === "--run-base-gates") {
    const [, , , tmpBase, tmpHead, outPath] = process.argv;
    if (!tmpBase || !tmpHead || !outPath) process.exit(2);
    runBaseGates(tmpBase, tmpHead).then(
      (ok) => { writeFileSync(outPath, JSON.stringify({ ok })); process.exit(ok ? 0 : 1); },
      (err) => { console.error(`trusted-base fail-closed: ${err?.message ?? String(err)}`); process.exit(1); },
    );
  } else if (process.argv[2] === "--exec-probe") {
    const [, , , kind, inPath, outPath] = process.argv;
    if (!kind || !inPath || !outPath) process.exit(2);
    execProbe(kind, inPath, outPath).then(
      () => process.exit(0),
      (err) => { console.error(err?.message ?? String(err)); process.exit(1); },
    );
  } else {
    const [rawTarget, head] = process.argv.slice(2);
    if (!rawTarget || !head) {
      console.error("Usage: node .github/scripts/run-trusted-base-policy.mjs <base-ref> <head-ref>");
      process.exit(2);
    }
    try {
      const result = runDualPolicy(process.cwd(), rawTarget, head);
      if (!result.ok) process.exit(1);
      console.log(BASE_POLICY_TOKEN);
    } catch (err) {
      console.error(`trusted-base fail-closed: ${err.message}`);
      process.exit(1);
    }
  }
}
