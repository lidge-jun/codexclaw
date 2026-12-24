import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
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
const LANE_1 = "| best practice | explorer 019a-aa01 | read the whole file |";
const LANE_2 = "| failure reports | aside 65LwGS2xw340GGcW | none for small files |";
const LANE_3 = "| deprecation | `explorer /root/dep` | still supported |";
const RECORD = [
  "# 001 Research", "",
  "## Lanes", "| Lane | Handle | Answer |", "|---|---|---|", LANE_1, LANE_2, "",
  "## Sources", "| ID | Source | Opened | Supports |", "|---|---|---|---|", SOURCE, "",
  "## Alternatives", "- keep the current reader, no cost", "- stream the file, more code", "",
  "## Decisions changed", "| Decision | Before | After | Caused by |", "|---|---|---|---|", "| reader | stream | sync | S1 |", "",
].join("\n");
const DEEP = RECORD.replace(LANE_2, LANE_2 + "\n" + LANE_3);
const COUNTER = "\n## Counter-evidence\n- large files block the loop, but records are small\n";
const TEMPLATE = /```md\n(## Lanes[\s\S]*?)```/.exec(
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
  const empty = RECORD.replace(SOURCE + "\n", "").replace("| reader | stream | sync | S1 |\n", "").replace(/^- .*\n/gm, "").replace(LANE_1 + "\n" + LANE_2 + "\n", "");
  assert.match(TEMPLATE, /## Counter-evidence/);
  for (const text of [empty, "```md\n" + RECORD + "```\n", TEMPLATE]) {
    assert.match(refusedRecord(text), /"## Lanes".*"## Sources".*"## Alternatives".*"## Decisions changed"/);
  }
  assert.match(refusedRecord(TEMPLATE, "deep"), /"## Counter-evidence"/);
  const sourced = refusedRecord(TEMPLATE.replace(/^\| S1 .*$/m, SOURCE));
  assert.doesNotMatch(sourced, /"## Sources"/);
  assert.match(sourced, /"## Alternatives".*"## Decisions changed"/);
});

test("research gate: None needs a reason and headings are not alternatives", () => {
  const changed = (line: string) => RECORD.replace(/\| Decision [\s\S]*$/, line + "\n");
  assert.equal(record(changed("None: the sources confirmed the plan")).ok, true);
  for (const line of ["None:", "- None:", "None: <reason goes here>", "None: <reason>"]) {
    assert.match(refusedRecord(changed(line)), /"## Decisions changed"/, line);
  }
  assert.match(refusedRecord(RECORD.replace(/^- /gm, "### ")), /"## Alternatives" needs at least two list items or table rows/);
});

test("research gate: only deep needs counter-evidence", () => {
  assert.equal(record(RECORD).ok, true);
  assert.match(refusedRecord(DEEP, "deep"), /incomplete: "## Counter-evidence"/);
  assert.equal(record(DEEP + COUNTER, "deep").ok, true);
});

test("research gate: standard needs two lanes with their own handle, deep three", () => {
  const lanes = (text: string, size?: string) => assert.match(refusedRecord(text, size), /incomplete: "## Lanes" needs at least [23] table rows/);
  lanes(RECORD.replace(LANE_2 + "\n", ""));
  lanes(RECORD + COUNTER, "deep");
  for (const bad of [
    LANE_1, LANE_2.replace("aside 65LwGS2xw340GGcW", "read it myself"), LANE_2.replace("65LwGS2xw340GGcW", "TBD"),
    LANE_2.replace("65LwGS2xw340GGcW", "<session id>"), LANE_2.replace("65LwGS2xw340GGcW", ""), LANE_2.replace("none for small files", ""),
  ]) lanes(RECORD.replace(LANE_2, bad));
});

test("research gate: a stated missing lane tool replaces the lanes", () => {
  const without = (line: string, base = RECORD) => base.replace(LANE_1 + "\n" + LANE_2, line);
  const why = "No lane tool: this host has no spawn tool and aside is not installed";
  assert.equal(record(without(why)).ok, true);
  assert.equal(record(without(why) + COUNTER, "deep").ok, true);
  for (const line of ["No lane tool:", "No lane tool: n/a", "No lane tool: <reason>", "one page was enough"]) {
    assert.match(refusedRecord(without(line)), /"## Lanes"/, line);
  }
});

test("research gate: Korean rows and generic types are content, one-word template text is not", () => {
  const options = (...rows: string[]) => RECORD.replace("- keep the current reader, no cost\n- stream the file, more code", rows.join("\n"));
  assert.notEqual(options("x"), RECORD);
  assert.equal(record(options("| 방법 | 비용 |", "|---|---|", "| 그대로 둔다 | 없음 |", "| 나눠 읽는다 | 코드 증가 |")).ok, true);
  assert.equal(record(options("- keep Map<string, number>", "- use `<table>` rows<br>and <https://nodejs.org/>")).ok, true);
  assert.match(refusedRecord(options("- <first>", "- <second>")), /"## Alternatives"/);
});

test("research gate: a record that links outside the unit is refused", { skip: process.platform === "win32" ? "symlink rights" : false }, () => {
  const cwd = freshCwd();
  try {
    const unit = join(cwd, "devlog", "_plan", "000000_l");
    mkdirSync(unit, { recursive: true });
    writeFileSync(join(cwd, "outside.md"), RECORD);
    writeFileSync(join(unit, "002_real.md"), RECORD);
    symlinkSync(join(cwd, "outside.md"), join(unit, "001_research.md"));
    symlinkSync(join(unit, "002_real.md"), join(unit, "003_inside.md"));
    symlinkSync(unit, join(cwd, "unit-link"));
    const go = (planUnit: string, name: string) =>
      validatePlanArtifacts({ from: "P", to: "A", did: "x", planUnit, research: { size: "standard", record: name } }, cwd);
    const out = go("devlog/_plan/000000_l", "001_research.md");
    assert.match(out.ok ? "" : out.reason, /^research\.record 001_research\.md links to a file outside/);
    assert.equal(go("devlog/_plan/000000_l", "003_inside.md").ok, true);
    assert.equal(go("unit-link", "002_real.md").ok, true, "a linked unit is still the unit");
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});
