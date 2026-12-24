import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validatePlanArtifacts } from "../src/plan-gate.ts";

const SKIP = { size: "skip", reason: "test fixture, no outside facts" };

function freshCwd(): string {
  return mkdtempSync(join(tmpdir(), "codexclaw-plangate-"));
}

test("plan-gate: null attest / missing planUnit refused with scaffold hint", () => {
  const cwd = freshCwd();
  try {
    const nullRes = validatePlanArtifacts(null, cwd);
    assert.equal(nullRes.ok, false);
    assert.match(nullRes.reason ?? "", /planUnit/);
    assert.match(nullRes.reason ?? "", /cxc plan init/);
    const noField = validatePlanArtifacts({ from: "P", to: "A", did: "x" }, cwd);
    assert.equal(noField.ok, false);
    assert.match(noField.reason ?? "", /DIFFLEVEL-ROADMAP-01/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("plan-gate: nonexistent dir refused; dir without numbered docs refused", () => {
  const cwd = freshCwd();
  try {
    const ghost = validatePlanArtifacts({ from: "P", to: "A", did: "x", planUnit: "devlog/_plan/000000_none" }, cwd);
    assert.equal(ghost.ok, false);
    assert.match(ghost.reason ?? "", /does not exist/);
    const empty = join(cwd, "devlog", "_plan", "000000_empty");
    mkdirSync(empty, { recursive: true });
    writeFileSync(join(empty, "PLAN.md"), "bare name\n", "utf8"); // LEXICO-SPLIT-01 violation
    const bare = validatePlanArtifacts({ from: "P", to: "A", did: "x", planUnit: "devlog/_plan/000000_empty" }, cwd);
    assert.equal(bare.ok, false);
    assert.match(bare.reason ?? "", /no numbered plan docs/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("plan-gate: valid unit passes; planPaths entries verified on disk", () => {
  const cwd = freshCwd();
  try {
    const unit = join(cwd, "devlog", "_plan", "000000_ok");
    mkdirSync(unit, { recursive: true });
    writeFileSync(join(unit, "000_plan.md"), "# plan\n", "utf8");
    writeFileSync(join(unit, "010_phase1.md"), "# phase1\n", "utf8");
    const ok = validatePlanArtifacts({ from: "P", to: "A", did: "x", planUnit: "devlog/_plan/000000_ok", research: SKIP }, cwd);
    assert.equal(ok.ok, true);
    const withPaths = validatePlanArtifacts(
      { from: "P", to: "A", did: "x", planUnit: "devlog/_plan/000000_ok", planPaths: ["devlog/_plan/000000_ok/010_phase1.md"], research: SKIP },
      cwd,
    );
    assert.equal(withPaths.ok, true);
    const badPath = validatePlanArtifacts(
      { from: "P", to: "A", did: "x", planUnit: "devlog/_plan/000000_ok", planPaths: ["devlog/_plan/000000_ok/999_ghost.md"] },
      cwd,
    );
    assert.equal(badPath.ok, false);
    assert.match(badPath.reason ?? "", /999_ghost\.md does not exist/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

// RESEARCH-GATE-01. Each case changes one thing about a record that passes.
const SOURCE = "| S1 | https://nodejs.org/api/fs.html | opened 2026-12-24 | reads are synchronous |";
const RECORD = [
  "# 001 Research", "",
  "## Sources", "| ID | Source | Opened | Supports |", "|---|---|---|---|", SOURCE, "",
  "## Alternatives", "- keep the current reader, no cost", "- stream the file, more code", "",
  "## Decisions changed", "| Decision | Before | After | Caused by |", "|---|---|---|---|", "| reader | stream | sync | S1 |", "",
].join("\n");
const COUNTER = "\n## Counter-evidence\n- large files block the loop, but records are small\n";
const TEMPLATE = /```md\n(## Sources[\s\S]*?)```/.exec(
  readFileSync(new URL("../../../skills/pabcd/references/research-gate.md", import.meta.url), "utf8"),
)?.[1] ?? "";

type Entry = { size: string; reason?: string; record?: string };
function gate(research: Entry | undefined, record?: string) {
  const cwd = freshCwd();
  try {
    const unit = join(cwd, "devlog", "_plan", "000000_r");
    mkdirSync(unit, { recursive: true });
    writeFileSync(join(unit, "000_plan.md"), "# plan\n");
    if (record !== undefined) writeFileSync(join(unit, "001_research.md"), record);
    return validatePlanArtifacts({ from: "P", to: "A", did: "x", planUnit: "devlog/_plan/000000_r", ...(research ? { research } : {}) }, cwd);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
}
function refusal(research: Entry | undefined, record?: string): string {
  const result = gate(research, record);
  assert.ok(!result.ok, "expected a refusal for " + JSON.stringify(research));
  assert.match(result.reason, /\(RESEARCH-GATE-01, cxc-pabcd research-gate\.md\)\.$/);
  return result.reason;
}
const record = (text: string, size = "standard") => gate({ size, record: "001_research.md" }, text);
const refusedRecord = (text: string, size = "standard") => refusal({ size, record: "001_research.md" }, text);

test("research gate: a missing entry names both forms, an unknown size its value", () => {
  assert.match(refusal(undefined), /^P -> A requires "research": .*"size":"skip".*"size":"standard\|deep"/);
  assert.match(refusal({ size: "huge" }), /^research\.size must be "skip", "standard" or "deep", got "huge"/);
});

test("research gate: skip needs a real reason and returns it", () => {
  for (const reason of [undefined, "", "n/a", "...", "<skip only>"]) {
    assert.match(refusal({ size: "skip", reason }), /^research\.size "skip" requires "reason"/);
  }
  const passed = gate(SKIP);
  assert.deepEqual(passed.ok && passed.research, SKIP);
});

test("research gate: the record is a numbered file directly inside the unit", () => {
  for (const name of [undefined, "../other/001_research.md", "sub/001_research.md", "research.md"]) {
    assert.match(refusal({ size: "standard", record: name }, RECORD), /^research\.size "standard" requires "record"/);
  }
  assert.match(refusal({ size: "deep", record: "001_research.md" }), /^research\.record 001_research\.md cannot be read in devlog/);
});

test("research gate: a complete record passes with its digest, also with CRLF", () => {
  for (const text of [RECORD, RECORD.replaceAll("\n", "\r\n")]) {
    const passed = record(text);
    assert.deepEqual(passed.ok && passed.research, {
      size: "standard", record: "001_research.md", sha256: createHash("sha256").update(text).digest("hex"),
    });
  }
});

test("research gate: only an opened, real source counts", () => {
  assert.equal(record(RECORD.replace("https://nodejs.org/api/fs.html", "src/client.ts:42")).ok, true);
  for (const line of [
    SOURCE.replace("opened 2026-12-24", "2026-12-24"), SOURCE.replace("opened 2026-12-24", "opened"),
    SOURCE.replace("opened", "not opened"), SOURCE.replace("nodejs.org", "www.example.com"),
  ]) {
    const reason = refusedRecord(RECORD.replace(SOURCE, line));
    assert.match(reason, /incomplete: "## Sources"/, line);
    assert.doesNotMatch(reason, /## Alternatives/);
  }
});

test("research gate: empty tables, fenced templates and the shipped template report every missing part at once", () => {
  const empty = RECORD.replace(SOURCE + "\n", "").replace("| reader | stream | sync | S1 |\n", "").replace(/^- .*\n/gm, "");
  assert.match(TEMPLATE, /## Counter-evidence/);
  for (const text of [empty, "```md\n" + RECORD + "```\n", TEMPLATE]) {
    assert.match(refusedRecord(text), /"## Sources".*"## Alternatives".*"## Decisions changed"/);
  }
  assert.match(refusedRecord(TEMPLATE, "deep"), /"## Counter-evidence"/);
  const sourced = refusedRecord(TEMPLATE.replace(/^\| S1 .*$/m, SOURCE));
  assert.doesNotMatch(sourced, /"## Sources"/);
  assert.match(sourced, /"## Alternatives".*"## Decisions changed"/);
});

test("research gate: None needs a reason and headings are not alternatives", () => {
  const changed = (line: string) => RECORD.replace(/\| Decision [\s\S]*$/, line + "\n");
  assert.equal(record(changed("None: the sources confirmed the plan")).ok, true);
  for (const line of ["None:", "- None:", "None: <reason goes here>"]) {
    assert.match(refusedRecord(changed(line)), /"## Decisions changed"/, line);
  }
  assert.match(refusedRecord(RECORD.replace(/^- /gm, "### ")), /"## Alternatives" needs at least two list items or table rows/);
});

test("research gate: only deep needs counter-evidence", () => {
  assert.equal(record(RECORD).ok, true);
  assert.match(refusedRecord(RECORD, "deep"), /incomplete: "## Counter-evidence"/);
  assert.equal(record(RECORD + COUNTER, "deep").ok, true);
});
