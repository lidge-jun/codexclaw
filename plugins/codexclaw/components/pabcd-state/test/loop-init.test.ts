/** cxc loop init never drops work in progress, and never creates a plan that cannot finish. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildGoalplan, writeGoalplan } from "../src/goalplan.ts";
import { readState } from "../src/state.ts";
import { bytes, ID, nativeFixture, seedState, stateFile, type Fixture } from "./native-fixture.ts";

function boundPlan(f: Fixture, done = false): string {
  const plan = buildGoalplan({ objective: "old goal", criteria: [{ scenario: "works" }] });
  plan.workPhases = [{ id: "wp1", title: "one", status: done ? "done" : "pending", tasks: [], criteriaIds: [] }];
  if (done) plan.criteria[0] = { ...plan.criteria[0], status: "met", capturedEvidence: "ran it" };
  writeGoalplan(f.native, plan);
  return plan.slug;
}
const init = (f: Fixture, ...extra: string[]) => f.cxc(f.native, ["loop", "init", "--objective", "new goal", ...extra]);
const planFile = (f: Fixture, slug: string, name = "goalplan.json") => join(f.native, ".codexclaw", "goalplans", slug, name);
function refusedUnchanged(f: Fixture, reason: RegExp, ...extra: string[]): void {
  const before = bytes(stateFile(f.native));
  const r = init(f, ...extra);
  assert.equal(r.code, 1, r.all);
  assert.match(r.out, reason);
  assert.match(r.out, /Nothing was written/);
  assert.equal(bytes(stateFile(f.native)), before);
  assert.equal(existsSync(planFile(f, "new-goal")), false);
}

test("init refuses while a cycle is open, and --supersede does not change that", (t) => {
  const f = nativeFixture(t);
  for (const slug of [boundPlan(f, true), ""]) {
    for (const phase of ["P", "A", "B", "C"] as const) {
      seedState(f.native, { phase, slug });
      refusedUnchanged(f, new RegExp("a cycle is open at phase " + phase));
      refusedUnchanged(f, new RegExp("a cycle is open at phase " + phase), "--supersede", "changed direction");
    }
  }
  seedState(f.native, { slug: "old-goal", checkEpoch: "c-1", dcloseRecovery: { sessionId: ID, checkEpoch: "c-1", closedWorkPhaseId: "wp1", nextWorkPhaseId: null } });
  refusedUnchanged(f, /D close is unfinished/, "--supersede", "changed direction");
});

test("init refuses to replace an unfinished, missing or unreadable bound plan", (t) => {
  const f = nativeFixture(t);
  for (const slug of [boundPlan(f), "gone"]) {
    seedState(f.native, { slug });
    refusedUnchanged(f, new RegExp(slug + ".*--supersede"));
  }
});

test("--supersede replaces an unfinished plan, keeps it, and records why", (t) => {
  const f = nativeFixture(t);
  const slug = boundPlan(f);
  seedState(f.native, { slug });
  const old = bytes(planFile(f, slug));
  const r = init(f, "--supersede", "the owner changed direction");
  assert.equal(r.code, 0, r.all);
  assert.match(r.out, /superseded: old-goal/);
  assert.equal(readState(f.native, ID).slug, "new-goal");
  assert.equal(bytes(planFile(f, slug)), old);
  const row = JSON.parse(readFileSync(planFile(f, slug, "ledger.jsonl"), "utf8").trim().split("\n").at(-1)!);
  assert.equal(row.event, "plan_superseded");
  assert.match(row.detail, /new-goal.*the owner changed direction/);
});

test("--supersede needs a reason and something to supersede", (t) => {
  const f = nativeFixture(t);
  seedState(f.native);
  refusedUnchanged(f, /no unfinished goalplan is bound/, "--supersede", "why not");
  seedState(f.native, { slug: boundPlan(f) });
  const blank = init(f, "--supersede", "  ");
  assert.equal(blank.code, 1);
  assert.match(blank.all, /reason/);
  assert.equal(readState(f.native, ID).slug, "old-goal");
});

test("a finished plan is followed by a new one without any flag, and an Interview may bind its first plan", (t) => {
  const f = nativeFixture(t);
  seedState(f.native, { slug: boundPlan(f, true) });
  assert.equal(init(f).code, 0);
  assert.equal(readState(f.native, ID).slug, "new-goal");
  const g = nativeFixture(t);
  seedState(g.native, { phase: "I" });
  assert.equal(init(g).code, 0);
  assert.equal(readState(g.native, ID).phase, "I");
});

test("init refuses a schema that no command can finish", (t) => {
  const f = nativeFixture(t);
  seedState(f.native);
  for (const version of ["2", "3"]) {
    refusedUnchanged(f, new RegExp("--schema-version " + version + ".*no command in this build"), "--schema-version", version);
  }
  assert.equal(init(f, "--schema-version", "1").code, 0);
});

test("every mutation repeats --cwd in the command it prints", (t) => {
  const f = nativeFixture(t);
  const at = ["--cwd", f.native];
  for (const argv of [["init", "--objective", "receipts", "--criterion", "works"], ["add-criterion", "--criterion", "more"],
    ["add-work-phase", "--id", "wp1", "--title", "one"], ["add-task", "--work-phase", "wp1", "--id", "t1", "--title", "task"],
    ["complete-task", "--work-phase", "wp1", "--id", "t1", "--outcome", "done"], ["meet-criterion", "--id", "c-1", "--evidence", "ran"]]) {
    const r = f.cxc(f.root, ["loop", ...argv, ...at]);
    assert.equal(r.code, 0, r.all);
    assert.ok(r.out.includes("cxc loop show --session " + ID + ' --cwd "' + f.native + '"'), r.out);
  }
});

test("a supersede that cannot be recorded leaves no new plan behind", (t) => {
  const f = nativeFixture(t);
  seedState(f.native, { slug: boundPlan(f) });
  mkdirSync(planFile(f, "old-goal", "ledger.jsonl"));
  refusedUnchanged(f, /could not record/, "--supersede", "changed direction");
});

test("the same objective opening is explained, and an Interview with a plan gets a legal next step", (t) => {
  const f = nativeFixture(t);
  seedState(f.native, { slug: boundPlan(f) });
  const same = f.cxc(f.native, ["loop", "init", "--objective", "Old goal!", "--supersede", "changed"]);
  assert.equal(same.code, 1);
  assert.match(same.out, /already exists at slug 'old-goal'.*first 48 characters.*Nothing was written/s);
  seedState(f.native, { slug: "old-goal", phase: "I" });
  for (const r of [init(f), f.cxc(f.native, ["loop", "finish"])]) {
    assert.match(r.out, /open at phase I; finish the Interview and continue with P/);
    assert.doesNotMatch(r.out, /through D/);
  }
});
