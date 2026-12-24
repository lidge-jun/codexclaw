/** The work-phase a cycle belongs to is fixed at P>A and survives questions asked during it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildGoalplan, readGoalplan, writeGoalplan } from "../src/goalplan.ts";
import { captureSourceIdentity } from "../src/source-identity.ts";
import { ID, nativeFixture, seedState, stateFile, type Fixture } from "./native-fixture.ts";

function twoPhases(f: Fixture): string {
  const plan = buildGoalplan({ objective: "two phases", criteria: [{ scenario: "works" }] });
  plan.workPhases = ["wp1", "wp2"].map((id) => ({ id, title: id, status: "pending" as const, tasks: [], criteriaIds: [] }));
  writeGoalplan(f.native, plan);
  const unit = join(f.native, "devlog", "_plan", "261224_x");
  mkdirSync(unit, { recursive: true });
  writeFileSync(join(unit, "000_plan.md"), "# plan\n");
  return plan.slug;
}
const ATTEST = {
  A: { from: "P", to: "A", did: "wrote the plan", planUnit: "devlog/_plan/261224_x", research: { size: "skip", reason: "test fixture, no outside facts" } },
  B: { from: "A", to: "B", did: "audited the plan", auditOutput: "VERDICT: PASS", auditVerdict: "pass" },
  C: { from: "B", to: "C", did: "changed the source" },
  D: { from: "C", to: "D", did: "checked it", checkOutput: "ok", exitCode: 0 },
} as const;
function drive(f: Fixture) {
  const stored = () => (JSON.parse(readFileSync(stateFile(f.native), "utf8")) as { cycleWorkPhaseId?: string | null }).cycleWorkPhaseId ?? null;
  const go = (to: keyof typeof ATTEST, workPhaseId: string, extra: object = {}) =>
    f.cxc(f.native, ["orchestrate", to, "--attest", JSON.stringify({ ...ATTEST[to], workPhaseId, ...extra })]);
  const ok = (r: { code: number | null; all: string; out: string }) => { assert.equal(r.code, 0, r.all); return r; };
  const card = () => {
    const out = f.cxc(f.native, ["loop", "status"]).out;
    return { workPhase: /^work-phase: (\S+)/m.exec(out)?.[1], next: /^next: (.*)$/m.exec(out)?.[1] ?? "" };
  };
  const ask = (id: string) => ok(f.cxc(f.native, ["loop", "ask", "--id", id, "--question", id + "?", "--work-phase", "wp1"]));
  const decide = (id: string) => ok(f.cxc(f.native, ["loop", "decide", "--id", id, "--answer", "yes"]));
  const waits = (id: string) => {
    assert.deepEqual(card(), { workPhase: "wp1", next: "wait for the user's reply, then cxc loop decide --id " + id + ' --answer "<reply>"' });
  };
  return { stored, go, ok, card, ask, decide, waits };
}

test("a question about the running work-phase does not move the cycle to another one", (t) => {
  const f = nativeFixture(t);
  const slug = twoPhases(f);
  seedState(f.native, { slug });
  const d = drive(f);
  d.ok(f.cxc(f.native, ["orchestrate", "P"]));
  d.ok(d.go("A", "wp1"));
  assert.equal(d.stored(), "wp1");

  d.ask("d-1");
  d.waits("d-1");
  assert.equal(d.go("B", "wp2").code, 1, "the other work-phase is not this cycle's");
  d.ok(d.go("B", "wp1"));
  d.waits("d-1");
  d.decide("d-1");
  assert.match(d.card().next, /^cxc orchestrate C .*"workPhaseId":"wp1"/);
  writeFileSync(join(f.native, "work.txt"), "1\n");
  d.ok(d.go("C", "wp1"));

  // Rework keeps the same work-phase.
  d.ok(f.cxc(f.native, ["orchestrate", "B"]));
  assert.equal(d.stored(), "wp1");
  writeFileSync(join(f.native, "work.txt"), "2\n");
  d.ok(d.go("C", "wp1"));

  const testReceiptPath = d.ok(f.cxc(f.native, ["receipt", "test", "--", process.execPath, "--version"])).out.trim().split("\n").at(-1);
  d.ask("d-2");
  d.waits("d-2");
  const early = d.go("D", "wp1", { testReceiptPath });
  assert.equal(early.code, 1);
  assert.match(early.out, /wp1 .*d-2/);
  assert.equal(d.go("D", "wp2", { testReceiptPath }).code, 1);
  assert.equal(readGoalplan(f.native, slug)!.workPhases.every((wp) => wp.status !== "done"), true);
  d.decide("d-2");
  assert.match(d.card().next, /cxc orchestrate D .*"workPhaseId":"wp1"/);
  d.ok(d.go("D", "wp1", { testReceiptPath }));
  assert.deepEqual(readGoalplan(f.native, slug)!.workPhases.map((wp) => wp.status), ["done", "in_progress"]);
  assert.equal(d.stored(), null, "the next cycle chooses its own");
});

test("the last work-phase waiting on its own decision still prints the wait line and a complete D", (t) => {
  const f = nativeFixture(t);
  const slug = twoPhases(f);
  const plan = readGoalplan(f.native, slug)!;
  writeGoalplan(f.native, { ...plan, workPhases: plan.workPhases.slice(0, 1) });
  const d = drive(f);
  // An old state file has no record; the card still names the work-phase.
  for (const phase of ["P", "A", "B", "C"] as const) {
    seedState(f.native, { slug, phase });
    d.ask("d-" + phase.toLowerCase());
    d.waits("d-" + phase.toLowerCase());
    d.decide("d-" + phase.toLowerCase());
    assert.match(d.card().next, /"workPhaseId":"wp1"/, phase);
  }
});

test("a state file without the record keeps working and gains it on the next edge", (t) => {
  const f = nativeFixture(t);
  const slug = twoPhases(f);
  seedState(f.native, { slug, phase: "B", phaseEntrySource: captureSourceIdentity(f.native, { excludeCodexclawArtifacts: true }) });
  const d = drive(f);
  assert.equal(d.stored(), null);
  assert.equal(d.card().workPhase, "wp1");
  writeFileSync(join(f.native, "work.txt"), "1\n");
  assert.equal(d.go("C", "wp2").code, 1);
  d.ok(d.go("C", "wp1"));
  assert.equal(d.stored(), "wp1");
  const testReceiptPath = d.ok(f.cxc(f.native, ["receipt", "test", "--", process.execPath, "--version"])).out.trim().split("\n").at(-1);
  d.ok(d.go("D", "wp1", { testReceiptPath }));
  assert.equal(readGoalplan(f.native, slug)!.workPhases[0].status, "done");
  assert.equal(JSON.parse(readFileSync(stateFile(f.native), "utf8")).sessionId, ID);
});

test("asking or deciding fixes the work-phase of a cycle whose state has no record", (t) => {
  const f = nativeFixture(t);
  const slug = twoPhases(f);
  const d = drive(f);
  seedState(f.native, { slug, phase: "B" });
  d.ask("d-1");
  assert.equal(d.stored(), "wp1");
  d.waits("d-1");
  // Without a record, answering would hand the cycle from wp2 back to wp1.
  seedState(f.native, { slug, phase: "B" });
  d.decide("d-1");
  assert.equal(d.stored(), "wp2");
  assert.equal(d.card().workPhase, "wp2");
});

test("a question opened in P asks for a new plan before the P>A command", (t) => {
  const f = nativeFixture(t);
  seedState(f.native, { slug: twoPhases(f), phase: "P" });
  const d = drive(f);
  assert.match(d.card().next, /^cxc orchestrate A .*"workPhaseId":"wp1"/);
  d.ask("d-1");
  assert.match(d.card().next, /^re-plan for wp2 \(wp1 waits on d-1\), then cxc orchestrate A .*"workPhaseId":"wp2"/);
  assert.equal(d.stored(), null);
  d.decide("d-1");
  assert.match(d.card().next, /^cxc orchestrate A .*"workPhaseId":"wp1"/);
});
