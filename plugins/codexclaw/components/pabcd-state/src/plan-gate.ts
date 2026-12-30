/**
 * plan-gate.ts — fail-closed on-disk plan-artifact & RESEARCH-GATE-01 gate for P>A.
 * Verifies planUnit has numbered plan docs (DIFFLEVEL-ROADMAP-01 / LEXICO-SPLIT-01) and a valid research entry.
 */

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";

import { isTrivialSkipReason, PLACEHOLDER_DID, type Attestation } from "./attest.ts";
import type { WorkClass } from "./state.ts";
import { devlogLabel } from "./state-root.ts";

export type ResearchProof =
  | { size: "skip"; reason: string }
  | { size: "standard" | "deep"; record: string; sha256: string };

/**
 * REVIEW-BINDING-01 (060): success carries the normalized unit path, so P>A can
 * persist exactly what it validated. A plain AttestResult would leave the caller
 * re-deriving it from the attestation, which is the value the gate exists to pin.
 */
export type PlanArtifactResult =
  | { ok: true; unit: string; research: ResearchProof; workClass?: WorkClass }
  | { ok: false; reason: string };

/** Numbered plan doc: 000_plan.md, 010_phase1_x.md, ... (3-digit repo convention). */
const NUMBERED_DOC_RE = /^\d{3}_.+\.md$/;
const PLAN_CLASS_RE = /^\s*(?:[-*]\s+)?(?:Request\s*\/\s*)?(?:Work[\s-]*)?Class\s*:\s*(C[0-5])\b/i;

const RESEARCH_EXAMPLE =
  '"research":{"size":"skip","reason":"<why no research can change this plan>"} or ' +
  '"research":{"size":"standard|deep","record":"000_plan.md"} (default inline, or "001_research.md")';
const TABLE_RULE = /^\s*\|(?=.*-)[\s|:-]+$/;
const OPENED_SOURCE = /(?:https?:\/\/\S+|[\w./-]+:\d+).*\bopened \d{4}-\d{2}-\d{2}\b/i;
const NOT_A_SOURCE = /\b(?:not|never)(?: yet)? opened\b|https?:\/\/(?:[\w-]+\.)*example\.(?:com|org|net)\b/i;
/** Template text such as <first option>. A type like Map<string, number>, a link, <br> and code spans are content. */
const PLACEHOLDER_TEXT = /(?<![\p{L}\p{N}_])<(?!https?:|br\b)\p{L}[^<>]*>/iu;
const hasPlaceholder = (line: string) => PLACEHOLDER_TEXT.test(line.replace(/`[^`]*`/g, ""));
const MIN_LANES = { standard: 2, deep: 3 };

/** Lines of one "## title" section, up to the next heading of level 1 or 2. */
function sectionLines(text: string, title: string): string[] {
  const lines = text.replace(/\r\n/g, "\n").replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "").split("\n");
  const start = lines.findIndex((line) => line.trim().toLowerCase() === "## " + title.toLowerCase());
  if (start < 0) return [];
  const length = lines.slice(start + 1).findIndex((line) => /^#{1,2}\s/.test(line));
  return lines.slice(start + 1, length < 0 ? undefined : start + 1 + length);
}

/** Table body rows and list items. Headers, table rules and unfilled template lines do not count. */
function sectionEntries(lines: string[]): string[] {
  return lines.filter((line, i) => !hasPlaceholder(line) && !/^\s*(?:[-*]|\d+\.)\s+None:?\s*$/i.test(line) && (
    /^\s*(?:[-*]|\d+\.)\s+\S/.test(line)
    || (/^\s*\|.*[\p{L}\p{N}]/u.test(line) && !TABLE_RULE.test(line) && !TABLE_RULE.test(lines[i + 1] ?? ""))));
}

/** Distinct handles of rows "| question | explorer <handle> or aside <session id> | answer |". */
function laneHandles(lines: string[]): Set<string> {
  const handles = new Set<string>();
  for (const line of sectionEntries(lines)) {
    const [, question = "", handle = "", answer = ""] = line.split(/(?<!\\)\|/).map((cell) => cell.replaceAll("`", "").trim());
    const id = /^(?:explorer|aside)\s+(\S.*)$/i.exec(handle)?.[1];
    if (question && id && !PLACEHOLDER_DID.test(id) && answer && !PLACEHOLDER_DID.test(answer)) handles.add(handle.toLowerCase());
  }
  return handles;
}

function recordProblems(text: string, size: "standard" | "deep"): string[] {
  const problems: string[] = [];
  const lanes = sectionLines(text, "Lanes");
  const noTool = lanes.some((line) => {
    const why = /^\s*No lane tool:\s*(\S.*)$/i.exec(line)?.[1].trim();
    return why !== undefined && !PLACEHOLDER_DID.test(why) && !hasPlaceholder(why);
  });
  if (!noTool && laneHandles(lanes).size < MIN_LANES[size]) {
    problems.push('"## Lanes" needs at least ' + MIN_LANES[size] + ' table rows "| question | explorer <agent handle> or aside <session id> | one-line answer |" with different handles, or a line "No lane tool:" with the reason neither can run');
  }
  const hasEntryOrNone = (title: string) => {
    const lines = sectionLines(text, title);
    return sectionEntries(lines).length > 0 || lines.some((line) => /^\s*None:\s*\S/i.test(line) && !hasPlaceholder(line));
  };
  if (!sectionLines(text, "Sources").some((line) => OPENED_SOURCE.test(line) && !NOT_A_SOURCE.test(line) && !hasPlaceholder(line))) {
    problems.push('"## Sources" needs a line with a real URL or path:line and "opened YYYY-MM-DD". Example URLs and sources that were not opened do not count');
  }
  if (sectionEntries(sectionLines(text, "Alternatives")).length < 2) {
    problems.push('"## Alternatives" needs at least two list items or table rows. Headings and paragraphs do not count. Keeping the current behaviour counts as one');
  }
  if (!hasEntryOrNone("Decisions changed")) {
    problems.push('"## Decisions changed" needs a list item or table row, or a line starting "None:" with the reason');
  }
  if (size === "deep" && !hasEntryOrNone("Counter-evidence")) {
    problems.push('"## Counter-evidence" needs a list item or table row, or a line starting "None:" that says what was searched');
  }
  return problems;
}

/** RESEARCH-GATE-01: proves that a record exists and has its parts, never that a source was read. */
function checkResearch(att: Attestation, unit: string): { ok: true; research: ResearchProof } | { ok: false; reason: string } {
  const entry = att.research;
  const refuse = (reason: string) => ({ ok: false as const, reason: reason + " (RESEARCH-GATE-01, cxc-pabcd research-gate.md)." });
  if (!entry) return refuse('P -> A requires "research": ' + RESEARCH_EXAMPLE);
  if (entry.size === "skip") {
    if (isTrivialSkipReason(entry.reason)) {
      return refuse('research.size "skip" requires "reason": name the repository pattern, the reproduction or the user limit that makes research unnecessary (at least 15 chars, not a trivial excuse)');
    }
    return { ok: true, research: { size: "skip", reason: entry.reason!.trim() } };
  }
  if (entry.size !== "standard" && entry.size !== "deep") {
    return refuse('research.size must be "skip", "standard" or "deep", got "' + entry.size + '"');
  }
  const record = entry.record ?? "";
  if (basename(record) !== record || !NUMBERED_DOC_RE.test(record)) {
    return refuse('research.size "' + entry.size + '" requires "record": the file name of a numbered document directly inside planUnit, for example 000_plan.md (default inline) or 001_research.md');
  }
  let content: Buffer;
  try {
    const file = realpathSync(join(unit, record));
    if (dirname(file) !== realpathSync(unit)) return refuse("research.record " + record + " links to a file outside " + att.planUnit);
    content = readFileSync(file);
  } catch {
    return refuse("research.record " + record + " cannot be read in " + att.planUnit);
  }
  const problems = recordProblems(content.toString("utf8"), entry.size);
  if (problems.length > 0) return refuse("research.record " + record + " is incomplete: " + problems.join("; "));
  return { ok: true, research: { size: entry.size, record, sha256: createHash("sha256").update(content).digest("hex") } };
}

export function validatePlanArtifacts(att: Attestation | null, cwd: string): PlanArtifactResult {
  if (!att?.planUnit) {
    return {
      ok: false,
      reason:
        `P -> A requires "planUnit": the ${devlogLabel(cwd, "_plan", "YYMMDD_slug")}/ unit this plan lives in ` +
        "(DIFFLEVEL-ROADMAP-01 — the plan must exist as numbered files, not chat). " +
        "Scaffold one with `cxc plan init <slug>` if missing, write the docs, then re-attest. " +
        "Put the JSON in a file and pass --attest-file <path> (required on Windows, where " +
        "inline JSON cannot survive shell argument parsing): " +
        `{"from":"P","to":"A","did":"...","planUnit":"${devlogLabel(cwd, "_plan", "...")}","research":{"size":"standard","record":"000_plan.md"}}` +
        ' (default inline, or "001_research.md"). ' +
        'When no research can change the plan, use "research":{"size":"skip","reason":"..."}.',
    };
  }
  const unit = isAbsolute(att.planUnit) ? att.planUnit : resolve(cwd, att.planUnit);
  let isDir = false;
  try {
    isDir = existsSync(unit) && statSync(unit).isDirectory();
  } catch {
    isDir = false;
  }
  if (!isDir) {
    return {
      ok: false,
      reason: `planUnit ${att.planUnit} does not exist (or is not a directory). Create it with \`cxc plan init <slug>\` and write the plan docs before P -> A.`,
    };
  }
  let docs: string[] = [];
  try {
    docs = readdirSync(unit).filter((f) => NUMBERED_DOC_RE.test(f));
  } catch {
    docs = [];
  }
  if (docs.length === 0) {
    return {
      ok: false,
      reason: `planUnit ${att.planUnit} has no numbered plan docs (000_*.md ...). A chat-message plan does not satisfy P (LEXICO-SPLIT-01) — write the diff-level docs first.`,
    };
  }
  for (const p of att.planPaths ?? []) {
    const abs = isAbsolute(p) ? p : resolve(cwd, p);
    if (!existsSync(abs)) {
      return { ok: false, reason: `planPaths entry ${p} does not exist on disk.` };
    }
  }
  const research = checkResearch(att, unit);
  if (!research.ok) return research;
  const { workClass, placeholder } = readPlanClass(unit);
  if (placeholder && !att.workClass?.trim()) {
    return { ok: false, reason: `000_plan.md still has unfilled workClass placeholder '${placeholder}'; replace it with C0..C5 or pass workClass in --attest` };
  }
  // Normalized relative to cwd: the round binding compares paths, and an absolute
  // attestation and a relative one naming the same unit must not read as different.
  const rel = relative(resolve(cwd), unit);
  return { ok: true, unit: rel === "" ? "." : rel, research: research.research, ...(workClass ? { workClass } : {}) };
}

function readPlanClass(unit: string): { workClass?: WorkClass; placeholder?: string } {
  let raw: string;
  try { raw = readFileSync(join(unit, "000_plan.md"), "utf8"); } catch { return {}; }
  const text = raw.replace(/\r\n/g, "\n").replace(/^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "")
    .replace(/\*\*|__|`/g, "");
  const placeholder = /Class\s*:\s*(<[^>]+>)/i.exec(text)?.[1];
  for (const line of text.split("\n")) {
    const match = PLAN_CLASS_RE.exec(line);
    if (match) return { workClass: match[1].toUpperCase() as WorkClass, placeholder };
  }
  return { placeholder };
}
