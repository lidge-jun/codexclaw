#!/usr/bin/env node
import { git } from "../../plugins/codexclaw/components/pabcd-state/src/source-identity.ts";
import { changes, isTest, totals } from "../../plugins/codexclaw/components/pabcd-state/src/diff-gate.ts";
import { scanExports } from "../../plugins/codexclaw/scripts/lint-exports.mjs";
import { diffRegressions, fileLineCap, inspectSource, LIMITS } from "../../plugins/codexclaw/scripts/lint-discipline.mjs";

const [target, head] = process.argv.slice(2);
if (!target || !head) { console.error("Usage: node .github/scripts/check-diff.mjs <base-ref> <head-ref>"); process.exit(2); }

const cwd = process.cwd();
let base;
try {
  base = git(cwd, ["merge-base", "--", target, head]).toString().trim();
} catch (err) {
  console.error(`check-diff fail-closed: cannot compute merge-base for ${target}..${head} (shallow clone? fetch-depth: 0 required). ${err.message}`);
  process.exit(1);
}
if (!base) { console.error(`check-diff fail-closed: empty merge-base for ${target}..${head}.`); process.exit(1); }

const hasBlob = (ref, path) => { try { git(cwd, ["cat-file", "-e", `${ref}:${path}`]); return true; } catch { return false; } };
const readBlobStrict = (ref, path) => (hasBlob(ref, path) ? git(cwd, ["cat-file", "blob", `${ref}:${path}`]).toString() : null);

const SELF_GRADING_PATHS = new Set([
  ".github/CODEOWNERS", ".github/scripts/check-diff.mjs", ".github/scripts/run-trusted-base-policy.mjs",
  ".github/workflows/ci.yml", ".github/workflows/packed-install.yml",
  "tsconfig.ci.json", "plugins/codexclaw/gui/tsconfig.json", "package.json",
  "plugins/codexclaw/components/pabcd-state/src/diff-gate.ts",
  "plugins/codexclaw/scripts/lint-discipline.mjs", "plugins/codexclaw/scripts/lint-lexer.mjs",
  "plugins/codexclaw/scripts/lint-exports.mjs", "plugins/codexclaw/scripts/lint-test-rules.mjs",
  "plugins/codexclaw/scripts/gate.mjs", "plugins/codexclaw/scripts/inventory.mjs",
  "plugins/codexclaw/scripts/check-prompt-architecture.mjs", "plugins/codexclaw/scripts/prompt-architecture-baseline.json",
  "plugins/codexclaw/scripts/check-corrections.mjs", "plugins/codexclaw/corrections/registry.json",
]);

const prefix = "plugins/codexclaw/";
const allChangedPaths = git(cwd, ["diff", "--no-renames", "--name-only", "-z", base, head]).toString().split("\0").filter(Boolean);
const changed = new Set(allChangedPaths);
const selfGradingTouched = allChangedPaths.filter((p) => SELF_GRADING_PATHS.has(p));

function measureUnchanged(rel) {
  const path = prefix + rel;
  if (changed.has(path)) return null;
  const source = readBlobStrict(base, path);
  return source === null ? null : inspectSource(rel, source);
}

const EXPORT_SCAN_ROOTS = ["components", "scripts", "skills", "gui/src", "bin"];

function baseScanGraph() {
  const paths = git(cwd, ["ls-tree", "-rz", "--name-only", base, "--", ...EXPORT_SCAN_ROOTS.map((dir) => prefix + dir)])
    .toString().split("\0").filter(Boolean).map((path) => path.slice(prefix.length));
  return scanExports(paths, (rel) => git(cwd, ["cat-file", "blob", base + ":" + prefix + rel]).toString());
}

function checkExportEntries(before, after, errs, getBaseGraph) {
  const existing = new Set(before.unusedExports ?? []);
  const keys = after.unusedExports ?? [];
  if (!Array.isArray(keys) || keys.length !== new Set(keys).size) throw new Error("invalid unusedExports list");
  let unused;
  for (const key of keys) {
    if (existing.has(key)) continue;
    if (!changed.has(prefix + key.split("::")[0])) {
      unused ??= new Set(getBaseGraph().unusedExports);
      if (unused.has(key)) continue;
    }
    errs.push(`anti-tamper: new unused export '${key}' cannot be added`);
  }
}

function checkTypeCycleEntries(before, after, errs, getBaseGraph) {
  const existing = new Map((before.typeCycles ?? []).map((entry) => [entry.edge, new Set(entry.paths ?? [])]));
  const next = after.typeCycles ?? [];
  if (!Array.isArray(next)) throw new Error("invalid typeCycles list");
  const seenEdges = new Set();
  let baseTypeCycles;
  const getBasePaths = (edge) => {
    baseTypeCycles ??= new Map((getBaseGraph().typeCycles ?? []).map((e) => [e.edge, new Set(e.paths ?? [])]));
    return baseTypeCycles.get(edge);
  };
  for (const entry of next) {
    if (!entry || typeof entry.edge !== "string" || !Array.isArray(entry.paths) || seenEdges.has(entry.edge)) {
      throw new Error("invalid typeCycles entry");
    }
    seenEdges.add(entry.edge);
    if (entry.paths.length !== new Set(entry.paths).size) throw new Error("duplicate typeCycles path");
    const prevPaths = existing.get(entry.edge);
    for (const p of entry.paths) {
      if (prevPaths?.has(p) || getBasePaths(entry.edge)?.has(p)) continue;
      errs.push(`anti-tamper: new typeCycles path '${p}' cannot be added under '${entry.edge}'`);
    }
  }
}

function checkSizeEntries(before, after) {
  const errs = [];
  for (const [k, v] of Object.entries(after.files ?? {})) {
    const prev = before.files?.[k];
    if (prev === undefined) {
      if (v > fileLineCap(k) && measureUnchanged(k)?.lines === v) continue;
      errs.push(`anti-tamper: new oversized file '${k}' (${v}L) cannot be added`);
    } else if (!Number.isSafeInteger(v) || v > prev) errs.push(`anti-tamper: '${k}' ceiling raised ${prev} -> ${v}`);
  }
  for (const [k, v] of Object.entries(after.functions ?? {})) {
    const prev = before.functions?.[k];
    if (!prev) {
      const [rel, name] = k.split("::");
      const m = measureUnchanged(rel)?.functions.get(name);
      if (m && (m.lines > LIMITS.fnLines || m.branches > LIMITS.fnBranches) && m.lines === v.lines && m.branches === v.branches) continue;
      errs.push(`anti-tamper: new oversized function '${k}' cannot be added`);
    } else {
      for (const key of ["lines", "branches"]) {
        if (!Number.isSafeInteger(v[key]) || v[key] > prev[key]) errs.push(`anti-tamper: '${k}' ${key} ceiling raised ${prev[key]} -> ${v[key]}`);
      }
    }
  }
  let cachedGraph;
  const getBaseGraph = () => (cachedGraph ??= baseScanGraph());
  checkExportEntries(before, after, errs, getBaseGraph);
  checkTypeCycleEntries(before, after, errs, getBaseGraph);
  return errs;
}

function checkPromptEntries(before, after) {
  const errs = [];
  for (const group of Object.keys(before)) if (!Object.hasOwn(after, group)) errs.push(`anti-tamper: deleted prompt section '${group}'`);
  for (const [group, entries] of Object.entries(after)) {
    if (!Object.hasOwn(before, group)) errs.push(`anti-tamper: new prompt section '${group}'`);
    if (!entries || typeof entries !== "object" || Array.isArray(entries)) throw new Error("invalid prompt section " + group);
    for (const [key, value] of Object.entries(entries)) {
      const prev = before[group]?.[key];
      if (prev === undefined) errs.push(`anti-tamper: new prompt entry '${group}.${key}'`);
      else if (Array.isArray(prev)) {
        if (!Array.isArray(value) || value.length > prev.length || value.some((v) => !prev.includes(v))) {
          errs.push(`anti-tamper: new definition in '${group}.${key}'`);
        }
      } else if (!Number.isSafeInteger(value) || value > prev) errs.push(`anti-tamper: '${group}.${key}' ceiling raised ${prev} -> ${value}`);
    }
  }
  return errs;
}

function checkJsonAntiTamper(path, label, check, defaultBefore) {
  const beforeRaw = readBlobStrict(base, path);
  const afterRaw = readBlobStrict(head, path);
  if (afterRaw === null) return [`anti-tamper: ${path} was deleted`];
  try {
    const after = JSON.parse(afterRaw);
    if (beforeRaw === null && defaultBefore === undefined) return [];
    const before = beforeRaw === null ? defaultBefore : JSON.parse(beforeRaw);
    return check(before, after);
  } catch (err) {
    return [`anti-tamper fail-closed: invalid ${label} ${path}: ${err.message}`];
  }
}

function checkRegistryEntries(before, after) {
  if (!after || typeof after !== "object" || !Array.isArray(after.rules)) throw new Error("missing rules array");
  const afterById = new Map();
  for (const rule of after.rules) {
    if (!rule || typeof rule.id !== "string" || !rule.id.trim()) throw new Error("rule missing id");
    if (afterById.has(rule.id)) throw new Error(`duplicate rule id '${rule.id}'`);
    afterById.set(rule.id, rule);
  }
  const errs = [];
  for (const prev of before.rules ?? []) {
    const cur = afterById.get(prev.id);
    if (!cur) { errs.push(`anti-tamper: deleted correction rule '${prev.id}'`); continue; }
    if (typeof cur.enforcer !== "string" || !cur.enforcer.trim() || cur.enforcer !== prev.enforcer) {
      errs.push(`anti-tamper: correction rule '${prev.id}' enforcer changed '${prev.enforcer}' -> '${cur.enforcer}'`);
    }
    if (!Array.isArray(cur.expectedRules)) {
      errs.push(`anti-tamper: correction rule '${prev.id}' expectedRules must be an array`);
      continue;
    }
    const curExpected = new Set(cur.expectedRules);
    for (const item of prev.expectedRules ?? []) {
      if (!curExpected.has(item)) errs.push(`anti-tamper: correction rule '${prev.id}' removed expectedRule '${item}'`);
    }
  }
  return errs;
}

const TSCONFIG_PATHS = ["tsconfig.ci.json", "plugins/codexclaw/gui/tsconfig.json"];
const STRICT_TS_FLAG_LOWER = /^(?:strict|strict[a-z0-9_]*|noimplicit[a-z0-9_]*|nofallthrough[a-z0-9_]*|nounused[a-z0-9_]*|verbatimmodulesyntax|erasablesyntaxonly|useunknownincatchvariables|alwaysstrict|exactoptionalpropertytypes|nouncheckedindexedaccess|nopropertyaccessfromindexsignature)$/;
const PERMISSIVE_TS_FLAGS = new Set(["allowunreachablecode", "allowunusedlabels"]);
const REQUIRED_TYPECHECK_SEGMENTS = ["tsc -p tsconfig.ci.json --noEmit", "tsc -p plugins/codexclaw/gui/tsconfig.json --noEmit"];
const REQUIRED_PKG_SCRIPTS = [
  ["build", /\bnode\s+plugins\/codexclaw\/scripts\/build\.mjs\b/],
  ["gate", /\bnode\s+plugins\/codexclaw\/scripts\/gate\.mjs\b/],
  ["test", /\bnode\s+plugins\/codexclaw\/scripts\/test\.mjs\s+\S/],
];
const CI_WORKFLOW_PATH = ".github/workflows/ci.yml";
const REQUIRED_CI_JOBS = ["gates", "test", "test-macos", "test-windows", "ci"];
const REQUIRED_CI_NEEDS = ["gates", "test", "test-macos", "test-windows"];
const STEP_FIELDS = { name: "name", if: "if", "continue-on-error": "continueOnError", uses: "uses", run: "run" };
const REQUIRED_JOB_COMMANDS = {
  gates: [
    ["npm run build", /\bnpm\s+run\s+build\b/],
    ["gate.mjs", /\bnode\s+["']?plugins\/codexclaw\/scripts\/gate\.mjs\b/],
    ["standalone lint --files smoke", /\bnode\s+["']?\$TMP\/bin\/cxc\.mjs["']?\s+lint\s+--files\b/],
    ["standalone lint --exports smoke", /\bnode\s+["']?\$TMP\/bin\/cxc\.mjs["']?\s+lint\s+--exports\b/],
    ["standalone correct smoke", /\bnode\s+["']?\$TMP\/bin\/cxc\.mjs["']?\s+correct\s+--check\b/],
    ["$TMP_POLICY/run-trusted-base-policy.mjs", /\bnode\s+["']?\$TMP_POLICY\/run-trusted-base-policy\.mjs\b/],
    ["base BASE_POLICY_COMPLETE check", /\bgrep\b[^\n]*BASE_POLICY_COMPLETE[^\n]*base\.stdout\b/],
    ["run-trusted-base-policy.mjs", /\bnode\s+["']?(?:\.\/)?\.github\/scripts\/run-trusted-base-policy\.mjs\b/],
    ["HEAD BASE_POLICY_COMPLETE check", /\bgrep\b[^\n]*BASE_POLICY_COMPLETE[^\n]*head\.stdout\b/],
  ],
  test: [
    ["npm run typecheck", /\bnpm\s+run\s+typecheck\b/],
    ["npm test", /\bnpm\s+test\b/],
    ["inventory.mjs --check", /\bnode\s+["']?plugins\/codexclaw\/scripts\/inventory\.mjs\s+--check\b/],
    ["gate.mjs", /\bnode\s+["']?plugins\/codexclaw\/scripts\/gate\.mjs\b/],
    ["platform-smoke.mjs", /\bnode\s+["']?plugins\/codexclaw\/scripts\/platform-smoke\.mjs\b/],
  ],
  "test-macos": [
    ["npm test", /\bnpm\s+test\b/],
    ["gate.mjs", /\bnode\s+["']?plugins\/codexclaw\/scripts\/gate\.mjs\b/],
    ["platform-smoke.mjs", /\bnode\s+["']?plugins\/codexclaw\/scripts\/platform-smoke\.mjs\b/],
  ],
  "test-windows": [
    ["npm test -- --shard", /\bnpm\s+test\s+--\s+--shard\b/],
    ["gate.mjs", /\bnode\s+["']?plugins\/codexclaw\/scripts\/gate\.mjs\b/],
    ["platform-smoke.mjs", /\bnode\s+["']?plugins\/codexclaw\/scripts\/platform-smoke\.mjs\b/],
  ],
};

function checkTsconfigScope(path, before, after, errs) {
  if (Array.isArray(before?.include)) {
    if (!Array.isArray(after.include)) errs.push(`anti-tamper: ${path} removed include array`);
    else for (const pat of before.include) if (!after.include.includes(pat)) errs.push(`anti-tamper: ${path} removed include pattern '${pat}'`);
  }
  const beforeExclude = new Set(Array.isArray(before?.exclude) ? before.exclude : []);
  if (after.exclude !== undefined) {
    if (!Array.isArray(after.exclude)) errs.push(`anti-tamper: ${path} invalid exclude value`);
    else for (const pat of after.exclude) if (typeof pat !== "string" || !beforeExclude.has(pat)) errs.push(`anti-tamper: ${path} added exclude pattern '${String(pat)}'`);
  }
  if (before?.files === undefined) {
    if (Object.hasOwn(after, "files")) errs.push(`anti-tamper: ${path} added files array`);
  } else if (!Array.isArray(after.files)) errs.push(`anti-tamper: ${path} removed files array`);
  else if (Array.isArray(before.files)) {
    for (const file of before.files) if (!after.files.includes(file)) errs.push(`anti-tamper: ${path} removed files entry '${file}'`);
  }
  if (JSON.stringify(before?.extends) !== JSON.stringify(after.extends)) {
    const verb = before?.extends === undefined ? "added" : after.extends === undefined ? "removed" : "changed";
    errs.push(`anti-tamper: ${path} ${verb} extends`);
  }
}

function normalizeCompilerOptions(opts, path, errs) {
  const map = new Map();
  for (const [rawKey, value] of Object.entries(opts)) {
    const key = rawKey.toLowerCase();
    if (map.has(key) && errs) errs.push(`anti-tamper: ${path} duplicate compilerOptions key '${rawKey}'`);
    map.set(key, { rawKey, value });
  }
  return map;
}

function checkTsconfigEntries(path, before, after) {
  if (!after || typeof after !== "object" || Array.isArray(after)) throw new Error("root must be a JSON object");
  const afterOpts = after.compilerOptions;
  if (!afterOpts || typeof afterOpts !== "object" || Array.isArray(afterOpts)) throw new Error("missing compilerOptions object");
  const beforeOpts = before?.compilerOptions && typeof before.compilerOptions === "object" ? before.compilerOptions : {};
  const errs = [];
  const beforeNorm = normalizeCompilerOptions(beforeOpts, path, null);
  const afterNorm = normalizeCompilerOptions(afterOpts, path, errs);
  const afterNoCheck = afterNorm.get("nocheck");
  if (afterNoCheck && afterNoCheck.value !== false) {
    errs.push(`anti-tamper: ${path} enabled compilerOptions.noCheck (via '${afterNoCheck.rawKey}')`);
  }
  const afterDep = afterNorm.get("ignoredeprecations");
  if (afterDep && afterDep.value !== undefined && afterDep.value !== beforeNorm.get("ignoredeprecations")?.value) {
    errs.push(`anti-tamper: ${path} changed compilerOptions.ignoreDeprecations (via '${afterDep.rawKey}')`);
  }
  for (const [key, { rawKey, value }] of beforeNorm) {
    if (STRICT_TS_FLAG_LOWER.test(key) && value === true && afterNorm.get(key)?.value !== true) errs.push(`anti-tamper: ${path} weakened compilerOptions.${rawKey}`);
  }
  for (const [key, { rawKey, value }] of afterNorm) {
    if (STRICT_TS_FLAG_LOWER.test(key) && value === false && beforeNorm.get(key)?.value !== false) errs.push(`anti-tamper: ${path} disabled compilerOptions.${rawKey}`);
  }
  for (const key of PERMISSIVE_TS_FLAGS) {
    const prev = beforeNorm.get(key), cur = afterNorm.get(key);
    if (prev?.value === false && cur?.value !== false) errs.push(`anti-tamper: ${path} weakened compilerOptions.${prev.rawKey}`);
    else if (cur?.value === true && prev?.value !== true) errs.push(`anti-tamper: ${path} enabled compilerOptions.${cur.rawKey}`);
  }
  checkTsconfigScope(path, before, after, errs);
  return errs;
}

function stripCommentOutsideQuotes(line) {
  let quote = "";
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) { if (ch === "\\" && quote === '"') i++; else if (ch === quote) quote = ""; }
    else if (ch === "'" || ch === '"') quote = ch;
    else if (ch === "#" && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i);
  }
  return line;
}

function unquoteYaml(raw) {
  const s = raw.trim();
  return s.length >= 2 && ((s[0] === "'" && s.at(-1) === "'") || (s[0] === '"' && s.at(-1) === '"')) ? s.slice(1, -1) : s;
}

function parseYamlKv(trimmed) {
  const m = /^([A-Za-z0-9_-]+)\s*:(?:\s+(.*))?$/.exec(trimmed);
  return m ? { key: m[1], val: (m[2] ?? "").trim() } : null;
}

function readBlockScalar(lines, startIdx, parentIndent) {
  const out = [];
  let blockIndent = -1, i = startIdx;
  for (; i < lines.length; i++) {
    const raw = lines[i];
    if (!raw.trim()) { out.push(""); continue; }
    const indent = raw.match(/^ */)[0].length;
    if (indent <= parentIndent) break;
    if (blockIndent < 0) blockIndent = indent;
    out.push(raw.slice(Math.min(indent, blockIndent)));
  }
  return { text: out.join("\n"), nextIdx: i };
}

function readScalarValue(lines, idx, parentIndent, val) {
  return /^[|>][0-9+-]*$/.test(val) ? readBlockScalar(lines, idx + 1, parentIndent) : { text: unquoteYaml(val), nextIdx: idx + 1 };
}

function parseWorkflowSteps(lines, startIdx, stepsIndent) {
  const steps = [];
  let step = null, stepKeyIndent = -1, itemIndent = -1;
  for (let i = startIdx; i < lines.length; i++) {
    const clean = stripCommentOutsideQuotes(lines[i]).trimEnd();
    if (!clean.trim()) continue;
    const indent = clean.match(/^ */)[0].length;
    if (indent <= stepsIndent) return { steps, nextIdx: i };
    const trimmed = clean.slice(indent);
    if ((itemIndent < 0 || indent === itemIndent) && /^-(?:\s|$)/.test(trimmed)) {
      itemIndent = indent;
      step = { name: "", if: "", continueOnError: "", uses: "", run: "" };
      steps.push(step);
      const rest = trimmed.slice(1).trimStart();
      stepKeyIndent = rest ? indent + (trimmed.length - rest.length) : -1;
      const kv = rest ? parseYamlKv(rest) : null;
      if (kv) {
        const res = readScalarValue(lines, i, stepKeyIndent, kv.val);
        if (STEP_FIELDS[kv.key]) step[STEP_FIELDS[kv.key]] = res.text;
        i = res.nextIdx - 1;
      }
      continue;
    }
    if (!step) continue;
    if (stepKeyIndent < 0) stepKeyIndent = indent;
    if (indent !== stepKeyIndent) continue;
    const kv = parseYamlKv(trimmed);
    if (!kv) continue;
    const res = readScalarValue(lines, i, indent, kv.val);
    if (STEP_FIELDS[kv.key]) step[STEP_FIELDS[kv.key]] = res.text;
    i = res.nextIdx - 1;
  }
  return { steps, nextIdx: lines.length };
}

function parseNeedsList(lines, startIdx, keyIndent, inlineVal) {
  if (inlineVal) {
    const inner = inlineVal.startsWith("[") && inlineVal.endsWith("]") ? inlineVal.slice(1, -1) : inlineVal;
    return { needs: inner.split(",").map(unquoteYaml).filter(Boolean), nextIdx: startIdx };
  }
  const needs = [];
  let i = startIdx;
  for (; i < lines.length; i++) {
    const clean = stripCommentOutsideQuotes(lines[i]).trimEnd();
    if (!clean.trim()) continue;
    const indent = clean.match(/^ */)[0].length;
    if (indent <= keyIndent) break;
    const m = /^-\s+(.+)$/.exec(clean.slice(indent));
    if (m) needs.push(unquoteYaml(m[1]));
  }
  return { needs, nextIdx: i };
}

function parseWorkflowJobs(raw) {
  const lines = raw.split(/\r?\n/);
  const jobs = new Map(), duplicateJobs = [];
  let inJobs = false, jobIndent = -1, jobPropIndent = -1, curJob = null;
  for (let i = 0; i < lines.length; i++) {
    const clean = stripCommentOutsideQuotes(lines[i]).trimEnd();
    if (!clean.trim()) continue;
    const indent = clean.match(/^ */)[0].length;
    const trimmed = clean.slice(indent);
    if (!inJobs) { if (indent === 0 && /^jobs\s*:$/.test(trimmed)) inJobs = true; continue; }
    if (indent === 0) break;
    if (jobIndent < 0 || indent === jobIndent) {
      const kv = parseYamlKv(trimmed);
      if (!kv) continue;
      jobIndent = indent;
      jobPropIndent = -1;
      if (jobs.has(kv.key)) duplicateJobs.push(kv.key);
      curJob = { id: kv.key, if: "", continueOnError: "", needs: [], steps: [] };
      jobs.set(kv.key, curJob);
      continue;
    }
    if (!curJob) continue;
    if (jobPropIndent < 0) jobPropIndent = indent;
    if (indent !== jobPropIndent) continue;
    const kv = parseYamlKv(trimmed);
    if (!kv) continue;
    if (kv.key === "if" || kv.key === "continue-on-error") {
      const res = readScalarValue(lines, i, indent, kv.val);
      if (kv.key === "if") curJob.if = res.text; else curJob.continueOnError = res.text;
      i = res.nextIdx - 1;
    } else if (kv.key === "needs") {
      const res = parseNeedsList(lines, i + 1, indent, kv.val);
      curJob.needs = res.needs;
      i = res.nextIdx - 1;
    } else if (kv.key === "steps") {
      const res = parseWorkflowSteps(lines, i + 1, indent);
      curJob.steps = res.steps;
      i = res.nextIdx - 1;
    }
  }
  return { jobs, duplicateJobs };
}

function unwrapGhaExpr(raw) {
  const s = (raw ?? "").trim();
  const m = /^\$\{\{\s*([\s\S]*?)\s*\}\}$/.exec(s);
  return (m ? m[1] : s).trim().toLowerCase();
}

const isDisabledIf = (expr) => ["false", "0", "''", '""', "!true", "false()"].includes(unwrapGhaExpr(expr));
const isContinueOnError = (expr) => { const n = unwrapGhaExpr(expr); return n !== "" && n !== "false" && n !== "0"; };
const isAlwaysIf = (expr) => unwrapGhaExpr(expr).replace(/\s+/g, "") === "always()";

function hasActiveRunMatch(runText, regex) {
  if (!runText) return false;
  const lines = runText.split(/\r?\n/);
  if (lines.some((line) => /^set\s+\+e\b/.test(stripCommentOutsideQuotes(line).trim()))) return false;
  return lines.some((line) => {
    const active = stripCommentOutsideQuotes(line).trim();
    if (!active || /\|\|\s*(?:true|:|exit\s+0)\b/.test(active)) return false;
    if (/^(?:echo|printf|true|:)\b/.test(active) || /^(?:if\s+false\b|false\s*&&)/.test(active)) return false;
    return regex.test(active);
  });
}

function jobHasActiveCommand(job, regex) {
  if (!job || isDisabledIf(job.if) || isContinueOnError(job.continueOnError)) return false;
  return job.steps.some((s) => !isDisabledIf(s.if) && !isContinueOnError(s.continueOnError) && hasActiveRunMatch(s.run, regex));
}

function checkWorkflowAntiTamper(path) {
  if (!changed.has(path)) return [];
  const beforeRaw = readBlobStrict(base, path);
  if (beforeRaw === null) return [];
  const afterRaw = readBlobStrict(head, path);
  if (afterRaw === null) return [`anti-tamper: ${path} was deleted`];
  const { jobs: beforeJobs } = parseWorkflowJobs(beforeRaw);
  const { jobs: afterJobs, duplicateJobs } = parseWorkflowJobs(afterRaw);
  const errs = duplicateJobs.map((j) => `anti-tamper: ${path} duplicate job '${j}'`);
  for (const jobId of REQUIRED_CI_JOBS) {
    if (!beforeJobs.has(jobId)) continue;
    const afterJob = afterJobs.get(jobId);
    if (!afterJob) { errs.push(`anti-tamper: ${path} removed required job '${jobId}'`); continue; }
    if (isDisabledIf(afterJob.if)) errs.push(`anti-tamper: ${path} disabled required job '${jobId}' via if`);
    if (isContinueOnError(afterJob.continueOnError)) errs.push(`anti-tamper: ${path} enabled continue-on-error on required job '${jobId}'`);
  }
  const beforeCi = beforeJobs.get("ci"), afterCi = afterJobs.get("ci");
  if (beforeCi && afterCi) {
    if (isAlwaysIf(beforeCi.if) && !isAlwaysIf(afterCi.if)) errs.push(`anti-tamper: ${path} dropped 'if: always()' on job 'ci'`);
    for (const dep of REQUIRED_CI_NEEDS) {
      if (beforeCi.needs.includes(dep) && !afterCi.needs.includes(dep)) errs.push(`anti-tamper: ${path} removed '${dep}' from ci.needs`);
    }
  }
  for (const [jobId, reqs] of Object.entries(REQUIRED_JOB_COMMANDS)) {
    const beforeJob = beforeJobs.get(jobId), afterJob = afterJobs.get(jobId);
    if (!beforeJob || !afterJob) continue;
    for (const [label, regex] of reqs) {
      if (jobHasActiveCommand(beforeJob, regex) && !jobHasActiveCommand(afterJob, regex)) {
        errs.push(`anti-tamper: ${path} job '${jobId}' removed required gate command '${label}'`);
      }
    }
  }
  return errs;
}

const isNeuteredCmd = (cmd) => { const s = cmd.trim(); return !s || /\|\|\s*(?:true|:|exit\s+0)\b/.test(s) || /^(?:echo|printf|true|:)\b/.test(s); };

function checkPackageScripts(before, after, hasCiTsconfig) {
  if (!after || typeof after !== "object" || Array.isArray(after)) throw new Error("root must be a JSON object");
  const errs = [];
  if (typeof before?.scripts?.typecheck === "string" || hasCiTsconfig) {
    const cmd = after.scripts?.typecheck;
    if (typeof cmd !== "string" || !cmd.trim()) errs.push("anti-tamper: package.json scripts.typecheck was deleted");
    else {
      const segments = cmd.split("&&").map((s) => s.trim().replace(/\s+/g, " "));
      for (const required of REQUIRED_TYPECHECK_SEGMENTS) {
        if (!segments.includes(required)) errs.push(`anti-tamper: package.json scripts.typecheck must invoke '${required}'`);
      }
      if (isNeuteredCmd(cmd)) errs.push("anti-tamper: package.json scripts.typecheck was neutered");
    }
  }
  for (const [name, regex] of REQUIRED_PKG_SCRIPTS) {
    const prev = before?.scripts?.[name];
    if (typeof prev !== "string" || !regex.test(prev)) continue;
    const cur = after.scripts?.[name];
    if (typeof cur !== "string" || !cur.trim()) errs.push(`anti-tamper: package.json scripts.${name} was deleted`);
    else if (isNeuteredCmd(cur) || !regex.test(cur)) errs.push(`anti-tamper: package.json scripts.${name} was neutered or weakened`);
  }
  const prevTest = before?.scripts?.test, curTest = after.scripts?.test;
  if (typeof prevTest === "string" && typeof curTest === "string") {
    for (const anchor of ["plugins/codexclaw/test/*.test.mjs", ".github/scripts/run-trusted-base-policy.test.mjs"]) {
      if (prevTest.includes(anchor) && !curTest.includes(anchor)) errs.push(`anti-tamper: package.json scripts.test dropped '${anchor}'`);
    }
  }
  return errs;
}

function reportErrors(path, errors) {
  for (const error of errors) { console.error(JSON.stringify({ path, error })); process.exitCode = 1; }
}

for (const [name, check] of [["size-ratchet", checkSizeEntries], ["prompt-architecture", checkPromptEntries]]) {
  const path = prefix + "scripts/" + name + "-baseline.json";
  if (changed.has(path)) reportErrors(path, checkJsonAntiTamper(path, "baseline", check, undefined));
}

const registryPath = prefix + "corrections/registry.json";
if (changed.has(registryPath)) reportErrors(registryPath, checkJsonAntiTamper(registryPath, "registry", checkRegistryEntries, { rules: [] }));

for (const path of TSCONFIG_PATHS) {
  if (changed.has(path)) reportErrors(path, checkJsonAntiTamper(path, "tsconfig", (b, a) => checkTsconfigEntries(path, b, a), null));
}
if (changed.has("package.json")) {
  reportErrors("package.json", checkJsonAntiTamper("package.json", "package.json", (b, a) => checkPackageScripts(b, a, hasBlob(head, "tsconfig.ci.json")), null));
}
reportErrors(CI_WORKFLOW_PATH, checkWorkflowAntiTamper(CI_WORKFLOW_PATH));

const rows = changes(cwd, base, head);
const { production, tests, net, newFiles } = totals(rows);
let declarations = 0;

for (const { path, previous, deleted } of rows) {
  if (!/\.[cm]?[jt]sx?$/.test(path) || path.includes("/corrections/fixtures/")) continue;
  const beforeText = previous ? readBlobStrict(base, previous) : "";
  const afterText = deleted ? "" : readBlobStrict(head, path);
  if (beforeText === null || afterText === null) { reportErrors(path, ["check-diff fail-closed: unreadable git blob"]); continue; }
  const before = inspectSource(previous ?? path, beforeText);
  const after = inspectSource(path, afterText);
  declarations += (isTest(path) ? after.declarations : 0) - (previous && isTest(previous) ? before.declarations : 0);
  if (!deleted) reportErrors(path, diffRegressions(before, after));
}

console.log(`Production +${production}, tests +${tests}, net test lines ${net}, declarations ${declarations}, new test files ${newFiles}`);
if (selfGradingTouched.length > 0) {
  console.log(`::warning::Self-grading surface modified (${selfGradingTouched.join(", ")}). Require independent maintainer review against base-branch policy.`);
}
if (process.env.CI_TRAIN !== "true" && (declarations >= 8 || net >= 150 || newFiles)) {
  const newTestFiles = rows.filter((row) => !row.previous && isTest(row.path)).map((row) => row.path);
  const paths = newTestFiles.length ? " New test files: " + newTestFiles.join(", ") : "";
  console.log("::warning::Review test growth. Name the costly regression, missing coverage and why the existing suite cannot cover it." + paths);
}
if (production > 500) console.log("::warning::Over 500 production additions. Review scope and split independent concerns.");
if (tests > production) console.log("::warning::Test additions exceed production. Check requires a named reviewer and justification.");
