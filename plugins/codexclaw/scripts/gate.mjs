#!/usr/bin/env node
/**
 * gate.mjs — L18 (E8) drift gate (zero-dep Node). Runs status-sync, forbidden-claims,
 * inventory, prompt-architecture, size-ratchet, corrections, devlog-hygiene, and verifier-claims checks.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { check as inventoryCheck } from "./inventory.mjs";
import { checkPromptArchitecture as promptArchitectureCheck, yamlScalar } from "./check-prompt-architecture.mjs";
import { checkSizeRatchet as sizeRatchetCheck } from "./lint-discipline.mjs";
import { checkCorrections as correctionsCheck } from "./check-corrections.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = join(HERE, "..", "..", "..");

/**
 * 261020: the devlog root comes from the state resolver (cxc devlog path). codexclaw itself
 * resolves to repo mode, so this is <root>/devlog here; without a built dist the historical
 * layout is assumed.
 */
let resolveDevlogRoot = (repoRoot) => join(repoRoot, "devlog");
try {
  const stateRoot = await import(pathToFileURL(join(HERE, "..", "components", "pabcd-state", "dist", "state-root.js")).href);
  resolveDevlogRoot = (repoRoot) => stateRoot.devlogDir(repoRoot) ?? join(repoRoot, "devlog");
} catch {
  // dist not built yet: keep <root>/devlog
}

/** The devlog root the gate reads for a repository (exported for the external-mode test). */
export function devlogRootFor(repoRoot) {
  return resolveDevlogRoot(repoRoot);
}

/** The mvp_hard dir the gate validates, as an absolute path. */
export function mvpHardPathFor(repoRoot) {
  return mvpHardDir(repoRoot);
}

/** Prefer live `devlog/_plan/mvp_hard` and fall back to archived `devlog/_fin/mvp_hard`. */
function mvpHardDir(repoRoot) {
  // Absolute: an external devlog may sit on another Windows drive, where relative() cannot bridge.
  const devlog = resolve(resolveDevlogRoot(repoRoot));
  const planDir = join(devlog, "_plan", "mvp_hard");
  if (existsSync(planDir)) return planDir;
  const finDir = join(devlog, "_fin", "mvp_hard");
  if (existsSync(finDir)) return finDir;
  return planDir; // default to the live path for the "missing INDEX" violation message
}

/** LOCKED status vocabulary (decision axis). No new tokens without updating the legend. */
export const STATUS_TOKENS = new Set([
  "DONE", "FROZEN", "PLANNED", "ANALYZED", "DEFERRED", "BLOCKED", "PROPOSED", "PARTIAL",
]);

/** INDEX rows decomposed inside another doc (no own decade file). */
export const NO_OWN_DOC = new Map([
  ["L15", "141_L14_L19_contradiction_patch_plan.md"],
  ["L16", "141_L14_L19_contradiction_patch_plan.md"],
  ["L17", "141_L14_L19_contradiction_patch_plan.md"],
]);

/** Extract the leading status token from a `Status: <TOKEN> ...` line. */
export function leadingStatusToken(statusLine) {
  const m = /^Status:\s*([A-Za-z]+)/m.exec(statusLine);
  return m ? m[1].toUpperCase() : null;
}

/** Parse the INDEX ledger table rows into { ln, decade, decision, impl }. */
export function parseIndexRows(indexText) {
  const rows = [];
  for (const line of indexText.split("\n")) {
    // | L9 | 090 | scope... | DONE | DONE |
    const m = /^\|\s*(L[0-9.]+)\s*\|\s*([0-9]+)\s*\|.*\|\s*([A-Za-z]+)\s*\|\s*([A-Za-z]+)\s*\|\s*$/.exec(line);
    if (m) rows.push({ ln: m[1], decade: m[2], decision: m[3].toUpperCase(), impl: m[4].toUpperCase() });
  }
  return rows;
}

/** Resolve the single loop doc for a decade, or null if zero / multiple top-level docs. */
function resolveLoopDoc(repoRoot, decade) {
  const dir = mvpHardDir(repoRoot);
  if (!existsSync(dir)) return null;
  // a "top-level" loop doc starts with exactly the decade then `_` (e.g. 090_...); a
  // sub-loop (091_...) shares the decade prefix only when decade is itself 09x. Match
  // files whose numeric prefix EQUALS the decade.
  const hits = readdirSync(dir).filter((f) => /^([0-9]+)_/.test(f) && /^([0-9]+)_/.exec(f)[1] === decade);
  return hits.length === 1 ? join(dir, hits[0]) : null;
}

export function checkStatusSync(repoRoot = REPO_ROOT) {
  const violations = [];
  const mvpHard = mvpHardDir(repoRoot);
  const indexPath = join(mvpHard, "000_INDEX.md");
  if (!existsSync(indexPath)) return { ok: false, violations: [`missing INDEX: ${indexPath}`] };
  const rows = parseIndexRows(readFileSync(indexPath, "utf8"));
  for (const row of rows) {
    if (!STATUS_TOKENS.has(row.decision)) {
      violations.push(`${row.ln}: INDEX decision-state '${row.decision}' is not in the LOCKED enum`);
      continue;
    }
    if (!STATUS_TOKENS.has(row.impl)) {
      violations.push(`${row.ln}: INDEX impl-state '${row.impl}' is not in the LOCKED enum`);
    }
    const docName = NO_OWN_DOC.get(row.ln);
    const docPath = docName ? join(mvpHard, docName) : resolveLoopDoc(repoRoot, row.decade);
    if (!docPath || !existsSync(docPath)) {
      violations.push(`${row.ln} (decade ${row.decade}): no single loop doc resolved (add to NO_OWN_DOC or create the decade doc)`);
      continue;
    }
    // Rows whose narrative lives inside a shared decomposition doc carry no own
    // leading Status token; the INDEX row IS their source of truth, so skip the
    // token-equality check for them (their existence in the shared doc is enough).
    if (docName) continue;
    const token = leadingStatusToken(readFileSync(docPath, "utf8"));
    if (!token) {
      violations.push(`${row.ln}: loop doc ${docName ?? row.decade} has no parseable 'Status:' line`);
    } else if (token !== row.decision) {
      violations.push(`${row.ln}: INDEX decision-state '${row.decision}' != loop doc leading status '${token}' (${docPath.replace(repoRoot + "/", "")})`);
    }
  }
  return { ok: violations.length === 0, violations };
}

/** NARROW false-enforcement patterns. codexclaw registers no hook, so each one is false here. */
export const FORBIDDEN_PATTERNS = [
  /\bhook\s+(?:(?:automatically|auto-)\s+)?(?:loads|reads|injects)\s+the\b/i,
  /\bautomatically\s+(?:loads|reads|injects)\s+the\s+\S+\s+skill\b/i,
  /\bhook\s+enforces\s+(?:the\s+)?skill\s+(?:load|read)\b/i,
];
const GATE_OK = /<!--\s*gate-ok:[^>]*-->/;

/**
 * NEGATION cue: the matched phrase is denied on the same line (e.g. "No hook enforces
 * skill load", "this is guidance (no hook enforces ...)"). A denied false-claim is the
 * OPPOSITE of a false-enforcement assertion, so it must not be flagged.
 */
const NEGATION_CUE = /\b(?:no|not|never|cannot|can't|can not|don't|do not|doesn't|does not|without|isn't|is not|aren't|are not)\b/i;
/**
 * META cue: the matched phrase is being CITED as an example/violation/pattern (e.g. the
 * gate's own docs that quote "hook automatically loads the X skill" to explain the rule).
 */
const META_CUE = /\b(?:example|violation|violations|forbidden|phrase|claim|claims|sentence|pattern|checkForbiddenClaims|gate-ok)\b/i;

/** A line is exempt when it opts out, negates the claim, or merely cites it as an example. */
function isExemptClaimLine(line) {
  return GATE_OK.test(line) || NEGATION_CUE.test(line) || META_CUE.test(line);
}

function walkSkillMds(dir, out, inReferences = false) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      walkSkillMds(p, out, inReferences || e.name === "references" || e.name === "reference");
    } else if (e.name === "SKILL.md" || (inReferences && e.name.endsWith(".md"))) {
      out.push(p);
    }
  }
}

export function checkForbiddenClaims(repoRoot = REPO_ROOT) {
  const violations = [];
  const files = [];
  const skillsDir = join(repoRoot, "plugins", "codexclaw", "skills");
  if (existsSync(skillsDir)) walkSkillMds(skillsDir, files);
  // structure/*.md is declared SOT (E7 doctrine) and must be held to the same honesty bar.
  const structureDir = join(repoRoot, "structure");
  if (existsSync(structureDir)) {
    for (const e of readdirSync(structureDir, { withFileTypes: true })) {
      if (e.isFile() && e.name.endsWith(".md")) files.push(join(structureDir, e.name));
    }
  }
  for (const f of files) {
    const lines = readFileSync(f, "utf8").split("\n");
    lines.forEach((line, i) => {
      if (isExemptClaimLine(line)) return;
      if (FORBIDDEN_PATTERNS.some((re) => re.test(line))) {
        violations.push(`${relative(repoRoot, f).split(sep).join("/")}:${i + 1}: false-enforcement claim without gate-ok escape: "${line.trim().slice(0, 80)}"`);
      }
    });
  }
  return { ok: violations.length === 0, violations };
}

/**
 * checkVerifierClaims (E8-WARN, non-blocking): flags dead verifier commands in `devlog/_plan/`
 * under `검증 명령` lines (e.g. `tsc --noEmit` without root tsconfig, or missing test paths not marked 신규).
 */
const VERIFIER_BLOCK_RE = /^검증 명령/;
const OPT_OUT_RE = /적지 않는다/;
const BACKTICK_CMD_RE = /`([^`]+)`/g;

function collectVerifierClaims(text) {
  const out = [];
  const lines = text.split("\n");
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^```/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    if (!VERIFIER_BLOCK_RE.test(line)) continue;
    // shape 1: commands on the marker line itself.
    if (!OPT_OUT_RE.test(line)) {
      for (const m of line.matchAll(BACKTICK_CMD_RE)) out.push({ line: i + 1, cmd: m[1] });
    }
    // shape 2: a bullet list that follows; stop at the first non-bullet, non-blank line.
    for (let j = i + 1; j < lines.length; j++) {
      const b = lines[j];
      if (b.trim() === "") continue;
      if (!/^\s*-\s/.test(b)) break;
      if (OPT_OUT_RE.test(b)) continue;
      const first = b.match(/`([^`]+)`/);
      if (first) out.push({ line: j + 1, cmd: first[1] });
    }
  }
  return out;
}

function walkPlanMds(dir, out) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walkPlanMds(p, out);
    else if (e.name.endsWith(".md")) out.push(p);
  }
}

export function checkVerifierClaims(repoRoot = REPO_ROOT) {
  const warnings = [];
  const planDir = join(resolveDevlogRoot(repoRoot), "_plan");
  // `devlog/_fin/` is finished work and is deliberately out of scope.
  if (!existsSync(planDir)) return { ok: true, warnings };
  const files = [];
  walkPlanMds(planDir, files);
  const hasTsconfig = existsSync(join(repoRoot, "tsconfig.json"));
  for (const f of files) {
    const rel = relative(repoRoot, f).split(sep).join("/");
    const body = readFileSync(f, "utf8");
    for (const { line, cmd } of collectVerifierClaims(body)) {
      if (/\btsc\b/.test(cmd) && /--noEmit/.test(cmd) && !/-p\s|--project/.test(cmd) && !hasTsconfig) {
        warnings.push(`${rel}:${line}: "${cmd}" cannot verify anything — no root tsconfig.json (it prints help and exits)`);
        continue;
      }
      const nodeTest = cmd.match(/^node\s+--test\s+(\S+)$/);
      if (nodeTest) {
        const target = nodeTest[1];
        if (target.includes("*")) continue; // glob: existence is not decidable here
        if (existsSync(join(repoRoot, target))) continue;
        // exempt only when the SAME doc's file-change map marks that exact path 신규,
        // i.e. a single line holding both `<target>` in backticks and the 신규 marker.
        const marked = body.split("\n").some(
          (l) => l.includes(`\`${target}\``) && l.includes("신규"),
        );
        if (marked) continue;
        warnings.push(`${rel}:${line}: "${cmd}" names a test path that does not exist and is not marked 신규 in this doc's file-change map`);
      }
    }
  }
  return { ok: true, warnings };
}

/**
 * Inventory drift, delegated to inventory.mjs: the manifest/filesystem/catalog SETS, the
 * published counts and the absence of lifecycle hooks.
 */
export function checkInventory(repoRoot = REPO_ROOT) {
  const violations = [];
  try {
    const pluginRoot = join(repoRoot, "plugins", "codexclaw");
    const result = inventoryCheck({ pluginRoot, repoRoot });
    violations.push(...result.violations);
  } catch (err) {
    violations.push("inventory check failed: " + (err?.message ?? String(err)));
  }
  return { ok: violations.length === 0, violations };
}

/** Prompt layering gate (structure/70_prompt_architecture.md), prefixed for the gate report. */
export function checkPromptArchitecture(repoRoot = REPO_ROOT) {
  try {
    const result = promptArchitectureCheck({ pluginRoot: join(repoRoot, "plugins", "codexclaw") });
    return { ok: result.ok, violations: result.violations.map((v) => "prompt-architecture: " + v) };
  } catch (err) {
    return { ok: false, violations: ["prompt-architecture check failed: " + (err?.message ?? String(err))] };
  }
}

export function checkSizeRatchet(repoRoot = REPO_ROOT) {
  const pluginRoot = join(repoRoot, "plugins", "codexclaw");
  const baselinePath = join(pluginRoot, "scripts", "size-ratchet-baseline.json");
  try {
    const result = sizeRatchetCheck({ pluginRoot, baselinePath });
    return { ok: result.ok, violations: result.violations };
  } catch (err) {
    return { ok: false, violations: ["size-ratchet check failed: " + (err?.message ?? String(err))] };
  }
}

export function checkCorrections(repoRoot = REPO_ROOT) {
  const pluginRoot = join(repoRoot, "plugins", "codexclaw");
  try {
    const result = correctionsCheck({ pluginRoot });
    return { ok: result.ok, violations: result.violations.map((v) => "corrections: " + v) };
  } catch (err) {
    return { ok: false, violations: ["corrections check failed: " + (err?.message ?? String(err))] };
  }
}

export const DEVLOG_MARKDOWN_BYTE_BUDGET = 1_000_000;

export function checkDevlogHygiene(repoRoot = REPO_ROOT, { maxBytes = DEVLOG_MARKDOWN_BYTE_BUDGET } = {}) {
  const violations = [];
  const devlogDir = resolve(resolveDevlogRoot(repoRoot));
  if (!existsSync(devlogDir)) return { ok: true, violations, totalMarkdownBytes: 0 };
  const insideRepo = devlogDir.startsWith(resolve(repoRoot) + sep);
  let files = [];
  if (insideRepo && existsSync(join(repoRoot, ".git"))) {
    try {
      const relRoot = relative(repoRoot, devlogDir).split(sep).join("/");
      const out = execFileSync("git", ["ls-files", "-z", "--", relRoot], { cwd: repoRoot, encoding: "utf8" });
      files = out.split("\0").filter(Boolean).map((rel) => ({ rel, abs: join(repoRoot, rel) }));
    } catch (err) {
      return { ok: false, violations: [`devlog-hygiene fail-closed: git ls-files failed (${err?.message ?? String(err)})`], totalMarkdownBytes: 0 };
    }
  } else {
    const walk = (dir) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.name.startsWith(".")) continue;
        const p = join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else files.push({ rel: relative(repoRoot, p).split(sep).join("/"), abs: p });
      }
    };
    walk(devlogDir);
  }
  let totalMarkdownBytes = 0;
  for (const { rel, abs } of files) {
    if (!rel.toLowerCase().endsWith(".md")) {
      violations.push(`devlog-hygiene: tracked non-Markdown file '${rel}' — keep devlog/ Markdown-only (no binaries, HTML, or scratch dumps).`);
    } else if (existsSync(abs)) {
      totalMarkdownBytes += statSync(abs).size;
    }
  }
  if (totalMarkdownBytes > maxBytes) {
    violations.push(
      `devlog-hygiene: tracked devlog/ Markdown size ${totalMarkdownBytes} bytes exceeds budget ${maxBytes} bytes — compact or archive bloated devlog docs.`,
    );
  }
  return { ok: violations.length === 0, violations, totalMarkdownBytes };
}

const round4 = (n) => Math.round(n * 10000) / 10000;
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const sha256File = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");

const nonempty = value => typeof value === "string" && value.trim().length > 0;

function validRuns(runs, count) {
  return Number.isInteger(count) && count > 0 && Array.isArray(runs) && runs.length === count &&
    runs.every(r => Number.isInteger(r?.run) && r.run >= 1 && r.run <= count) &&
    new Set(runs.map(r => r.run)).size === count;
}

function matchesRate(hits, total, value) {
  return Number.isInteger(total) && total > 0 && Number.isInteger(hits) && hits >= 0 &&
    hits <= total && value === round4(hits / total);
}

function verifyMetadata(data, violations) {
  const stamp = data.generatedAt;
  const iso = typeof stamp === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(stamp);
  if (data.schemaVersion !== 2) violations.push("evidence-ledger: expected schemaVersion 2.");
  if (!iso || !Number.isFinite(Date.parse(stamp)) || new Date(stamp.slice(0, 10)).toISOString().slice(0, 10) !== stamp.slice(0, 10)) {
    violations.push("evidence-ledger: invalid ISO generatedAt.");
  }
  if (!nonempty(data.codexCliVersion) || data.codexCliVersion.trim() === "0.0.0") violations.push("evidence-ledger: invalid codexCliVersion.");
  if (!nonempty(data.model)) violations.push("evidence-ledger: missing model.");
  if (typeof data.commitSha !== "string" || !/^[0-9a-f]{7,40}$/.test(data.commitSha)) violations.push("evidence-ledger: invalid commitSha.");
}

function verifySkillHashes(skillsDir, skillHashes, covered, violations) {
  if (!skillHashes || typeof skillHashes !== "object" || Array.isArray(skillHashes)) {
    violations.push("evidence-ledger: missing or invalid skillHashes map.");
    return;
  }
  const implicit = [];
  if (existsSync(skillsDir)) {
    for (const name of readdirSync(skillsDir).sort()) {
      const yaml = join(skillsDir, name, "agents", "openai.yaml");
      if (!existsSync(yaml)) continue;
      if (yamlScalar(readFileSync(yaml, "utf8"), "allow_implicit_invocation") === "true") implicit.push(name);
    }
  }
  if (implicit.length === 0) violations.push("evidence-ledger: no implicit skills found under plugins/codexclaw/skills.");
  for (const name of implicit) {
    if (!covered.has(`cxc-${name}`)) violations.push(`evidence-ledger: no implicit routing trial for cxc-${name}.`);
    const key = `${name}/SKILL.md`;
    const file = join(skillsDir, key);
    if (!existsSync(file)) { violations.push(`evidence-ledger: missing implicit skill file '${key}'.`); continue; }
    const expected = sha256File(file);
    if (skillHashes[key] !== expected) {
      violations.push(`evidence-ledger: skillHashes['${key}'] mismatch (recorded ${skillHashes[key] ?? "missing"}, live ${expected}).`);
    }
  }
  const rootAbs = resolve(skillsDir);
  for (const [key, recorded] of Object.entries(skillHashes)) {
    const target = resolve(rootAbs, key);
    if (!target.startsWith(rootAbs + sep) || !existsSync(target) || !statSync(target).isFile()) {
      violations.push(`evidence-ledger: skillHashes key '${key}' does not resolve to an existing file under skills/.`);
      continue;
    }
    const actual = sha256File(target);
    if (recorded !== actual) {
      violations.push(`evidence-ledger: skillHashes['${key}'] drift (recorded ${recorded}, live ${actual}).`);
    }
  }
}

function routingHit(trial, run, violations) {
  const opened = run?.openedSkills;
  if (run?.exitCode !== 0 || !Array.isArray(opened) || !opened.every(nonempty)) {
    violations.push(`evidence-ledger: ${trial.id} requires exitCode 0 and an openedSkills array.`);
    return false;
  }
  if (trial.category === "negative") return opened.length === 0;
  if (trial.category === "explicit") return opened.includes(trial.expectedSkill) || (opened.length === 0 && run.injected === true);
  if (trial.category === "near_miss" && trial.expectedSkill === "cxc-recall" && opened.includes("cxc-search")) return false;
  return opened.includes(trial.expectedSkill);
}

function verifyRoutingSummary(trials, routing, count, covered, violations) {
  if (!Array.isArray(trials) || trials.length === 0) {
    violations.push("evidence-ledger: routingTrials must be a non-empty array.");
    return;
  }
  if (!routing || typeof routing !== "object") {
    violations.push("evidence-ledger: summary.routing is missing.");
    return;
  }
  const checks = [
    ["implicit", "implicitHits", "implicitHitRate"],
    ["explicit", "explicitHits", "explicitHitRate"],
    ["negative", "negativeClean", "negativeCleanRate"],
    ["near_miss", "nearMissHits", "nearMissHitRate"],
  ];
  const results = new Map(checks.map(([category]) => [category, []]));
  const ids = new Set();
  for (const trial of trials) {
    const bucket = results.get(trial?.category);
    if (!bucket || !nonempty(trial.id) || ids.has(trial.id) ||
        (trial.category === "negative" ? trial.expectedSkill != null : !nonempty(trial.expectedSkill))) {
      violations.push("evidence-ledger: invalid routing category, expectedSkill or duplicate/missing trial id.");
      continue;
    }
    ids.add(trial.id);
    if (!validRuns(trial.runs, count)) {
      violations.push(`evidence-ledger: ${trial.id} requires unique runs 1 through methodology.runsPerPrompt.`);
      continue;
    }
    if (trial.category === "implicit") covered.add(trial.expectedSkill);
    for (const run of trial.runs) {
      const hit = routingHit(trial, run, violations);
      if (run?.matched !== hit) violations.push(`evidence-ledger: ${trial.id} matched disagrees with observed skills.`);
      bucket.push(hit);
    }
  }
  for (const [category, hitsKey, rateKey] of checks) {
    const runs = results.get(category);
    if (runs.length === 0) { violations.push(`evidence-ledger: routingTrials has no runs for category '${category}'.`); continue; }
    const hits = runs.filter(Boolean).length;
    const expectedHits = `${hits}/${runs.length}`;
    const expectedRate = round4(hits / runs.length);
    if (routing[hitsKey] !== expectedHits) violations.push(`evidence-ledger: summary.routing.${hitsKey} '${routing[hitsKey]}' != '${expectedHits}'.`);
    if (routing[rateKey] !== expectedRate) {
      violations.push(`evidence-ledger: summary.routing.${rateKey} '${routing[rateKey]}' != ${expectedRate}.`);
    }
    if (expectedRate < 0.8) {
      violations.push(`evidence-ledger: summary.routing.${rateKey} ${expectedRate} below 0.8 floor.`);
    }
  }
}

function checkNum(obj, key, expected, violations) {
  if (obj[key] !== expected) {
    violations.push(`evidence-ledger: summary.pairedLift.${key} '${obj[key]}' != ${expected}.`);
  }
}

function verifyPairedRun(t, rubricSet, defectCount, violations) {
  if (t?.exitCode !== 0 || !["control", "treatment"].includes(t.arm) || !Number.isFinite(t.durationMs) || t.durationMs < 0) {
    violations.push("evidence-ledger: paired run requires exitCode 0, arm and durationMs.");
    return false;
  }
  if (t.arm === "treatment" && !(Array.isArray(t.openedSkills) && t.openedSkills.length && t.openedSkills.every(nonempty))) {
    violations.push(`evidence-ledger: ${t.task} treatment run ${t.run} requires opened skills.`);
  }
  if (t.task === "pabcd-workflow") {
    const criteria = t.matchedCriteria;
    if (t.ranCxcLint !== false || !Array.isArray(criteria) || !criteria.every(c => nonempty(c) && rubricSet.has(c)) ||
        new Set(criteria).size !== criteria.length || t.rubricHits !== criteria.length ||
        t.totalRubric !== rubricSet.size || !matchesRate(t.rubricHits, t.totalRubric, t.score)) {
      violations.push(`evidence-ledger: workflow ${t.arm} run ${t.run} requires ranCxcLint false and valid methodology criteria.`);
    }
  } else if (t.task !== "code-review" || t.totalDefects !== defectCount ||
             !matchesRate(t.detectedDefects, t.totalDefects, t.recall) ||
             !matchesRate(t.ruleIdHits, t.totalDefects, t.ruleIdRate)) {
    violations.push(`evidence-ledger: invalid review task or rates for ${t.arm} run ${t.run}.`);
  }
  return true;
}

function verifyPairedSummary(trials, paired, methodology, violations) {
  if (!Array.isArray(trials) || trials.length === 0) {
    violations.push("evidence-ledger: pairedTrials must be a non-empty array.");
    return;
  }
  if (!paired || typeof paired !== "object") {
    violations.push("evidence-ledger: summary.pairedLift is missing.");
    return;
  }
  const count = methodology?.runsPerPrompt;
  const rubricSet = new Set(Array.isArray(methodology?.workflowRubric) ? methodology.workflowRubric : []);
  const defectCount = Array.isArray(methodology?.fixtureDefects) ? methodology.fixtureDefects.length : 0;
  for (const t of trials) {
    if (!verifyPairedRun(t, rubricSet, defectCount, violations)) return;
  }
  const arm = (a, task) => trials.filter((t) => t?.arm === a && (!task || t?.task === task));
  for (const task of [undefined, "pabcd-workflow", "code-review"]) {
    const control = arm("control", task), treatment = arm("treatment", task);
    if (task && (!validRuns(control, count) || !validRuns(treatment, count))) {
      violations.push(`evidence-ledger: ${task} requires unique runs 1 through methodology.runsPerPrompt in each arm.`);
      return;
    }
    const timing = task ? paired.taskLatency?.[task] : paired;
    const dC = Math.round(avg(control.map(t => t.durationMs)));
    const dT = Math.round(avg(treatment.map(t => t.durationMs)));
    if (timing?.controlAvgDurationMs !== dC || timing?.treatmentAvgDurationMs !== dT || timing?.latencyDeltaMs !== dT - dC) {
      violations.push(`evidence-ledger: incorrect latency for ${task ?? "all tasks"}.`);
    }
  }
  const compare = (task, metric, controlKey, treatmentKey, deltaKey) => {
    const mean = group => round4(avg(arm(group, task).map(t => t[metric])));
    const control = mean("control"), treatment = mean("treatment");
    checkNum(paired, controlKey, control, violations);
    checkNum(paired, treatmentKey, treatment, violations);
    checkNum(paired, deltaKey, round4(treatment - control), violations);
    if (treatment < 0.8 || treatment < control) {
      violations.push(`evidence-ledger: summary.pairedLift.${treatmentKey} ${treatment} failed >=0.8 and >=control (${control}) floor.`);
    }
  };
  compare("pabcd-workflow", "score", "workflowControlAvg", "workflowTreatmentAvg", "workflowLiftDelta");
  compare("code-review", "recall", "codeReviewControlRecallAvg", "codeReviewTreatmentRecallAvg", "codeReviewLiftDelta");
  compare("code-review", "ruleIdRate", "controlRuleIdAvg", "treatmentRuleIdAvg", "ruleIdLiftDelta");
}

export function checkEvidenceLedger(repoRoot = REPO_ROOT) {
  const violations = [];
  const skillsDir = join(repoRoot, "plugins", "codexclaw", "skills");
  const ledgerPath = join(skillsDir, "evidence.json");
  if (!existsSync(ledgerPath)) return { ok: false, violations: [`evidence-ledger: missing ${ledgerPath}`] };
  let data;
  try { data = JSON.parse(readFileSync(ledgerPath, "utf8")); } catch (err) {
    return { ok: false, violations: [`evidence-ledger: invalid JSON (${err?.message ?? String(err)})`] };
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { ok: false, violations: ["evidence-ledger: root must be a JSON object."] };
  }
  verifyMetadata(data, violations);
  const covered = new Set();
  const count = data.methodology?.runsPerPrompt;
  verifyRoutingSummary(data.routingTrials, data.summary?.routing, count, covered, violations);
  verifySkillHashes(skillsDir, data.skillHashes, covered, violations);
  verifyPairedSummary(data.pairedTrials, data.summary?.pairedLift, data.methodology, violations);
  return { ok: violations.length === 0, violations };
}

export function runGate(repoRoot = REPO_ROOT) {
  const checks = {
    statusSync: checkStatusSync(repoRoot),
    forbiddenClaims: checkForbiddenClaims(repoRoot),
    inventory: checkInventory(repoRoot),
    promptArchitecture: checkPromptArchitecture(repoRoot),
    sizeRatchet: checkSizeRatchet(repoRoot),
    corrections: checkCorrections(repoRoot),
    devlogHygiene: checkDevlogHygiene(repoRoot),
    evidenceLedger: checkEvidenceLedger(repoRoot),
    verifierClaims: checkVerifierClaims(repoRoot),
  };
  const violations = [
    ...checks.statusSync.violations,
    ...checks.forbiddenClaims.violations,
    ...checks.inventory.violations,
    ...checks.promptArchitecture.violations,
    ...checks.sizeRatchet.violations,
    ...checks.corrections.violations,
    ...checks.devlogHygiene.violations,
    ...checks.evidenceLedger.violations,
  ];
  const warnings = [...checks.verifierClaims.warnings];
  return { ok: violations.length === 0, checks, violations, warnings };
}

// CLI entry: print violations and exit 1 on any.
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const result = runGate();
  // Warnings print on BOTH paths and never change the exit code (WP1/100).
  const printWarnings = () => {
    if (!result.warnings?.length) return;
    console.error(`[codexclaw gate] WARN — ${result.warnings.length} verifier-claim issue(s):`);
    for (const w of result.warnings) console.error(`  - ${w}`);
  };
  if (result.ok) {
    console.log("[codexclaw gate] OK — no status drift, false-enforcement prose or inventory drift.");
    printWarnings();
    process.exit(0);
  }
  console.error("[codexclaw gate] FAIL — drift detected:");
  for (const v of result.violations) console.error(`  - ${v}`);
  printWarnings();
  process.exit(1);
}
