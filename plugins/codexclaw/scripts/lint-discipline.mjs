#!/usr/bin/env node
/**
 * Zero-dependency mechanical discipline linter & shrink-only ratchet.
 * Ships inside plugins/codexclaw/ with no node_modules requirement.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterType, buildCodeLinePrefix, expressionEnd, findMatching, groupComments, lex } from "./lint-lexer.mjs";
import { scanExports } from "./lint-exports.mjs";
import { inspectTests } from "./lint-test-rules.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_PLUGIN_ROOT = resolve(HERE, "..");
export const DEFAULT_BASELINE_PATH = join(HERE, "size-ratchet-baseline.json");

export const LIMITS = Object.freeze({
  file: { ts: 500, mjs: 600, test: 800 },
  fnLines: 200, fnBranches: 40, commentLines: 4,
});

const STOP_WORDS = new Set("a an and are as at be by for from get gets has have if in into is it its of on or set sets that the this to use used using with".split(" "));
const ENTRY_BASENAMES = new Set(["index", "cli", "cxc", "codexclaw", "mcp", "mod", "main"]);
const CODE_EXT_RE = /\.[cm]?[jt]sx?$/i;
const TEST_FILE_RE = /(?:^|\/)(?:tests?|__tests__|e2e)(?:\/|$)|(?:[._-](?:test|tests|spec)\.[cm]?[jt]sx?$)/i;
const ALLOW_RE = /discipline-allow:\s*([\w-]+)\s+(\S.{7,})/;
const LICENSE_RE = /^\s*(?:\/\/|\/\*+)\s*\*?\s*(?:!|@license\b|SPDX-License-Identifier:|copyright\b)/i;
const SUPPRESSION_RE = /^(?:@ts-(?:ignore|expect-error|nocheck)|(?:eslint|oxlint)-disable(?:-next-line|-line)?|(?:istanbul|v8|c8)\s+ignore|biome-ignore|prettier-ignore)\b/;
const JUSTIFIED_SUPPRESSION_RE = /(?:--|:)\s*\S.{2,}|^@ts-\S+\s+\S+\s+\S+|^prettier-ignore\b/;
const BARE_DISABLE_RE = /^(?:eslint|oxlint)-disable(?:-next-line|-line)?(?:\s+--|\s*$)/;
const DIVIDER_RE = /^(?:[-=*#~_/+]{3,}.*|.*[-=*#~_]{3,})$/;
const AAA_RE = /^(?:arrange|act|assert|given|when|then|aaa)\s*[:.-]?$/i;
const TICKET_RE = /(?<![\w/&#-])#[1-9]\d{1,5}(?![\w-])/;
const NARRATION_RE = /^(?:#\d+\s*$|(?:pr|wave|batch|phase|step)\s*#?\d+|let me\b|i['’]ve added\b|here we\b|next we\b)/i;
const WORKAROUND_RE = /\b(?:for now|temporary|workaround)\b/i;
const LINK_OR_ISSUE_RE = /(?:https?:\/\/\S+|(?:#|\/issues\/)\d+\b|\bRFC\s*\d+\b)/i;
const TODO_RE = /\b(?:TODO|FIXME|XXX|HACK)\b/i;
const COMMENTED_CODE_RE = /^(?:(?:const|let|var)\s+\w+\s*=|(?:if|for|while|switch|function\s+\w+)\s*\(|(?:return|throw|import|export)\b.*;|[\w$.]+\s*=.*;|(?:await\s+)?[\w$.]+\([^)]*\);?$)/;
const DECL_RE = /^\s*(?:(?:export|default|async|declare|readonly|private|public|protected|static|abstract)\s+)*(?:function|const|let|var|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/;
const CONTROL_KW = new Set(["if", "for", "while", "switch", "catch", "with", "return", "throw", "typeof", "void", "delete", "await", "new", "case", "else", "do", "try"]);
const BRANCH_KW = new Set(["if", "for", "while", "case", "catch"]);
const BRANCH_OP = new Set(["?", "&&", "||", "??"]);

export function isTestPath(filePath) {
  return TEST_FILE_RE.test(filePath.replaceAll("\\", "/"));
}

export function fileLineCap(filePath) {
  if (isTestPath(filePath)) return LIMITS.file.test;
  return /\.mjs$/i.test(filePath) ? LIMITS.file.mjs : LIMITS.file.ts;
}

function normalizeWords(text, stripStops) {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > (stripStops ? 1 : 0) && (!stripStops || !STOP_WORDS.has(w)))
    .map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w));
}

function classifyCommentRow(s, isTs, isJsDoc, next) {
  if (DIVIDER_RE.test(s)) return ["comment-divider", "Remove banner divider; split the file by responsibility if needed."];
  if (AAA_RE.test(s)) return ["comment-aaa", "Remove Arrange/Act/Assert step label; let test structure speak."];
  if (!isJsDoc && !/\b(?:TODO|FIXME|RFC)\b|https?:\/\//i.test(s) &&
      TICKET_RE.test(s.replace(/\b(?:issue|fixes|closes|refs)\s+#[0-9]+/gi, ""))) {
    return ["comment-narration", "Give the ticket context or link the issue."];
  }
  if (isJsDoc && (!next || next.startsWith("@")) && (/^@(?:param\s+(?:\{[^}]+\}\s+)?\S+|returns?(?:\s+\{[^}]+\})?)\s*[\p{P}\p{S}\s]*$/iu).test(s)) {
    return ["comment-jsdoc-empty", "Describe the parameter or return value, or remove the empty tag."];
  }
  if (NARRATION_RE.test(s) || (WORKAROUND_RE.test(s) && !LINK_OR_ISSUE_RE.test(s))) {
    return ["comment-narration", "Remove narration/history; keep only non-obvious constraints or link an issue/RFC."];
  }
  if (TODO_RE.test(s) && !LINK_OR_ISSUE_RE.test(s)) return ["comment-todo", "Link TODO/FIXME to an issue (#123 or URL) or fix it now."];
  if (isTs && isJsDoc && (/@(?:param|returns?|type|typedef|property)\s*\{/).test(s)) {
    return ["comment-jsdoc-type", "Drop redundant JSDoc {Type} in TypeScript; types belong in the signature."];
  }
  return null;
}

function inspectComments(filePath, source, comments, findings) {
  const isTs = /\.[cm]?tsx?$/i.test(filePath);
  let suppressions = 0;
  for (const g of groupComments(comments, source)) {
    const rows = g.raw.split(/\r?\n/).map((r) => r.replace(/^\s*(?:\/\/|\/\*+|\*)?\s*|\s*\*\/$/g, "").trim()).filter(Boolean);
    if (rows.length === 0) continue;

    // Only honor exact rule-scoped `discipline-allow: <rule> <8+ char reason>`; never bypass comment-suppression.
    const allowedRules = new Set(rows.map((r) => ALLOW_RE.exec(r)?.[1]).filter(Boolean));
    const pushIfNotAllowed = (rule, message) => {
      if (rule === "comment-suppression" || !allowedRules.has(rule)) findings.push({ rule, line: g.line, message });
    };

    const nocheck = rows.some(s => /^\/*\s*@ts-nocheck\b/i.test(s));
    suppressions += rows.filter(s => s.startsWith("discipline-allow:") || ALLOW_RE.test(s)).length;
    const supRows = rows.filter((s) => SUPPRESSION_RE.test(s));
    if (nocheck) {
      suppressions += Math.max(1, supRows.length);
      pushIfNotAllowed("comment-suppression", "Remove @ts-nocheck and fix the type errors.");
      continue;
    }
    if (supRows.length > 0) {
      suppressions += supRows.length;
      const bad = supRows.find((s) => BARE_DISABLE_RE.test(s) || !JUSTIFIED_SUPPRESSION_RE.test(s));
      if (bad) pushIfNotAllowed("comment-suppression", `Scope suppression to one rule with a reason after "--" or ":" (line ${g.line}).`);
      continue;
    }
    if (LICENSE_RE.test(g.raw)) continue;
    const contentRows = rows.filter((r) => !ALLOW_RE.test(r));
    if (contentRows.length === 0) continue;
    if (contentRows.length > LIMITS.commentLines) {
      pushIfNotAllowed("comment-length", `Cut comment to <=${LIMITS.commentLines} lines (found ${contentRows.length}): keep only constraints or contracts.`);
      continue;
    }
    const jsdoc = g.raw.startsWith("/**");
    const rowHit = contentRows.map((s, i) => classifyCommentRow(s, isTs, jsdoc, contentRows[i + 1])).find(Boolean);
    if (rowHit) { pushIfNotAllowed(rowHit[0], rowHit[1]); continue; }
    if (g.single && contentRows.every((s) => COMMENTED_CODE_RE.test(s))) {
      pushIfNotAllowed("comment-dead-code", "Delete commented-out code; Git history keeps old versions.");
      continue;
    }
    if (!contentRows.some((s) => s.startsWith("@") || LINK_OR_ISSUE_RE.test(s))) {
      const decl = source.slice(g.end).match(DECL_RE);
      if (decl) {
        const idWords = new Set(normalizeWords(decl[1], false));
        const words = normalizeWords(contentRows.join(" "), true);
        if (words.length >= 1 && words.length <= 6 && words.every((w) => idWords.has(w))) {
          pushIfNotAllowed("comment-restatement", `Remove comment restating '${decl[1]}'; explain why or delete it.`);
        }
      }
    }
  }
  return suppressions;
}

function parseParamNames(tokens, openParen, closeParen) {
  const names = [];
  let depth = 0;
  let i = openParen + 1;
  while (i < closeParen) {
    const t = tokens[i];
    if (t.type === "punct" && t.value === ",") { i++; continue; }
    const rest = t.type === "punct" && t.value === "...";
    const idTok = rest ? tokens[i + 1] : t;
    if (!idTok || idTok.type !== "ident") return null;
    const after = tokens[rest ? i + 2 : i + 1];
    if (after?.value === "=") return null;
    names.push((rest ? "..." : "") + idTok.value);
    i += rest ? 2 : 1;
    while (i < closeParen && !(depth === 0 && tokens[i].value === ",")) {
      if (tokens[i].type === "punct" && "([{<".includes(tokens[i].value)) depth++;
      else if (tokens[i].type === "punct" && ")]}>".includes(tokens[i].value)) depth = Math.max(0, depth - 1);
      i++;
    }
  }
  return names;
}

function isSimpleForwardCall(bodyTokens, params) {
  if (!params) return false;
  let start = bodyTokens[0]?.value === "{" ? 1 : 0;
  let end = bodyTokens[0]?.value === "{" ? bodyTokens.length - 1 : bodyTokens.length;
  if (bodyTokens[start]?.value === "return") start++;
  if (bodyTokens[end - 1]?.value === ";") end--;
  const slice = bodyTokens.slice(start, end);
  if (slice.length < 3 || slice[0].type !== "ident" || slice[1].value !== "(" || slice.at(-1).value !== ")") return false;
  const args = slice.slice(2, -1).map(t => t.value).join("").replace(/,$/, "");
  return args === params.join(",");
}

function countBranches(tokens, startIdx, endIdx) {
  let branches = 0;
  for (let i = startIdx; i <= endIdx; i++) {
    const t = tokens[i];
    if ((t.type === "ident" && BRANCH_KW.has(t.value)) || (t.type === "punct" && BRANCH_OP.has(t.value))) branches++;
  }
  return branches;
}

function inspectSingleReexportShim(filePath, tokens, findings) {
  const stem = basename(filePath).replace(CODE_EXT_RE, "");
  if (ENTRY_BASENAMES.has(stem) || isTestPath(filePath) || tokens[0]?.value !== "export") return;
  let exports = 0, semis = 0, hasFrom = false;
  for (let i = 0; i < tokens.length; i++) {
    const v = tokens[i].value;
    if (tokens[i].type === "ident") {
      if (v === "export") exports++;
      else if (v === "from" && tokens[i + 1]?.type === "string") hasFrom = true;
      else if (v === "function" || v === "class" || v === "const" || v === "let" || v === "var" || v === "import") return;
    } else if (v === ";") semis++;
  }
  if (exports === 1 && hasFrom && semis <= 1) {
    findings.push({ rule: "single-reexport-shim", line: 1, message: "Remove single-re-export shim file; import directly from the owning module." });
  }
}

function parseFunctionDecl(tokens, i, record) {
  const t = tokens[i];
  const exported = tokens[i - 1]?.value === "export" || tokens[i - 1]?.value === "default" || (tokens[i - 1]?.value === "async" && tokens[i - 2]?.value === "export");
  let cur = i + 1 + (tokens[i + 1]?.value === "*" ? 1 : 0);
  const fnName = tokens[cur]?.type === "ident" ? tokens[cur++].value : "<anonymous>";
  if (tokens[cur]?.value === "<") { const g = findMatching(tokens, cur, "<", ">"); if (g > 0) cur = g + 1; }
  const closeP = tokens[cur]?.value === "(" ? findMatching(tokens, cur, "(", ")") : -1;
  if (closeP < 0) return;
  const b = tokens[closeP + 1]?.value === ":" ? afterType(tokens, closeP + 1, "{") : closeP + 1;
  const endB = tokens[b]?.value === "{" ? findMatching(tokens, b, "{", "}") : -1;
  if (endB > 0) record(fnName, b, endB, t.line, tokens[endB].line, exported, tokens[i - 1]?.value === "async", parseParamNames(tokens, cur, closeP));
  return b;
}

function parseArrowDecl(tokens, i, record, inClass, arrows, inline = false) {
  const prev = tokens[i - 1]?.value;
  const declared = ["const", "var", "let"].includes(prev);
  const start = !inline && (declared || prev === "export") ? i - 1 : i;
  const exposed = inline || !declared || tokens[start - 1]?.value === "export";
  let cur = inline ? i : i + 1;
  if (!inline && tokens[cur]?.value === ":") {
    if (declared || inClass) cur = afterType(tokens, cur, "=");
    else if (!["{", ","].includes(prev)) return;
  }
  if (!inline && prev !== "export") {
    if (!["=", ":"].includes(tokens[cur]?.value)) return;
    cur++;
  }
  const isAsync = tokens[cur]?.value === "async" && tokens[cur + 1]?.value !== "=>";
  if (isAsync) cur++;
  if (tokens[cur]?.value === "<") {
    cur = findMatching(tokens, cur, "<", ">") + 1;
    if (!cur) return;
  }
  let params, arrow;
  if (tokens[cur]?.value === "(") {
    const close = findMatching(tokens, cur, "(", ")");
    if (close < 0) return;
    arrow = tokens[close + 1]?.value === ":" ? afterType(tokens, close + 1, "=>") : close + 1;
    if (tokens[arrow]?.value !== "=>") return;
    params = parseParamNames(tokens, cur, close);
  } else if (tokens[cur]?.type === "ident" && tokens[cur + 1]?.value === "=>") {
    params = [tokens[cur].value];
    arrow = cur + 1;
  } else return;
  if (arrows.has(arrow)) return;
  arrows.add(arrow);
  const body = arrow + 1;
  const end = tokens[body]?.value === "{" ? findMatching(tokens, body, "{", "}") : expressionEnd(tokens, body);
  if (end < body) return;
  record(inline ? "<callback>" : tokens[i].value, body, end, tokens[start].line, tokens[end].line, exposed, isAsync, params);
}

const MODIFIERS = new Set(["private", "public", "protected", "static", "async", "get", "set", "override", "*"]);

function parseMethod(tokens, i, record, inClass) {
  let first = i;
  while (MODIFIERS.has(tokens[first - 1]?.value)) first--;
  const before = tokens[first - 1];
  if (!["{", "}", ",", ";"].includes(before?.value) && !(inClass && before?.line < tokens[first].line)) return;
  let open = tokens[i].value === "[" ? findMatching(tokens, i, "[", "]") + 1 : i + 1;
  if (!open) return;
  const name = tokens.slice(i, open).map(t => t.value).join("");
  if (tokens[open]?.value === "<") open = findMatching(tokens, open, "<", ">") + 1;
  if (tokens[open]?.value !== "(") return;
  const close = findMatching(tokens, open, "(", ")");
  if (close < 0) return;
  const body = tokens[close + 1]?.value === ":" ? afterType(tokens, close + 1, "{") : close + 1;
  if (tokens[body]?.value !== "{") return;
  const end = findMatching(tokens, body, "{", "}");
  if (end > body) record(name, body, end, tokens[first].line, tokens[end].line, true);
  return body;
}

function testEnvComparison(tokens, i) {
  const bracket = tokens[i - 1]?.value === "[" && tokens[i + 1]?.value === "]";
  if (bracket ? !/^(['"`])NODE_ENV\1$/.test(tokens[i].value) : tokens[i].value !== "NODE_ENV") return false;
  const right = i + (bracket ? 2 : 1);
  let left = i - (bracket ? 3 : 1);
  while (tokens[left]?.value === "." && tokens[left - 1]?.type === "ident") left -= 2;
  const comparesTest = (op, value) => ["===", "!==", "==", "!="].includes(tokens[op]?.value) && /^(['"`])test\1$/.test(tokens[value]?.value);
  return comparesTest(right, right + 1) || comparesTest(left, left - 1);
}

function inspectProduction(tokens, i, source, allowAt, findings) {
  const { value, line } = tokens[i];
  if (testEnvComparison(tokens, i) && !allowAt(line, "prod-test-env")) {
    findings.push({ rule: "prod-test-env", line, message: "Inject test behavior instead of branching on NODE_ENV." });
  }
  if (value !== "catch" || allowAt(line, "empty-catch")) return;
  let b = i + 1;
  if ([".", "?."].includes(tokens[i - 1]?.value)) {
    if (tokens[b++]?.value !== "(") return;
    if (tokens[b]?.value === "async") b++;
    const fn = tokens[b]?.value === "function";
    if (fn) {
      b++;
      if (tokens[b]?.type === "ident") b++;
    }
    b = tokens[b]?.value === "(" ? findMatching(tokens, b, "(", ")") + 1 : b + 1;
    if (!fn && tokens[b++]?.value !== "=>") return;
  } else if (tokens[b]?.value === "(") b = findMatching(tokens, b, "(", ")") + 1;
  if (tokens[b]?.value !== "{") return;
  let end = b + 1;
  while (tokens[end]?.value === ";") end++;
  if (tokens[end]?.value === "}" && !/[^\s;/*]/.test(source.slice(tokens[b].end, tokens[end].start))) {
    findings.push({ rule: "empty-catch", line, message: "Handle the error or document why it can be ignored." });
  }
}

function enclosingOpen(tokens, end) {
  let depth = 0;
  for (let j = end - 1; j >= 0; j--) {
    const v = tokens[j].value;
    if ([">", "]", "}", ")"].includes(v)) depth++;
    if (["<", "[", "{", "("].includes(v) && depth-- === 0) return j;
    if (!depth && v === ";") break;
  }
  return -1;
}

function isExplicitAny(tokens, i) {
  const at = j => tokens[j]?.value;
  const next = at(i + 1);
  if ([".", "?."].includes(at(i - 1)) || [":", "(", "."].includes(next)) return false;
  if (next === "?" && [":", "("].includes(at(i + 2))) return false;
  if (next === ">" || (next === "[" && at(i + 2) === "]")) return true;
  while (i > 0) {
    const prev = at(--i);
    if (["as", ":", "<", "|", "&"].includes(prev)) return true;
    if (["[", "(", "readonly"].includes(prev)) continue;
    if (prev === "," || (prev === "=>" && at(i - 1) === ")")) {
      i = enclosingOpen(tokens, prev === "," ? i : i - 1);
      if (prev === "," && at(i) !== "[") return at(i) === "<";
    } else if (prev === "=") {
      if (at(i - 1) === ">") i = enclosingOpen(tokens, i - 1);
      return at(i - 2) === "type" || at(i - 2) === "<" || (at(i - 2) === "," && at(enclosingOpen(tokens, i - 2)) === "<");
    } else return false;
  }
  return false;
}

function collectProductionFunctions(filePath, tokens, prefix, allowAt, findings, source) {
  const functions = new Map();
  const isTypeScript = /\.tsx?$/i.test(filePath);
  const isEntry = ENTRY_BASENAMES.has(basename(filePath).replace(CODE_EXT_RE, ""));
  const record = (name, sIdx, eIdx, sLine, eLine, exported, isAsync, params) => {
    let symbol = name || "<anonymous>";
    for (let k = 2; functions.has(symbol); k++) symbol = `${name || "<anonymous>"}#${k}`;
    const codeLines = Math.max(1, (prefix[eLine] ?? prefix.at(-1)) - (prefix[sLine - 1] ?? 0));
    functions.set(symbol, { lines: codeLines, branches: countBranches(tokens, sIdx, eIdx), line: sLine });
    if (!isEntry && !exported && !isAsync && codeLines === 1 && isSimpleForwardCall(tokens.slice(sIdx, eIdx + 1), params) && !allowAt(sLine, "passthrough-wrapper")) {
      findings.push({ rule: "passthrough-wrapper", line: sLine, message: `Inline 1-line pass-through wrapper '${symbol}' into its callers.` });
    }
  };
  const scopes = [], arrows = new Set();
  let classHead = false, typeEnd = -1;
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const next = tokens[i + 1]?.value;
    if (t.value === "class" && tokens[i - 1]?.value !== "." && next !== ":") classHead = true;
    if (t.value === "{") { scopes.push(classHead); classHead = false; }
    if (t.value === "}") scopes.pop();
    if (i >= typeEnd && ["(", ",", "[", "return", "=>"].includes(tokens[i - 1]?.value) &&
        (["(", "async", "<"].includes(t.value) || next === "=>")) {
      parseArrowDecl(tokens, i, record, scopes.at(-1), arrows, true);
    }
    if (t.type !== "ident" && t.type !== "string" && t.value !== "[") continue;
    if (isTypeScript && t.value === "any" && isExplicitAny(tokens, i) && !allowAt(t.line, "no-explicit-any")) {
      findings.push({ rule: "no-explicit-any", line: t.line, message: "Use a specific type or narrow unknown before use." });
    }
    inspectProduction(tokens, i, source, allowAt, findings);
    if (i < typeEnd) continue;
    if (t.value === "function") typeEnd = parseFunctionDecl(tokens, i, record) ?? -1;
    else if (["=", ":"].includes(next) || (t.value === "default" && tokens[i - 1]?.value === "export")) {
      parseArrowDecl(tokens, i, record, scopes.at(-1), arrows);
    } else if (t.value === "[" || (!CONTROL_KW.has(t.value) && ["(", "<"].includes(next))) {
      typeEnd = parseMethod(tokens, i, record, scopes.at(-1)) ?? -1;
    }
  }
  return functions;
}

export function inspectSource(filePath, source) {
  const { tokens, comments } = lex(source);
  const findings = [];
  const suppressions = inspectComments(filePath, source, comments, findings);
  const prefix = buildCodeLinePrefix(source, comments);
  // Anti-gaming: honor `discipline-allow:` ONLY inside real lexed comment spans (never string literals) with >=8-char reason.
  const commentAllowByLine = new Map();
  for (const c of comments) {
    const m = ALLOW_RE.exec(c.raw);
    if (!m) continue;
    const endLine = c.line + (c.raw.match(/\n/g)?.length ?? 0);
    for (let ln = c.line; ln <= endLine; ln++) {
      if (!commentAllowByLine.has(ln)) commentAllowByLine.set(ln, new Set());
      commentAllowByLine.get(ln).add(m[1]);
    }
  }
  const allowAt = (line, rule) => Boolean(commentAllowByLine.get(line)?.has(rule) || commentAllowByLine.get(line - 1)?.has(rule));
  inspectSingleReexportShim(filePath, tokens, findings);
  const isTest = isTestPath(filePath);
  const functions = isTest ? new Map() : collectProductionFunctions(filePath, tokens, prefix, allowAt, findings, source);
  const declarations = isTest ? inspectTests(tokens, allowAt, findings) : 0;
  return { filePath, lines: prefix.at(-1), declarations, suppressions, findings, functions };
}

export function diffRegressions(before, after) {
  const errors = [];
  if (after.suppressions > before.suppressions) errors.push(`suppressions increased from ${before.suppressions} to ${after.suppressions}.`);
  const seen = new Map();
  for (const f of before.findings) {
    const key = `${f.rule}: ${f.message}`;
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  for (const f of after.findings) {
    const key = `${f.rule}: ${f.message}`;
    if (seen.get(key)) seen.set(key, seen.get(key) - 1);
    else errors.push(`line ${f.line} [${f.rule}] ${f.message}`);
  }
  const fileLimit = Math.max(before.lines, fileLineCap(after.filePath));
  if (after.lines > fileLimit) errors.push(`code lines ${before.lines} -> ${after.lines} exceeds shrink-only limit ${fileLimit}; split this file.`);
  for (const [symbol, m] of after.functions) {
    const prev = before.functions.get(symbol);
    const lineLimit = prev && prev.lines > LIMITS.fnLines ? prev.lines : LIMITS.fnLines;
    const branchLimit = prev && prev.branches > LIMITS.fnBranches ? prev.branches : LIMITS.fnBranches;
    if (m.lines > lineLimit) errors.push(`function '${symbol}' (line ${m.line}): ${m.lines} lines exceeds shrink-only limit ${lineLimit}.`);
    if (m.branches > branchLimit) errors.push(`function '${symbol}' (line ${m.line}): ${m.branches} branches exceeds shrink-only limit ${branchLimit}.`);
  }
  return errors;
}

function walkCodeFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist" || entry.name === ".git" || entry.name === "fixtures") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkCodeFiles(full, out);
    else if (entry.isFile() && CODE_EXT_RE.test(entry.name)) out.push(full);
  }
  return out;
}

export function measureRepoSizes(pluginRoot = DEFAULT_PLUGIN_ROOT) {
  const files = {}, functions = {};
  for (const dir of ["components", "scripts", "bin", "gui/src", "gui/test", "test", "skills"]) {
    for (const abs of walkCodeFiles(join(pluginRoot, dir))) {
      const rel = relative(pluginRoot, abs).split(sep).join("/");
      const res = inspectSource(rel, readFileSync(abs, "utf8"));
      if (res.lines > fileLineCap(rel)) files[rel] = res.lines;
      for (const [sym, m] of res.functions) {
        if (m.lines > LIMITS.fnLines || m.branches > LIMITS.fnBranches) functions[`${rel}::${sym}`] = { lines: m.lines, branches: m.branches };
      }
    }
  }
  return { files, functions };
}

function repoExports(root) {
  const paths = ["components", "scripts", "skills", "gui/src", "bin"].flatMap(dir => walkCodeFiles(join(root, dir)))
    .map(p => relative(root, p).split(sep).join("/"));
  if (existsSync(join(root, "gui/vite.config.ts"))) paths.push("gui/vite.config.ts");
  const read = p => readFileSync(join(root, p), "utf8");
  const payload = scanExports(paths, read);
  if (basename(root) !== "codexclaw" || basename(dirname(root)) !== "plugins") return payload;
  const dirs = ["../../.github/scripts", "../../bin"];
  if (!dirs.some(dir => existsSync(join(root, dir))) && !existsSync(join(root, "../../package.json"))) return payload;
  for (const dir of dirs) {
    if (!existsSync(join(root, dir))) continue;
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
      if (entry.isFile() && entry.name.endsWith(".mjs")) paths.push(dir + "/" + entry.name);
    }
  }
  const graph = scanExports(paths, read);
  const unused = new Set(graph.unusedExports);
  graph.checkoutOnlyImports = payload.unusedExports.filter(k => !unused.has(k));
  return graph;
}

function checkImports(graph, baseline, violations, lowerable) {
  for (const path of graph.cycles) violations.push(`import-cycle: ${path}`);
  for (const path of graph.boundaries ?? []) violations.push(`arch-boundary: ${path}`);
  const frozen = new Map((baseline.typeCycles ?? []).map(({ edge, paths }) => [edge, new Set(paths)]));
  for (const { edge, paths } of graph.typeCycles ?? []) {
    for (const path of paths) if (!frozen.get(edge)?.delete(path)) violations.push(`import-cycle: ${path} (type)`);
  }
  for (const paths of frozen.values()) for (const path of paths) lowerable.push(`import-cycle: ${path} (delete entry)`);
}

function checkExports(graph, baseline, violations, lowerable) {
  const frozen = new Set(baseline.unusedExports ?? []);
  const external = new Set(baseline.checkoutOnlyImports ?? []);
  if (graph.checkoutOnlyImports) {
    for (const key of graph.checkoutOnlyImports) {
      if (!external.delete(key) && baseline.checkoutOnlyImports) lowerable.push(`checkout-only: ${key} (record importer)`);
    }
    for (const key of external) lowerable.push(`checkout-only: ${key} (delete entry)`);
  } else {
    for (const key of external) frozen.add(key);
  }
  for (const key of graph.unusedExports) if (!frozen.delete(key)) violations.push(`unused-exports: ${key} has no production importer`);
  for (const key of frozen) lowerable.push(`unused-exports: ${key} (delete entry)`);
}

export function checkSizeRatchet({ exportsOnly = false, pluginRoot = DEFAULT_PLUGIN_ROOT, baselinePath = DEFAULT_BASELINE_PATH, strictExact = true } = {}) {
  if (!existsSync(baselinePath)) return { ok: false, violations: [`missing size ratchet baseline: ${baselinePath}`], lowerable: [] };
  const baseline = JSON.parse(readFileSync(baselinePath, "utf8"));
  const baseFiles = exportsOnly ? {} : baseline.files ?? {};
  const baseFns = exportsOnly ? {} : baseline.functions ?? {};
  const measured = exportsOnly ? { files: {}, functions: {} } : measureRepoSizes(pluginRoot);
  const graph = repoExports(pluginRoot);
  measured.unusedExports = graph.unusedExports;
  measured.typeCycles = graph.typeCycles ?? [];
  const violations = [];
  const lowerable = [];
  checkExports(graph, baseline, violations, lowerable);
  measured.checkoutOnlyImports = graph.checkoutOnlyImports ?? (baseline.checkoutOnlyImports ?? []).filter(k => graph.unusedExports.includes(k));
  checkImports(graph, baseline, violations, lowerable);
  for (const [rel, actual] of Object.entries(measured.files)) {
    const max = baseFiles[rel];
    if (max === undefined) violations.push(`size-ratchet ${rel}: ${actual} code lines exceeds limit ${fileLineCap(rel)}`);
    else if (actual > max) violations.push(`size-ratchet ${rel}: grew ${max} -> ${actual} code lines (shrink-only)`);
    else if (actual < max) lowerable.push(`${rel}: ${max} -> ${actual}`);
  }
  for (const rel of Object.keys(baseFiles)) if (measured.files[rel] === undefined) lowerable.push(`${rel}: under cap (delete entry)`);
  for (const [key, m] of Object.entries(measured.functions)) {
    const prev = baseFns[key];
    if (!prev) violations.push(`size-ratchet ${key}: ${m.lines}L/${m.branches}B exceeds ${LIMITS.fnLines}L/${LIMITS.fnBranches}B`);
    else {
      if (m.lines > prev.lines) violations.push(`size-ratchet ${key}: lines grew ${prev.lines} -> ${m.lines} (shrink-only)`);
      if (m.branches > prev.branches) violations.push(`size-ratchet ${key}: branches grew ${prev.branches} -> ${m.branches} (shrink-only)`);
      if (m.lines < prev.lines || m.branches < prev.branches) lowerable.push(`${key}: shrunk`);
    }
  }
  for (const key of Object.keys(baseFns)) if (measured.functions[key] === undefined) lowerable.push(`${key}: under cap (delete entry)`);
  if (strictExact && lowerable.length > 0) {
    violations.push(`size-ratchet headroom refill guard: ${lowerable.length} baseline entry(s) shrunk (${lowerable.slice(0, 3).join(", ")}); run \`node plugins/codexclaw/bin/cxc.mjs lint --lower\` to lock lower ceilings now.`);
  }
  return { ok: violations.length === 0, violations, lowerable, measured, modules: graph.modules, cycles: graph.cycles };
}

export function lowerSizeRatchet({ pluginRoot = DEFAULT_PLUGIN_ROOT, baselinePath = DEFAULT_BASELINE_PATH } = {}) {
  const res = checkSizeRatchet({ pluginRoot, baselinePath, strictExact: false });
  if (!res.ok) return { ok: false, violations: res.violations };
  writeBaseline(baselinePath, res.measured);
  return { ok: true, lowered: res.lowerable.length };
}

function writeBaseline(path, { files, functions, unusedExports, typeCycles = [], checkoutOnlyImports = [] }) {
  const sorted = entries => Object.fromEntries(Object.entries(entries).sort());
  const unused = unusedExports.filter(k => !checkoutOnlyImports.includes(k));
  const data = { files: sorted(files), functions: sorted(functions), typeCycles, unusedExports: unused };
  if (checkoutOnlyImports.length) data.checkoutOnlyImports = checkoutOnlyImports;
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
}

const HELP = `Usage: cxc lint [options]

Zero-dependency mechanical discipline linter & shrink-only size ratchet.

Options:
  --files <path...>   Inspect JS/TS/MJS file(s) for comments, wrappers, shims, test slop & caps
  --check             Verify size and production export ratchets (default)
  --exports           Check unused exports, cycles and import boundaries
  --lower             Lower shrink-only ceilings where current counts dropped
  --init              Write initial size-ratchet-baseline.json
  --json              Emit JSON output
  --help, -h          Print this usage and change nothing`;

export function sizeFindings(res) {
  const issues = [];
  const cap = fileLineCap(res.filePath);
  if (res.lines > cap) issues.push({ rule: "file-size", line: 1, message: `${res.lines} code lines exceeds limit ${cap}.` });
  for (const [sym, m] of res.functions) {
    if (m.lines > LIMITS.fnLines) issues.push({ rule: "fn-size", line: m.line, message: `'${sym}' has ${m.lines} lines (limit ${LIMITS.fnLines}).` });
    if (m.branches > LIMITS.fnBranches) issues.push({ rule: "fn-branches", line: m.line, message: `'${sym}' has ${m.branches} branches (limit ${LIMITS.fnBranches}).` });
  }
  return issues;
}

function runFilesMode(files, json) {
  if (files.length === 0) { console.error(`cxc lint: --files requires a path\n${HELP}`); return 1; }
  const report = [];
  let failed = false;
  for (const f of files) {
    const abs = resolve(f);
    if (!existsSync(abs) || !statSync(abs).isFile()) { console.error(`cxc lint: file not found: ${f}`); return 1; }
    const res = inspectSource(f, readFileSync(abs, "utf8"));
    const issues = [...res.findings, ...sizeFindings(res)];
    if (issues.length > 0) failed = true;
    report.push({ file: f, lines: res.lines, declarations: res.declarations, suppressions: res.suppressions, issues });
  }
  if (json) console.log(JSON.stringify({ ok: !failed, files: report }, null, 2));
  else {
    for (const r of report) for (const iss of r.issues) console.error(`${r.file}:${iss.line} [${iss.rule}] ${iss.message}`);
    console.log(`[cxc lint] ${failed ? "FAIL" : "OK"} — inspected ${report.length} file(s).`);
  }
  return failed ? 1 : 0;
}

export function runLintCli(argv = process.argv.slice(2), { pluginRoot = DEFAULT_PLUGIN_ROOT, baselinePath = DEFAULT_BASELINE_PATH } = {}) {
  if (argv.includes("--help") || argv.includes("-h") || argv[0] === "help") { console.log(HELP); return 0; }
  const json = argv.includes("--json");
  const files = [];
  let mode = "check";
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") continue;
    if (["--check", "--lower", "--init", "--exports"].includes(a)) mode = a.slice(2);
    else if (a === "--files") { mode = "files"; while (i + 1 < argv.length && !argv[i + 1].startsWith("--")) files.push(argv[++i]); }
    else if (a.startsWith("-")) { console.error(`cxc lint: unknown flag '${a}'\n${HELP}`); return 1; }
    else { mode = "files"; files.push(a); }
  }
  if (mode === "files") return runFilesMode(files, json);
  if (mode === "init") {
    if (existsSync(baselinePath)) { console.error("Baseline already exists. Use --lower to tighten it."); return 1; }
    const m = measureRepoSizes(pluginRoot);
    const graph = repoExports(pluginRoot);
    const violations = [];
    checkImports(graph, {}, violations, []);
    if (violations.length) { console.error(violations.join("\n")); return 1; }
    writeBaseline(baselinePath, { ...m, ...graph });
    console.log(`[cxc lint] wrote baseline (${Object.keys(m.files).length} files, ${Object.keys(m.functions).length} functions, ${graph.unusedExports.length} unused exports).`);
    return 0;
  }
  if (mode === "lower") {
    const r = lowerSizeRatchet({ pluginRoot, baselinePath });
    if (!r.ok) { for (const v of r.violations) console.error("  - " + v); return 1; }
    console.log(`[cxc lint] lowered ${r.lowered} baseline entry(s).`);
    return 0;
  }
  const r = checkSizeRatchet({ pluginRoot, baselinePath, exportsOnly: mode === "exports" });
  if (json) console.log(JSON.stringify({ ok: r.ok, violations: r.violations, lowerable: r.lowerable, modules: r.modules, unusedExports: r.measured?.unusedExports, cycles: r.cycles, typeCycles: r.measured?.typeCycles }, null, 2));
  else {
    for (const v of r.violations) console.error("  - " + v);
    if (r.measured) console.log(`[cxc lint] ${r.modules} production modules, ${r.measured.unusedExports.length} unused exports, ${r.cycles.length} runtime or folder cycles, ${r.measured.typeCycles.length} local type edges in cycles.`);
    console.log(`[cxc lint] ${r.ok ? "OK" : "FAIL — " + r.violations.length + " violation(s)"}`);
  }
  return r.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exit(runLintCli());
}
