/** The work-phase a cycle belongs to is fixed at P>A and survives questions asked during it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildGoalplan, readGoalplan, writeGoalplan } from "../src/goalplan.ts";
import { captureSourceIdentity } from "../src/source-identity.ts";
import { bytes, ID, nativeFixture, printedPhase, seedState, stateFile, type Fixture } from "./native-fixture.ts";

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

function assertPhase(next: string, verb: string, workPhaseId: string): void {
  const printed = printedPhase(next);
  assert.deepEqual([printed.verb, printed.attest.workPhaseId], [verb, workPhaseId], next);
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
  assertPhase(d.card().next, "C", "wp1");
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
  assertPhase(d.card().next, "D", "wp1");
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
  // Neither a record nor a ledger row: the open question may be older or newer than the cycle.
  seedState(f.native, { slug, phase: "B" });
  assert.equal(f.cxc(f.native, ["loop", "decide", "--id", "d-1", "--answer", "yes"]).code, 1);
  assert.equal(d.stored(), null);
});

test("a question opened in P asks for a new plan before the P>A command", (t) => {
  const f = nativeFixture(t);
  seedState(f.native, { slug: twoPhases(f), phase: "P" });
  const d = drive(f);
  assertPhase(d.card().next, "A", "wp1");
  d.ask("d-1");
  assert.match(d.card().next, /^re-plan for wp2 \(wp1 waits on d-1\), then /);
  assertPhase(d.card().next, "A", "wp2");
  assert.equal(d.stored(), null);
  d.decide("d-1");
  assertPhase(d.card().next, "A", "wp1");
});

const UPGRADE = JSON.parse(readFileSync(new URL("./fixtures/state-0.2.48.json", import.meta.url), "utf8")) as Record<"asked" | "decided",
  { state: object; ledger: object[]; goalplan: { slug: string } }>;
const ledgerFile = (f: Fixture) => join(f.native, ".codexclaw", "ledger.jsonl");
/** The files 0.2.48 left behind in Audit, put into a fresh directory. */
function upgraded(f: Fixture, name: keyof typeof UPGRADE) {
  const { state, ledger, goalplan } = UPGRADE[name];
  twoPhases(f);
  writeFileSync(join(f.native, ".codexclaw", "goalplans", goalplan.slug, "goalplan.json"), JSON.stringify(goalplan));
  mkdirSync(join(f.native, ".codexclaw", "sessions"), { recursive: true });
  writeFileSync(stateFile(f.native), JSON.stringify(state));
  writeFileSync(ledgerFile(f), ledger.map((row) => JSON.stringify(row) + "\n").join(""));
  return goalplan.slug;
}

for (const [name, own, other] of [["asked", "wp1", "wp2"], ["decided", "wp2", "wp1"]] as const) {
  test("a cycle opened by 0.2.48 keeps its work-phase after a decision was " + name, (t) => {
    const f = nativeFixture(t);
    const slug = upgraded(f, name);
    const d = drive(f);
    assert.equal(d.card().workPhase, own);
    assert.equal(d.go("B", other).code, 1, "the other work-phase is refused");
    if (name === "asked") { d.waits("d-1"); d.decide("d-1"); assert.equal(d.stored(), own, "the answer fixes the record"); }
    assertPhase(d.card().next, "B", own);
    d.ok(d.go("B", own));
    assert.equal(d.stored(), own);
    writeFileSync(join(f.native, "work.txt"), "1\n");
    d.ok(d.go("C", own));
    const testReceiptPath = d.ok(f.cxc(f.native, ["receipt", "test", "--", process.execPath, "--version"])).out.trim().split("\n").at(-1);
    d.ok(d.go("D", own, { testReceiptPath }));
    assert.deepEqual(readGoalplan(f.native, slug)!.workPhases.filter((wp) => wp.status === "done").map((wp) => wp.id), [own]);
  });
}

test("D closes the work-phase of a 0.2.48 cycle that was already in Check", (t) => {
  const f = nativeFixture(t);
  const slug = upgraded(f, "decided");
  const d = drive(f);
  d.ok(d.go("B", "wp2"));
  writeFileSync(join(f.native, "work.txt"), "1\n");
  d.ok(d.go("C", "wp2"));
  const { cycleWorkPhaseId: _, ...without } = JSON.parse(bytes(stateFile(f.native)));
  writeFileSync(stateFile(f.native), JSON.stringify(without));
  const testReceiptPath = d.ok(f.cxc(f.native, ["receipt", "test", "--", process.execPath, "--version"])).out.trim().split("\n").at(-1);
  d.ok(d.go("D", "wp2", { testReceiptPath }));
  assert.deepEqual(readGoalplan(f.native, slug)!.workPhases.filter((wp) => wp.status === "done").map((wp) => wp.id), ["wp2"]);
});

test("without a ledger the cycle's work-phase is asked for, never guessed", (t) => {
  for (const lost of ["missing", "without the P>A row", "left the cycle later"] as const) {
    const f = nativeFixture(t);
    const slug = upgraded(f, "asked");
    if (lost === "missing") rmSync(ledgerFile(f));
    else if (lost === "without the P>A row") writeFileSync(ledgerFile(f), JSON.stringify(UPGRADE.asked.ledger[0]) + "\n");
    else writeFileSync(ledgerFile(f), bytes(ledgerFile(f)) + JSON.stringify({ ts: "2026-12-24T21:00:00.000Z", sessionId: ID, from: "A", to: "P", reason: "cli" }) + "\n");
    const d = drive(f);
    const state = bytes(stateFile(f.native));
    const planFile = join(f.native, ".codexclaw", "goalplans", slug, "goalplan.json");
    const plan = bytes(planFile);
    const card = f.cxc(f.native, ["loop", "status"]);
    assert.equal(card.code, 1, lost);
    assert.match(card.out, /^work-phase: unknown \(wp1 or wp2\)$/m);
    assert.match(card.out, /^next: ask the user which work-phase this cycle is for, then cxc loop cycle-work-phase --work-phase "<wp1 or wp2>"$/m);
    for (const refused of [d.go("B", "wp1"), d.go("B", "wp2"),
      f.cxc(f.native, ["loop", "decide", "--id", "d-1", "--answer", "yes"]),
      f.cxc(f.native, ["loop", "ask", "--id", "d-2", "--question", "more?"])]) {
      assert.equal(refused.code, 1, refused.all);
      assert.match(refused.all, /wp1 or wp2.*Ask the user.*cxc loop cycle-work-phase/s);
    }
    assert.equal(bytes(stateFile(f.native)), state, "nothing written");
    assert.equal(bytes(planFile), plan, "nothing written");
    assert.equal(f.cxc(f.native, ["loop", "cycle-work-phase", "--work-phase", "wp9"]).code, 1);
    assert.equal(d.stored(), null);
    d.ok(f.cxc(f.native, ["loop", "cycle-work-phase", "--work-phase", "wp1"]));
    assert.equal(d.stored(), "wp1");
    assert.equal(f.cxc(f.native, ["loop", "cycle-work-phase", "--work-phase", "wp2"]).code, 1, "a recorded one is not replaced");
    d.waits("d-1");
    d.ok(d.go("B", "wp1"));
  }
});

test("cycle-work-phase refuses outside an open cycle and against the ledger", (t) => {
  const f = nativeFixture(t);
  upgraded(f, "asked");
  const named = (id: string) => f.cxc(f.native, ["loop", "cycle-work-phase", "--work-phase", id]);
  assert.match(named("wp2").all, /wp1/);
  assert.equal(drive(f).stored(), null);
  seedState(f.native, { slug: UPGRADE.asked.goalplan.slug, phase: "P" });
  assert.equal(named("wp1").code, 1);
});

test("both printed forms of a phase command carry the same attestation", () => {
  const json = '{"did":"it\'s done","workPhaseId":"wp1"}';
  const posix = printedPhase("cxc orchestrate C --attest '" + json.replace("'", "'\\''") + "' --cwd \"/a b\"");
  const windows = printedPhase("'" + json.replace("'", "''") + "' | Set-Content -Encoding utf8 x.json, then cxc orchestrate C --attest-file x.json --cwd \"C:\\a b\"");
  assert.deepEqual(posix.attest, windows.attest);
  assert.deepEqual([posix.verb, windows.verb], ["C", "C"]);
});
