/** cxc loop finish: refuses whenever the loop is not provably complete. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { evaluateCompletion } from "../src/completion.ts";
import { buildGoalplan, GOALPLAN_FILE, goalplanDir, writeGoalplan, type Goalplan } from "../src/goalplan.ts";
import { runGoalplanCli } from "../src/goalplan-cli.ts";
import { runPrRecord } from "../src/pr-record.ts";
import { runSessionCli } from "../src/session-cli.ts";
import { readState, statePath } from "../src/state.ts";
import { bytes, ID, nativeFixture, seedState, stateFile, type Fixture } from "./native-fixture.ts";

function plan(f: Fixture, statuses: Array<"done" | "pending">, met: boolean): Goalplan {
  const p = buildGoalplan({ objective: "finish me", criteria: [{ scenario: "tests pass" }] });
  p.workPhases = statuses.map((status, i) => ({ id: "wp" + (i + 1), title: "phase", status, tasks: [], criteriaIds: [] }));
  if (met) p.criteria[0] = { ...p.criteria[0], status: "met", capturedEvidence: "ran them" };
  writeGoalplan(f.native, p);
  return p;
}
function finish(f: Fixture) {
  return runGoalplanCli({ verb: "finish", cwd: f.native, criteria: [], session: ID }, f.env);
}
function refused(f: Fixture, reason: RegExp): void {
  const r = finish(f);
  assert.equal(r.code, 1, r.output);
  assert.match(r.output, reason);
  assert.doesNotMatch(r.output, /^LOOP DONE/m);
  assert.match(r.output, /^next: cxc loop status$/m);
}
function recordPr(f: Fixture): void {
  const r = runPrRecord(f.native, ID, "1", { view: () => ({ ok: true, view: { url: "https://github.com/o/r/pull/1", number: 1, state: "MERGED", mergedAt: "2026-12-24T00:00:00Z" } }) });
  assert.equal(r.code, 0, r.output);
}

test("a complete loop prints exactly one LOOP DONE line", (t) => {
  const f = nativeFixture(t);
  const p = plan(f, ["done", "done"], true);
  seedState(f.native, { slug: p.slug });
  assert.deepEqual(finish(f), { code: 0, output: "LOOP DONE session=" + ID + " slug=finish-me phases=2/2 criteria=1/1" });
});

test("no bound plan, an empty plan and a missing plan are refused", (t) => {
  const f = nativeFixture(t);
  refused(f, /no goalplan is bound/);
  const empty = buildGoalplan({ objective: "empty" });
  writeGoalplan(f.native, empty);
  seedState(f.native, { slug: empty.slug });
  refused(f, /the bound goalplan is empty/);
  recordPr(f);
  refused(f, /the bound goalplan is empty/);
  seedState(f.native, { slug: "gone" });
  refused(f, /missing or malformed/);
  mkdirSync(goalplanDir(f.native, "gone"), { recursive: true });
  writeFileSync(join(goalplanDir(f.native, "gone"), GOALPLAN_FILE), "{ not json");
  refused(f, /missing or malformed/);
});

test("an open phase and an open criterion are each named", (t) => {
  const f = nativeFixture(t);
  const p = plan(f, ["done"], false);
  for (const phase of ["C", "I"] as const) {
    seedState(f.native, { phase, slug: p.slug });
    refused(f, new RegExp("a cycle is open at phase " + phase));
  }
  seedState(f.native, { slug: p.slug });
  refused(f, /c-1/);
  seedState(f.native, { slug: p.slug, checkEpoch: "c-1", dcloseRecovery: { sessionId: ID, checkEpoch: "c-1", closedWorkPhaseId: "wp1", nextWorkPhaseId: null } });
  refused(f, /a D close is unfinished/);
});

test("one PR record does not finish a loop with later phases and a criterion open", (t) => {
  const f = nativeFixture(t);
  const p = plan(f, ["done", "pending", "pending"], false);
  seedState(f.native, { slug: p.slug });
  recordPr(f);
  refused(f, /2 work phase\(s\) not done: wp2, wp3/);
  refused(f, /c-1/);
  seedState(f.native, { phase: "B", slug: p.slug });
  refused(f, /a cycle is open at phase B/);
  plan(f, ["done", "done", "done"], true);
  seedState(f.native, { slug: p.slug });
  assert.equal(finish(f).code, 0);
});

test("anything that prevents the evaluation is a refusal", (t) => {
  const f = nativeFixture(t);
  const p = plan(f, ["done"], true);
  assert.equal(runSessionCli(["source", f.linked], f.native, f.env).code, 0);
  seedState(f.native, { slug: p.slug, boundSourceRoot: f.linked });
  assert.equal(finish(f).code, 0, "baseline with a bound source");
  rmSync(f.linked, { recursive: true, force: true });
  refused(f, /could not be evaluated/);

  // An injected read error: the state path is a directory.
  rmSync(statePath(f.native, ID));
  mkdirSync(statePath(f.native, ID));
  refused(f, /session state is unreadable/);
});

test("old worker evidence markers no longer hold a finished loop open", (t) => {
  const f = nativeFixture(t);
  const p = plan(f, ["done"], true);
  seedState(f.native, { slug: p.slug });
  const path = statePath(f.native, ID);
  writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, "utf8")), unverifiedCorrupt: true, unverifiedSubagents: [{
    agentId: "a1", turnId: "t1", agentType: "worker", attempts: 3, receiptClaimed: "", recordedAt: "2026-09-28T00:00:00Z", resolvable: true }] }));
  const spent = join(f.native, ".codexclaw", "evidence-attempts", ID + "-a1.json");
  mkdirSync(dirname(spent), { recursive: true });
  writeFileSync(spent, '{"attempts":3}');
  assert.equal(finish(f).code, 0);
});

test("switching PABCD off does not switch the plan check off", (t) => {
  const f = nativeFixture(t);
  const p = plan(f, ["pending"], true);
  seedState(f.native, { slug: p.slug });
  const previous = process.env.CODEXCLAW_PABCD;
  process.env.CODEXCLAW_PABCD = "off";
  try {
    assert.equal(evaluateCompletion(f.native, ID).ok, false);
  } finally {
    if (previous === undefined) delete process.env.CODEXCLAW_PABCD; else process.env.CODEXCLAW_PABCD = previous;
  }
});

test("a plan without a live work-phase or without a criterion never finishes", (t) => {
  const f = nativeFixture(t);
  const none = plan(f, [], true);
  seedState(f.native, { slug: none.slug });
  refused(f, /no live work-phase/);
  const bare = plan(f, ["done"], true);
  writeGoalplan(f.native, { ...bare, criteria: [] });
  refused(f, /no criteria/);
});

test("a schema 2 plan that no command can finish says so and names the way out", (t) => {
  const f = nativeFixture(t);
  const p = plan(f, ["done"], true);
  writeGoalplan(f.native, { ...p, schemaVersion: 2 });
  seedState(f.native, { slug: p.slug });
  refused(f, /schemaVersion 2,.*no command in this build .*cannot finish.*--supersede/);
});

test("a dependency cycle between work-phases is named", (t) => {
  const f = nativeFixture(t);
  const p = plan(f, ["pending", "pending"], true);
  p.workPhases[0].dependsOn = ["wp2"];
  p.workPhases[1].dependsOn = ["wp1"];
  writeGoalplan(f.native, p);
  seedState(f.native, { slug: p.slug });
  refused(f, /work phase dependency cycle: wp1 -> wp2 -> wp1/);
});

test("a complete schema 1 plan finishes although its done task has no outcome", (t) => {
  const f = nativeFixture(t);
  const p = plan(f, ["done"], true);
  p.workPhases[0].tasks = [{ id: "t-1", title: "x", status: "done" }];
  writeGoalplan(f.native, { ...p, schemaVersion: 1 });
  seedState(f.native, { slug: p.slug });
  assert.equal(finish(f).code, 0);
});

test("a stored downgrade below the schema 2 marker is refused", (t) => {
  const f = nativeFixture(t);
  const p = plan(f, ["done"], true);
  writeGoalplan(f.native, { ...p, schemaVersion: 2 });
  const dir = goalplanDir(f.native, p.slug);
  writeFileSync(join(dir, "schema-v2.marker"), "2\n");
  const stored = JSON.parse(readFileSync(join(dir, GOALPLAN_FILE), "utf8"));
  delete stored.schemaVersion;
  writeFileSync(join(dir, GOALPLAN_FILE), JSON.stringify(stored));
  seedState(f.native, { slug: p.slug });
  refused(f, /schemaVersion 2/);
});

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
