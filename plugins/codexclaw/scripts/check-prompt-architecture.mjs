#!/usr/bin/env node
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_PLUGIN_ROOT = resolve(HERE, "..");
export const BUDGET = { description: 320, shortDescription: 100, router: { dev: 7900, loop: 7900, pabcd: 7900, default: 7900 }, totalRouters: 112000, reference: 16384, totalReferences: 1296000 };
const CLASSES = "STRICT|DEFAULT|HEURISTIC|ESCALATE|STYLE_SAMPLE";
const ID_RE = /\b([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d{2})\b/g;

// Frozen size-exception set; emptied once all skills met budget.
export const ELIGIBLE = {
  descriptions: new Set(),
  routers: new Set(),
};

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== "node_modules") walk(p, out); }
    else if (name.endsWith(".md")) out.push(p);
  }
  return out;
}

/**
 * Read one YAML scalar by key: plain, single- or double-quoted, or a folded/literal
 * block (> or |, whose indented continuation lines are counted).
 */
export function yamlScalar(text, key) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const keyRe = new RegExp("^\\s*" + key + ":(\\s|$)");
  const i = lines.findIndex((l) => keyRe.test(l));
  if (i < 0) return null;
  const indent = /^\s*/.exec(lines[i])[0].length;
  let head = lines[i].replace(new RegExp("^\\s*" + key + ":"), "").trim();
  const block = /^[>|][0-9+-]*\s*(#.*)?$/.exec(head);
  if (block) head = "";
  const body = [];
  for (let j = i + 1; j < lines.length; j++) {
    const l = lines[j];
    if (l.trim() !== "" && /^\s*/.exec(l)[0].length <= indent) break;
    body.push(l.trim());
  }
  while (body.length && body[body.length - 1] === "") body.pop();
  if (block) return body.join(block[0].startsWith("|") ? "\n" : " ").trim();
  const v = [head, ...body].filter((x) => x !== "").join(" ");
  if (v.startsWith('"')) { try { return JSON.parse(v); } catch { return v.replace(/^"|"$/g, ""); } }
  if (v.startsWith("'")) return v.replace(/^'|'$/g, "").replace(/''/g, "'");
  return v;
}

export function frontmatterDescription(text) {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  return fm ? yamlScalar(fm[1], "description") : null;
}

export function extractTriggers(description) {
  if (!description) return [];
  const m = /\bTriggers:\s*([\s\S]+)$/i.exec(description);
  if (!m) return [];
  return m[1].replace(/\.\s*$/, "").split(",").map((t) => t.trim()).filter(Boolean);
}

function shortDescription(yamlText) {
  return yamlScalar(yamlText, "short_description");
}

/** GitHub-style heading slug. */
export function slug(heading) {
  return heading.trim().toLowerCase().replace(/<[^>]+>/g, "").replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");
}

function stripFences(text) {
  return text.replace(/^(\x60{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "");
}

function stripCode(text) {
  return stripFences(text).replace(/\x60[^\x60\n]*\x60/g, "");
}

function extractLinkTargets(prose) {
  const targets = [...prose.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((m) => m[1]);
  for (const m of prose.matchAll(/^\s{0,3}\[[^\]]+\]:\s*<?([^\s>]+)>?/gm)) targets.push(m[1]);
  return targets;
}

function headings(text) {
  const out = new Set();
  const counts = new Map();
  for (const m of stripFences(text).matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const explicit = /\{#([A-Za-z0-9_-]+)\}\s*$/.exec(m[1]);
    if (explicit) out.add(explicit[1].toLowerCase());
    const base = slug(m[1].replace(/\s*\{#[A-Za-z0-9_-]+\}\s*$/, ""));
    const n = counts.get(base) ?? 0;
    counts.set(base, n + 1);
    out.add(n === 0 ? base : base + "-" + n);
  }
  return out;
}

export function loadBaseline(pluginRoot) {
  const p = join(pluginRoot, "scripts", "prompt-architecture-baseline.json");
  if (!existsSync(p)) return { descriptions: {}, shortDescriptions: {}, routers: {}, idDefinitions: {} };
  const b = JSON.parse(readFileSync(p, "utf8"));
  return { descriptions: b.descriptions ?? {}, shortDescriptions: b.shortDescriptions ?? {}, routers: b.routers ?? {}, idDefinitions: b.idDefinitions ?? {} };
}

function ratchet(kind, key, actual, budget, baseline, eligible, violations, unit) {
  const recorded = baseline[key];
  if (recorded === undefined) {
    if (actual > budget) violations.push(kind + " " + key + ": " + actual + " " + unit + " exceeds " + budget);
    return;
  }
  if (!eligible.has(key)) violations.push(kind + " " + key + ": baseline entry for a skill outside the frozen eligible set");
  if (actual !== recorded) violations.push(kind + " " + key + ": " + actual + " " + unit + " but the baseline records " + recorded + (actual < recorded ? " (lower the record" + (actual <= budget ? " or delete it" : "") + ")" : " (growth needs a reviewed baseline change)"));
}

function checkRoutingRows(text, file, name, violations) {
  const prose = stripCode(text);
  const labels = new Map();
  for (const [, label, target] of prose.matchAll(/^ {0,3}\[([^\]]+)\]:[ \t]*<?([^\s>]+)>?/gm)) {
    labels.set(label.toLowerCase(), target);
  }
  const lines = prose.split("\n");
  const separator = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)+\|?\s*$/;
  let table = false;
  for (const [index, row] of lines.entries()) {
    table = row.includes("|") && (table || separator.test(lines[index + 1]));
    if (!table && !row.trimStart().startsWith("|")) continue;
    const paths = new Map();
    for (const [, label, inline, ref] of row.matchAll(/\[([^\]]*)\](?:\(<?([^\s)>]+)>?(?:\s+"[^"]*")?\)|\[([^\]]*)\])?/g)) {
      const target = inline ?? labels.get((ref || label).toLowerCase());
      if (!target || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target)) continue;
      const path = decodeURIComponent(target.split(/[?#]/)[0]);
      if (/\.md$/i.test(path)) paths.set(resolve(dirname(file), path), path);
    }
    if (paths.size > 1) violations.push("routing row " + name + ": multiple local files " + [...paths.values()].join(", "));
  }
}

function checkReferences(files, skillsDir, violations) {
  let total = 0;
  for (const file of files) {
    const rel = relative(skillsDir, file).split(sep).join("/");
    if (!/^[^/]+\/references?\//.test(rel)) continue;
    const bytes = statSync(file).size;
    total += bytes;
    if (bytes > BUDGET.reference) violations.push("reference " + rel + ": " + bytes + " bytes exceeds " + BUDGET.reference);
  }
  if (total > BUDGET.totalReferences) violations.push("references total: " + total + " bytes exceeds " + BUDGET.totalReferences);
}

function checkOrphanReferences(skillsDir, violations) {
  const orphans = [];
  for (const name of readdirSync(skillsDir).sort()) {
    const skillDir = resolve(skillsDir, name);
    const skillMd = join(skillDir, "SKILL.md");
    if (!existsSync(skillMd)) continue;
    const refs = [];
    for (const sub of ["references", "reference"]) {
      const dir = join(skillDir, sub);
      if (existsSync(dir) && statSync(dir).isDirectory()) walk(dir, refs);
    }
    if (refs.length === 0) continue;
    const visited = new Set([skillMd]);
    const queue = [skillMd];
    while (queue.length > 0) {
      const cur = queue.shift();
      const prose = stripCode(readFileSync(cur, "utf8"));
      for (const target of extractLinkTargets(prose)) {
        if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(target)) continue;
        const pathPart = target.split(/[?#]/)[0];
        if (!pathPart) continue;
        const dest = resolve(dirname(cur), decodeURIComponent(pathPart));
        if (!dest.endsWith(".md") || !existsSync(dest)) continue;
        if (dest.startsWith(skillDir + sep) && !visited.has(dest)) {
          visited.add(dest);
          queue.push(dest);
        }
      }
    }
    for (const ref of refs.sort()) {
      if (!visited.has(ref)) {
        const rel = relative(skillsDir, ref).split(sep).join("/");
        orphans.push(rel);
        violations.push("orphan reference " + rel + ": unreachable from " + name + "/SKILL.md");
      }
    }
  }
  return orphans;
}

function checkImplicitTriggerOverlaps(skillsDir, violations) {
  const owners = new Map();
  for (const name of readdirSync(skillsDir).sort()) {
    const skillMd = join(skillsDir, name, "SKILL.md");
    const yamlPath = join(skillsDir, name, "agents", "openai.yaml");
    if (!existsSync(skillMd) || !existsSync(yamlPath)) continue;
    if (yamlScalar(readFileSync(yamlPath, "utf8"), "allow_implicit_invocation") !== "true") continue;
    const desc = frontmatterDescription(readFileSync(skillMd, "utf8"));
    for (const token of extractTriggers(desc)) {
      const key = token.toLowerCase();
      if (!owners.has(key)) owners.set(key, new Set());
      owners.get(key).add(name);
    }
  }
  const overlaps = [];
  for (const [token, skills] of owners) {
    if (skills.size > 1) {
      const list = [...skills].sort();
      overlaps.push({ token, skills: list });
      violations.push('trigger overlap "' + token + '": shared by implicit skills ' + list.join(", "));
    }
  }
  return overlaps;
}

function checkRouters(skillsDir, baseline, eligible, violations) {
  const sizes = {};
  for (const name of readdirSync(skillsDir).sort()) {
    const skillMd = join(skillsDir, name, "SKILL.md");
    if (!existsSync(skillMd)) continue;
    const text = readFileSync(skillMd, "utf8");
    checkRoutingRows(text, skillMd, name, violations);
    const desc = frontmatterDescription(text);
    if (desc === null) violations.push("description " + name + ": missing frontmatter description");
    else ratchet("description", name, [...desc].length, BUDGET.description, baseline.descriptions, eligible.descriptions, violations, "chars");
    const yaml = join(skillsDir, name, "agents", "openai.yaml");
    if (existsSync(yaml)) {
      const sd = shortDescription(readFileSync(yaml, "utf8"));
      if (sd !== null) ratchet("short_description", name, [...sd].length, BUDGET.shortDescription, baseline.shortDescriptions, eligible.descriptions, violations, "chars");
    }
    const bytes = Buffer.byteLength(text);
    sizes[name] = bytes;
    ratchet("router", name, bytes, BUDGET.router[name] ?? BUDGET.router.default, baseline.routers, eligible.routers, violations, "bytes");
  }
  const totalRouterBytes = Object.values(sizes).reduce((sum, n) => sum + n, 0);
  if (totalRouterBytes > BUDGET.totalRouters) {
    violations.push("routers total: " + totalRouterBytes + " bytes exceeds eager budget " + BUDGET.totalRouters);
  }
  return sizes;
}

function scanRuleDefinitions(fenced, rel, defs, sentences, report) {
  for (const full of fenced.split("\n")) {
    const isHeading = /^#{1,6}\s/.test(full);
    const line = isHeading ? full : full.replace(/\x60/g, "");
    for (const m of line.matchAll(ID_RE)) {
      const id = m[1];
      const after = line.slice(m.index + id.length, m.index + id.length + 24);
      const before = line.slice(Math.max(0, m.index - 24), m.index);
      const defined = isHeading
        || new RegExp("^[)*\\s]*[(,:\u2014-]\\s*[*_]*\\s*(?:" + CLASSES + ")\\b").test(after)
        || new RegExp("\\(\\s*[*_]*(?:" + CLASSES + ")[*_]*\\s*,\\s*$").test(before);
      if (!defined) continue;
      if (!defs.has(id)) defs.set(id, new Set());
      defs.get(id).add(rel);
    }
    if (report) for (const s of line.split(/(?<=[.!?])\s+/)) {
      const n = s.replace(/[*_\x60]/g, "").replace(/\s+/g, " ").trim();
      if (n.length < 80) continue;
      if (!sentences.has(n)) sentences.set(n, new Set());
      sentences.get(n).add(rel);
    }
  }
}

export function checkPromptArchitecture({ pluginRoot = DEFAULT_PLUGIN_ROOT, baseline = loadBaseline(pluginRoot), report = false, eligible = ELIGIBLE } = {}) {
  const skillsDir = join(pluginRoot, "skills");
  const violations = [];
  const advice = [];
  const sizes = checkRouters(skillsDir, baseline, eligible, violations);
  const files = walk(skillsDir);
  checkReferences(files, skillsDir, violations);
  const orphans = checkOrphanReferences(skillsDir, violations);
  const triggerOverlaps = checkImplicitTriggerOverlaps(skillsDir, violations);
  const headingCache = new Map();
  const headingsOf = (p) => { if (!headingCache.has(p)) headingCache.set(p, headings(readFileSync(p, "utf8"))); return headingCache.get(p); };
  const defs = new Map();
  const sentences = new Map();
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    const rel = relative(pluginRoot, file).split(sep).join("/");
    for (const target of extractLinkTargets(stripCode(text))) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
      const [pathPart, frag] = target.split("#");
      const dest = pathPart ? resolve(dirname(file), decodeURIComponent(pathPart)) : file;
      if (!existsSync(dest)) { violations.push("link " + rel + ": " + target + " does not exist"); continue; }
      if (frag && dest.endsWith(".md") && !headingsOf(dest).has(frag.toLowerCase())) violations.push("link " + rel + ": #" + frag + " is not a heading in " + relative(pluginRoot, dest).split(sep).join("/"));
    }
    scanRuleDefinitions(stripFences(text), rel, defs, sentences, report);
  }
  for (const [id, where] of defs) {
    const frozen = baseline.idDefinitions[id];
    if (frozen) {
      for (const f of where) if (!frozen.includes(f)) violations.push("rule " + id + ": new definition in " + f + " (frozen legacy list: " + frozen.join(", ") + ")");
    } else if (where.size > 1) {
      violations.push("rule " + id + ": defined in " + where.size + " files: " + [...where].sort().join(", "));
    }
  }
  for (const id of Object.keys(baseline.idDefinitions)) if (!defs.has(id) || defs.get(id).size <= 1) violations.push("rule " + id + ": legacy baseline entry no longer needed (now " + (defs.get(id)?.size ?? 0) + " definition); delete it");
  if (report) for (const [s, where] of sentences) if (where.size > 1) advice.push("repeated in " + [...where].sort().join(", ") + ": " + s.slice(0, 120));
  return { ok: violations.length === 0, violations, advice, sizes, orphans, triggerOverlaps, definitions: Object.fromEntries([...defs].map(([k, v]) => [k, [...v].sort()])) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const i = args.indexOf("--plugin-root");
  const pluginRoot = i >= 0 ? resolve(args[i + 1]) : DEFAULT_PLUGIN_ROOT;
  const result = checkPromptArchitecture({ pluginRoot, report: args.includes("--report") });
  if (args.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else {
    for (const v of result.violations) console.error("  - " + v);
    for (const a of result.advice) console.log("  advice: " + a);
    console.log("[prompt-architecture] " + (result.ok ? "OK" : "FAIL — " + result.violations.length + " violation(s)"));
  }
  process.exit(result.ok ? 0 : 1);
}
