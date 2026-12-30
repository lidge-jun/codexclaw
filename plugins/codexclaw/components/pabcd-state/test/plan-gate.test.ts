import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { splitDatePrefix, parsePlanCliArgs, runPlanCli, yymmdd } from "../src/plan-cli.ts";
import { validatePlanArtifacts } from "../src/plan-gate.ts";
import { runOrchestrateCli } from "../src/orchestrate-cli.ts";
import { defaultState, readState, writeState } from "../src/state.ts";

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
  for (const reason of [undefined, "", "n/a", "...", "<skip only>", "x", "too busy", "no time.", "urgent", "short reason"]) {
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

test("research gate: inline sections inside 000_plan.md pass with exact same validation", () => {
  const cwd = freshCwd();
  try {
    const unit = join(cwd, "devlog", "_plan", "000000_inline");
    mkdirSync(unit, { recursive: true });
    writeFileSync(join(unit, "000_plan.md"), "# 000 — Compact Plan\n\n" + RECORD, "utf8");
    const ok = validatePlanArtifacts(
      { from: "P", to: "A", did: "x", planUnit: "devlog/_plan/000000_inline", research: { size: "standard", record: "000_plan.md" } },
      cwd,
    );
    assert.equal(ok.ok, true);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("research gate: a record that links outside the unit is refused", (t) => {
  if (process.platform === "win32") return t.skip("requires file and directory symlink privileges");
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

test("research gate: filling scaffolded inline 000_plan.md passes P -> A on the first try", () => {
  const cwd = freshCwd();
  try {
    const parsed = parsePlanCliArgs(["init", "inline-first-try", "--cwd", cwd], cwd);
    assert.ok(!("error" in parsed));
    assert.equal(runPlanCli(parsed).code, 0);
    const unitRel = `devlog/_plan/${yymmdd()}_inline-first-try`;
    const planPath = join(cwd, unitRel, "000_plan.md");
    const unfilled = validatePlanArtifacts(
      { from: "P", to: "A", did: "x", planUnit: unitRel, research: { size: "standard", record: "000_plan.md" } },
      cwd,
    );
    assert.equal(unfilled.ok, false);

    const filled = readFileSync(planPath, "utf8")
      .replace("| <best practice and alternatives> | explorer <agent handle> | <one-line answer> |", LANE_1)
      .replace("| <failure reports or counter-evidence> | aside <session id> | <one-line answer> |", LANE_2)
      .replace("| S1 | <full URL or path:line> | opened YYYY-MM-DD | <the claim it supports> |", SOURCE)
      .replace("- <first option, its cost and result>", "- keep existing template, no extra headings")
      .replace("- <second option, its cost and result>", "- scaffold inline headings directly in 000_plan.md")
      .replace("| <decision name> | <old choice> | <new choice> | S1 |", "| template | bare | inline 4 headings | S1 |");
    writeFileSync(planPath, filled, "utf8");

    const att = { from: "P", to: "A", did: "x", planUnit: unitRel, research: { size: "standard", record: "000_plan.md" } } as const;
    const blocked = validatePlanArtifacts(att, cwd);
    assert.equal(blocked.ok, false);
    assert.match(blocked.ok ? "" : blocked.reason, /unfilled workClass placeholder.*<C2\|C3\|C4>.*--attest/);
    assert.equal(validatePlanArtifacts({ ...att, workClass: "C3" }, cwd).ok, true);
    writeFileSync(planPath, filled.replace("<C2|C3|C4>", "C2"), "utf8");
    const passed = validatePlanArtifacts(att, cwd);
    assert.equal(passed.ok, true, passed.ok ? "" : passed.reason);
    assert.equal(passed.ok && passed.workClass, "C2");
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("plan-gate rejects formatted class placeholders and reads filled Markdown labels", () => {
  const cwd = freshCwd();
  try {
    const att = { from: "P", to: "A", did: "plan", planUnit: ".", research: SKIP } as const;
    const check = (line: string) => {
      writeFileSync(join(cwd, "000_plan.md"), line);
      return validatePlanArtifacts(att, cwd);
    };
    for (const line of ["- **Work Class**: <C2|C3|C4>", "- Class: **<C2|C3|C4>**",
      "- Class: `<C2|C3|C4>`", "- Request / Class: <C2|C3|C4>", "- __Class__: __<C2|C3|C4>__"]) {
      const result = check(line);
      assert.match(result.ok ? "" : result.reason, /unfilled workClass placeholder/, line);
    }
    for (const [line, expected] of [["- **Work Class**: `C3`", "C3"], ["- Class: **C4**", "C4"], ["- __Class__: __C2__", "C2"]]) {
      const result = check(line);
      assert.equal(result.ok && result.workClass, expected, line);
    }
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("plan-gate extracts workClass from 000_plan.md and persists through CLI cycle until IDLE/reset", () => {
  const cwd = freshCwd();
  try {
    const unitRel = "devlog/_plan/261230_c4";
    const unit = join(cwd, unitRel);
    mkdirSync(unit, { recursive: true });
    writeFileSync(join(unit, "000_plan.md"), "# 000 — security fix\n- Request / Class: C4 | Scope: src/\n", "utf8");

    const checked = validatePlanArtifacts({ from: "P", to: "A", did: "wrote plan", planUnit: unitRel, research: SKIP }, cwd);
    assert.equal(checked.ok, true);
    assert.equal(checked.ok && checked.workClass, "C4");
    const badHint = validatePlanArtifacts({ from: "P", to: "A", did: "x", planUnit: unitRel, research: { size: "standard", record: "bad.md" } }, cwd);
    assert.equal(badHint.ok, false);
    assert.match(badHint.ok ? "" : badHint.reason, /000_plan\.md.*001_research\.md/);

    writeState(cwd, { ...defaultState("cli"), phase: "P" });
    const badWc = runOrchestrateCli({ verb: "A", session: "cli", cwd, json: false, attest: { from: "P", to: "A", did: "wrote plan", planUnit: unitRel, research: SKIP, workClass: "C-3" } });
    assert.equal(badWc.code, 1);
    assert.match(badWc.output, /Invalid workClass/);

    const toA = runOrchestrateCli({ verb: "A", session: "cli", cwd, json: false, attest: { from: "P", to: "A", did: "wrote plan", planUnit: unitRel, research: SKIP } });
    assert.equal(toA.code, 0, toA.output);
    assert.equal(readState(cwd, "cli").workClass, "C4");

    const bareB = runOrchestrateCli({ verb: "B", session: "cli", cwd, json: false, attest: { from: "A", to: "B", did: "audited", auditOutput: "VERDICT: PASS", auditVerdict: "pass" } });
    assert.equal(bareB.code, 1);
    assert.match(bareB.output, /for C4/);

    const toB = runOrchestrateCli({
      verb: "B", session: "cli", cwd, json: false,
      attest: { from: "A", to: "B", did: "audited", auditOutput: "reviewer verified scope and threat boundary; VERDICT: PASS", auditVerdict: "pass" },
    });
    assert.equal(toB.code, 0, toB.output);
    assert.equal(readState(cwd, "cli").workClass, "C4");

    const toC = runOrchestrateCli({ verb: "C", session: "cli", cwd, json: false, attest: { from: "B", to: "C", did: "implemented" } });
    assert.equal(toC.code, 0, toC.output);
    const bareD = runOrchestrateCli({ verb: "D", session: "cli", cwd, json: false, attest: { from: "C", to: "D", did: "checked", checkOutput: "ok", exitCode: 0 } });
    assert.equal(bareD.code, 1);
    assert.match(bareD.output, /for C4/);

    const toD = runOrchestrateCli({
      verb: "D", session: "cli", cwd, json: false,
      attest: { from: "C", to: "D", did: "checked", checkOutput: "5 pass", exitCode: 0, auditOutput: "C-Gate reviewer audited security diff and callers; VERDICT: PASS" },
    });
    assert.equal(toD.code, 0, toD.output);
    assert.equal(readState(cwd, "cli").phase, "IDLE");
    assert.equal(readState(cwd, "cli").workClass, null);

    writeState(cwd, { ...defaultState("cli"), phase: "A", workClass: "C3" });
    const reset = runOrchestrateCli({ verb: "reset", session: "cli", cwd, json: false, attest: null });
    assert.equal(reset.code, 0, reset.output);
    assert.equal(readState(cwd, "cli").workClass, null);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

function planRoot(cwd: string): string {
  return join(cwd, "devlog", "_plan");
}

test("plan-cli parse: init requires slug; --phases bounds enforced; slug normalized", () => {
  assert.equal((parsePlanCliArgs([], "/tmp") as { verb: string }).verb, "help");
  assert.match((parsePlanCliArgs(["nope"], "/tmp") as { error: string }).error, /unknown plan verb/);
  assert.match((parsePlanCliArgs(["init"], "/tmp") as { error: string }).error, /requires a <slug>/);
  assert.match((parsePlanCliArgs(["init", "x", "--phases", "-1"], "/tmp") as { error: string }).error, /0-9/);
  assert.match((parsePlanCliArgs(["init", "x", "--phases", "10"], "/tmp") as { error: string }).error, /0-9/);
  assert.match((parsePlanCliArgs(["init", "x", "--phases", "abc"], "/tmp") as { error: string }).error, /0-9/);
  assert.match((parsePlanCliArgs(["init", "x", "--bogus"], "/tmp") as { error: string }).error, /unknown flag '--bogus'/);
  assert.match((parsePlanCliArgs(["init", "x", "-z"], "/tmp") as { error: string }).error, /unknown flag '-z'/);
  assert.match((parsePlanCliArgs(["init", "x", "extra"], "/tmp") as { error: string }).error, /unexpected argument 'extra'/);
  assert.equal((parsePlanCliArgs(["init", "--help"], "/tmp") as { verb: string }).verb, "help");
  const compact = parsePlanCliArgs(["init", "small-fix"], "/tmp");
  assert.ok(!("error" in compact));
  assert.equal(compact.phases, 0);
  const ok = parsePlanCliArgs(["init", "My Big Feature!", "--phases", "3"], "/tmp");
  const named = parsePlanCliArgs(["init", "--slug", "demo", "--date", "260102"], "/tmp") as { slug: string; date: string };
  assert.deepEqual([named.slug, named.date], ["demo", "260102"]);
  assert.match((parsePlanCliArgs(["init", "demo", "--date", "soon"], "/tmp") as { error: string }).error, /YYMMDD/);
  assert.ok(!("error" in ok));
  assert.equal(ok.slug, "my-big-feature");
  assert.equal(ok.phases, 3);
});

test("plan-cli init: defaults to compact 000_plan.md; --phases N scaffolds decade docs; refuses overwrite", () => {
  const cwd = freshCwd();
  try {
    const single = parsePlanCliArgs(["init", "compact-demo", "--cwd", cwd], cwd);
    assert.ok(!("error" in single));
    assert.equal(runPlanCli(single).code, 0);
    assert.deepEqual(readdirSync(join(cwd, "devlog", "_plan", `${yymmdd()}_compact-demo`)).sort(), ["000_plan.md"]);

    const args = parsePlanCliArgs(["init", "gate-demo", "--phases", "2", "--cwd", cwd], cwd);
    assert.ok(!("error" in args));
    const r = runPlanCli(args);
    assert.equal(r.code, 0, r.output);
    const unit = join(cwd, "devlog", "_plan", `${yymmdd()}_gate-demo`);
    assert.ok(existsSync(unit));
    const files = readdirSync(unit).sort();
    assert.deepEqual(files, ["000_plan.md", "010_phase1.md", "020_phase2.md"]);
    assert.match(readFileSync(join(unit, "010_phase1.md"), "utf8"), /Compact PABCD plan/);
    const again = runPlanCli(args);
    assert.equal(again.code, 1);
    assert.match(again.output, /refusing to overwrite/);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("splitDatePrefix does not eat a non-date numeric prefix", () => {
  assert.deepEqual(splitDatePrefix("12345_thing"), { date: null, rest: "12345_thing" });
  assert.deepEqual(splitDatePrefix("1234567_thing"), { date: null, rest: "1234567_thing" });
});

test("plan paths normalize date prefixes exactly once and preserve bare underscores", t => {
  const cwd = freshCwd();
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const paths = ["260821_win-linux-optimization", "260821_win-linux", yymmdd() + "_fresh_unit"];
  for (const [i, slug] of ["260821_win-linux-optimization", "260821-win-linux", "fresh_unit"].entries()) {
    const args = parsePlanCliArgs(["init", slug, "--cwd", cwd], cwd);
    assert.ok(!("error" in args));
    assert.equal(args.date, i === 2 ? null : "260821");
    const result = runPlanCli(args);
    assert.equal(result.code, 0, result.output);
    assert.ok(result.output.includes("devlog") && !result.output.includes(cwd));
  }
  assert.deepEqual(readdirSync(planRoot(cwd)).sort(), paths.sort());
  const bad = parsePlanCliArgs(["init", "260821_"], cwd);
  assert.ok("error" in bad && /no usable slug/.test(bad.error));
});

test("phase docs keep the 3-digit decade convention", () => {
  const cwd = freshCwd();
  try {
    const args = parsePlanCliArgs(["init", "decade-check", "--phases", "9", "--cwd", cwd], cwd);
    assert.ok(!("error" in args));
    const r = runPlanCli(args);
    assert.equal(r.code, 0, r.output);
    const unit = join(planRoot(cwd), `${yymmdd()}_decade-check`);
    const files = readdirSync(unit).sort();
    assert.equal(files.length, 10);
    for (const f of files) assert.match(f, /^\d{3}_/);
    assert.equal(files[files.length - 1], "090_phase9.md");
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("plan-cli --research supports inline (default), separate, and skip", () => {
  assert.match((parsePlanCliArgs(["init", "x", "--research", "bogus"], "/tmp") as { error: string }).error, /inline, separate, or skip/);
  const cwd = freshCwd();
  try {
    const inlineArgs = parsePlanCliArgs(["init", "inline-mode", "--cwd", cwd], cwd);
    assert.ok(!("error" in inlineArgs));
    assert.equal(inlineArgs.research, "inline");
    assert.equal(runPlanCli(inlineArgs).code, 0);
    const inlineBody = readFileSync(join(planRoot(cwd), `${yymmdd()}_inline-mode`, "000_plan.md"), "utf8");
    for (const heading of ["## Lanes", "## Sources", "## Alternatives", "## Decisions changed"]) {
      assert.ok(inlineBody.includes(heading), `missing ${heading}`);
    }

    const sepArgs = parsePlanCliArgs(["init", "separate-mode", "--research", "separate", "--cwd", cwd], cwd);
    assert.ok(!("error" in sepArgs));
    assert.equal(runPlanCli(sepArgs).code, 0);
    const sepDir = join(planRoot(cwd), `${yymmdd()}_separate-mode`);
    assert.deepEqual(readdirSync(sepDir).sort(), ["000_plan.md", "001_research.md"]);
    assert.ok(!readFileSync(join(sepDir, "000_plan.md"), "utf8").includes("## Lanes"));
    const sepResearch = readFileSync(join(sepDir, "001_research.md"), "utf8");
    for (const heading of ["## Lanes", "## Sources", "## Alternatives", "## Decisions changed"]) {
      assert.ok(sepResearch.includes(heading), `missing ${heading} in 001_research.md`);
    }

    const skipArgs = parsePlanCliArgs(["init", "skip-mode", "--research", "skip", "--cwd", cwd], cwd);
    assert.ok(!("error" in skipArgs));
    assert.equal(runPlanCli(skipArgs).code, 0);
    const skipDir = join(planRoot(cwd), `${yymmdd()}_skip-mode`);
    assert.deepEqual(readdirSync(skipDir).sort(), ["000_plan.md"]);
    assert.ok(!readFileSync(join(skipDir, "000_plan.md"), "utf8").includes("## Lanes"));
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});
