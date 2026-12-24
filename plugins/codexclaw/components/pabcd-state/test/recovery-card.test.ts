/** cxc loop status: one test per kind of next step. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { quotePath, withCwd } from "../src/cwd-flag.ts";
import { buildGoalplan, writeGoalplan, type Goalplan } from "../src/goalplan.ts";
import { recordObjectiveMetric, writeObjectiveKind } from "../src/metrics.ts";
import { recoveryCard } from "../src/recovery-card.ts";
import { readState, statePath, type State } from "../src/state.ts";
import { ID, nativeFixture, seedState, type Fixture } from "./native-fixture.ts";

const CLI = fileURLToPath(new URL("../src/cli.ts", import.meta.url));

function snapshot(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) Object.assign(out, snapshot(path));
    else out[path] = readFileSync(path, "base64");
  }
  return out;
}

/** The card with and without --cwd: read-only, silent about update_goal, and --cwd on every command. */
function card(f: Fixture, platform: NodeJS.Platform = "linux") {
  const before = snapshot(f.native);
  const input = { cwd: f.native, sessionId: ID, env: f.env, platform };
  const plain = recoveryCard(input);
  const carried = recoveryCard({ ...input, cwdFlag: f.native });
  assert.deepEqual(snapshot(f.native), before, "status writes nothing");
  assert.doesNotMatch(plain.output, /update_goal/);
  assert.equal(carried.code, plain.code);
  const next = (text: string) => /^next: (.*)$/m.exec(text)?.[1] ?? "";
  const count = (text: string, part: string) => text.split(part).length - 1;
  const commands = count(next(carried.output), "cxc orchestrate ") + count(next(carried.output), "cxc loop ") + count(next(carried.output), "cxc receipt ");
  assert.equal(count(next(carried.output), "--cwd " + quotePath(f.native, platform)), commands, next(carried.output));
  return { ...plain, next: next(plain.output) };
}
function bound(f: Fixture, edit: (plan: Goalplan) => void = () => {}, state: Partial<State> = {}): Goalplan {
  const plan = buildGoalplan({ objective: "card", criteria: [{ scenario: "one" }] });
  plan.workPhases = [{ id: "wp1", title: "first", status: "pending", tasks: [], criteriaIds: [] }];
  edit(plan);
  writeGoalplan(f.native, plan);
  seedState(f.native, { slug: plan.slug, ...state });
  return plan;
}
const decision = { id: "d-1", question: "Which format?", status: "open" as const, askedAt: "2026-12-24T00:00:00.000Z" };

test("no state, and IDLE without a plan, lead to loop init", (t) => {
  const f = nativeFixture(t);
  for (const seed of [() => {}, () => seedState(f.native)]) {
    seed();
    const c = card(f);
    assert.equal(c.code, 0);
    assert.equal(c.next, 'cxc loop init --objective "<goal objective>"');
    assert.match(c.output, new RegExp("^LOOP STATUS session=" + ID + " slug=none$", "m"));
  }
});

test("corrupt state is reported apart from missing state", (t) => {
  const f = nativeFixture(t);
  mkdirSync(join(f.native, ".codexclaw", "sessions"), { recursive: true });
  writeFileSync(statePath(f.native, ID), "{");
  const c = card(f);
  assert.equal(c.code, 1);
  assert.equal(c.next, "restore " + statePath(f.native, ID) + "; do not reset it");
  assert.match(c.output, /^problem: /m);
  // The entry point reaches the card as well.
  assert.match(f.cxc(f.native, ["loop", "status"]).out, /do not reset it/);
});

test("a missing or malformed plan and broken references name the plan file", (t) => {
  const f = nativeFixture(t);
  seedState(f.native, { slug: "gone" });
  assert.deepEqual([card(f).code, card(f).next], [1, "restore .codexclaw/goalplans/gone/goalplan.json"]);
  bound(f, (p) => { p.workPhases[0].dependsOn = ["nope"]; });
  const c = card(f);
  assert.equal(c.code, 1);
  assert.equal(c.next, "repair .codexclaw/goalplans/card/goalplan.json, then cxc loop validate");
  assert.match(c.output, /^problem: .*nope/m);
});

test("a half-finished D close repeats the D command for the recorded work-phase", (t) => {
  const f = nativeFixture(t);
  bound(f, (p) => { p.workPhases[0].status = "done"; p.workPhases.push({ id: "wp2", title: "second", status: "in_progress", tasks: [], criteriaIds: [] }); },
    { checkEpoch: "c-9", dcloseRecovery: { sessionId: ID, checkEpoch: "c-9", closedWorkPhaseId: "wp1", nextWorkPhaseId: "wp2" } });
  const c = card(f);
  assert.match(c.next, /^cxc orchestrate D .*"workPhaseId":"wp1"/);
});

test("each open phase prints its own command, bound and unbound", (t) => {
  const f = nativeFixture(t);
  const expected = { P: /^cxc orchestrate A .*"planUnit".*"research":\{"size":"skip\|standard\|deep"/, A: /^cxc orchestrate B .*"auditVerdict"/, B: /^cxc orchestrate C /,
    C: /^cxc receipt test -- <check command>, then cxc orchestrate D .*"testReceiptPath":"[^"<]*test-receipt\.json"/ } as const;
  for (const [phase, next] of Object.entries(expected) as Array<[keyof typeof expected, RegExp]>) {
    bound(f, () => {}, { phase });
    const c = card(f);
    assert.equal(c.code, 0);
    assert.match(c.next, next);
    assert.match(c.next, /"workPhaseId":"wp1"/);
    seedState(f.native, { phase });
    const unbound = card(f);
    assert.match(unbound.output, /slug=none/);
    assert.doesNotMatch(unbound.next, /workPhaseId|testReceiptPath|receipt test/);
  }
  seedState(f.native, { phase: "I" });
  assert.equal(card(f).next, "finish the interview, then cxc orchestrate P");
});

test("IDLE follows the plan: empty, ready, criteria open, complete", (t) => {
  const f = nativeFixture(t);
  bound(f, (p) => { p.workPhases = []; p.criteria = []; });
  assert.match(card(f).next, /^cxc loop add-criterion .* and cxc loop add-work-phase /);
  bound(f);
  assert.equal(card(f).next, "cxc orchestrate P");
  bound(f, (p) => { p.workPhases[0].status = "done"; });
  assert.equal(card(f).next, 'cxc loop meet-criterion --id c-1 --evidence "<proof>", or add a work-phase');
  bound(f, (p) => { p.workPhases[0].status = "done"; p.criteria[0] = { ...p.criteria[0], status: "met", capturedEvidence: "yes" }; });
  const c = card(f);
  assert.equal(c.next, "cxc loop finish");
  assert.match(c.output, /^unmet: none of 1$/m);
});

test("waiting on the user is visible, and so is a criterion nobody linked", (t) => {
  const f = nativeFixture(t);
  const wait = (linked: boolean) => bound(f, (p) => {
    p.decisions = [decision];
    p.workPhases[0].awaitsDecision = ["d-1"];
    p.workPhases[0].criteriaIds = linked ? ["c-1"] : [];
  });
  wait(true);
  let c = card(f);
  assert.match(c.output, /^waiting on you: d-1 \(Which format\?\)$/m);
  assert.equal(c.next, 'wait for the user\'s reply, then cxc loop decide --id d-1 --answer "<reply>"');
  assert.equal(f.cxc(f.native, ["loop", "decide", "--id", "d-1", "--answer", "CSV"]).code, 0);
  c = card(f);
  assert.equal(c.next, "cxc orchestrate P");
  assert.doesNotMatch(c.output, /waiting on you/);
  wait(false);
  assert.equal(card(f).next, "cxc loop link-criterion --work-phase wp1 --criterion c-1, or do the work c-1 needs");
});

test("a plan where nothing can run reports the reasons", (t) => {
  const f = nativeFixture(t);
  bound(f, (p) => { p.workPhases[0].status = "blocked"; p.workPhases[0].blockedReason = "vendor outage"; });
  const c = card(f);
  assert.equal(c.code, 1);
  assert.match(c.output, /^problem: .*vendor outage/m);
  assert.match(c.next, /^repair the plan/);
});

test("a finished plan that still fails its checks never offers finish as done", (t) => {
  const f = nativeFixture(t);
  bound(f, (p) => { p.workPhases[0].status = "done"; p.criteria[0] = { ...p.criteria[0], status: "met", capturedEvidence: null }; });
  const c = card(f);
  assert.equal(c.code, 1);
  assert.match(c.output, /^problem: .*no captured evidence/m);
});

test("lists stop at five entries and long text is cut", (t) => {
  const f = nativeFixture(t);
  bound(f, (p) => {
    p.criteria = Array.from({ length: 7 }, (_, i) => ({ ...p.criteria[0], id: "c-" + (i + 1), scenario: "x".repeat(200) }));
    p.workPhases[0].status = "in_progress";
    p.workPhases[0].tasks = Array.from({ length: 6 }, (_, i) => ({ id: "t" + (i + 1), title: "task", status: "pending" as const }));
  }, { phase: "B" });
  const c = card(f);
  const unmet = /^unmet: 7 of 7: (.*)$/m.exec(c.output)![1];
  assert.match(unmet, /c-5 \(x{79}…\); \+2 more$/);
  assert.doesNotMatch(unmet, /c-6/);
  assert.match(c.output, /^open tasks: t1 .*t5 \(task\); \+1 more$/m);
});

test("a flat maximize metric adds the plateau line", (t) => {
  const f = nativeFixture(t);
  bound(f, () => {}, { phase: "B" });
  assert.doesNotMatch(card(f).output, /plateau/);
  writeObjectiveKind(f.native, ID, "maximize");
  for (const value of [7, 7]) recordObjectiveMetric(f.native, { sessionId: ID, metricName: "score", value, source: "operator-entered" });
  assert.match(card(f).output, /^plateau: score 7 -> 7; re-plan with at least two different approaches$/m);
});

test("Windows gets the attest-file form, written where --cwd resolves it", (t) => {
  const f = nativeFixture(t);
  bound(f, () => {}, { phase: "B" });
  assert.match(card(f, "win32").next, /^'\{.*\}' \| Set-Content -Encoding utf8 \.codexclaw\/attest\.json, then cxc orchestrate C --attest-file \.codexclaw\/attest\.json$/);
  const carried = recoveryCard({ cwd: f.native, cwdFlag: "C:\\my repo", sessionId: ID, env: f.env, platform: "win32" }).output;
  assert.ok(carried.includes('Set-Content -Encoding utf8 "C:\\my repo/.codexclaw/attest.json", then cxc orchestrate C --attest-file .codexclaw/attest.json --cwd "C:\\my repo"'), carried);
});

test("a plain terminal gets --session in the printed command", (t) => {
  const f = nativeFixture(t);
  bound(f);
  const c = recoveryCard({ cwd: f.native, sessionId: ID, env: {} });
  assert.match(c.output, new RegExp("^next: cxc orchestrate P --session " + ID + "$", "m"));
});

test("--cwd goes before a receipt command's bare --, and odd paths are quoted", () => {
  assert.equal(withCwd("cxc receipt test -- npm test -- --x", "/a b", "linux"), 'cxc receipt test --cwd "/a b" -- npm test -- --x');
  assert.equal(withCwd("cxc loop status", undefined, "linux"), "cxc loop status");
  assert.equal(quotePath("/a$b", "linux"), "'/a$b'");
  assert.equal(quotePath("C:\\a b", "win32"), '"C:\\a b"');
  assert.equal(quotePath("C:\\it's $5", "win32"), "'C:\\it''s $5'", "PowerShell expands $ inside double quotes");
  assert.equal(quotePath("/it's $5", "linux"), "'/it'\\''s $5'");
});

test("the printed commands run as printed, from another directory and through a path with a space", {
  skip: process.platform === "win32" ? "POSIX shell" : false,
}, (t) => {
  const f = nativeFixture(t);
  // The loop lives in "feature x"; every command runs from the native directory.
  const plan = buildGoalplan({ objective: "printed", criteria: [{ scenario: "it runs" }] });
  plan.workPhases = [{ id: "wp1", title: "it's the only one", status: "pending", tasks: [], criteriaIds: [] }];
  writeGoalplan(f.linked, plan);
  seedState(f.linked, { slug: plan.slug });
  const bin = join(f.root, "bin");
  mkdirSync(bin);
  writeFileSync(join(bin, "cxc"), '#!/bin/sh\nexec "' + process.execPath + '" --no-warnings "' + CLI + '" "$@"\n');
  chmodSync(join(bin, "cxc"), 0o755);
  const shell = (command: string) => {
    const r = spawnSync("sh", ["-c", command], { cwd: f.native, env: { ...f.env, PATH: bin + delimiter + process.env.PATH }, encoding: "utf8" });
    assert.equal(r.status, 0, command + "\n" + r.stdout + r.stderr);
    return r.stdout;
  };
  const next = () => /^next: (.*)$/m.exec(shell('cxc loop status --cwd "' + f.linked + '"'))![1];

  shell(next());
  assert.equal(readState(f.linked, ID).phase, "P");
  mkdirSync(join(f.linked, "devlog", "_plan", "261224_x"), { recursive: true });
  writeFileSync(join(f.linked, "devlog", "_plan", "261224_x", "000_plan.md"), "# plan\n");
  shell(next().replace("YYMMDD_slug", "261224_x").replace("skip|standard|deep", "skip").replace("<skip only>", "one local step, no outside facts"));
  shell(next().replace("<reviewer verdict tail>", "VERDICT: PASS").replace("pass|near-pass", "pass"));
  writeFileSync(join(f.linked, "work.txt"), "done\n");
  shell(next());
  assert.equal(readState(f.linked, ID).phase, "C");
  const [receipt, close] = next().split(", then ");
  shell(receipt.replace("<check command>", "true"));
  shell(close.replace("<test tail>", "ok"));
  assert.equal(readState(f.linked, ID).phase, "IDLE");
  shell(next().split(", or ")[0].replace("<proof>", "it ran"));
  assert.match(shell(next()), /^LOOP DONE /);
});

test("a plan without a live work-phase asks for one, and one without a criterion asks for that", (t) => {
  const f = nativeFixture(t);
  for (const status of ["met", "open"] as const) {
    bound(f, (p) => { p.workPhases = []; p.criteria[0] = { ...p.criteria[0], status, capturedEvidence: status === "met" ? "yes" : null }; });
    const c = card(f);
    assert.equal(c.code, 0);
    assert.equal(c.next, 'cxc loop add-work-phase --id wp1 --title "<title>"', status);
  }
  bound(f, (p) => { p.workPhases[0].status = "done"; p.criteria = []; });
  assert.equal(card(f).next, 'cxc loop add-criterion --criterion "<observable result>"');
});

test("a schema 2 plan that cannot finish is reported before more work goes into it", (t) => {
  const f = nativeFixture(t);
  bound(f, (p) => { p.schemaVersion = 2; });
  const c = card(f);
  assert.equal(c.code, 1);
  assert.match(c.output, /^problem: .*schemaVersion 2/m);
  assert.equal(c.next, 'cxc loop init --objective "<goal objective>" --supersede "<reason>"');
});

test("a deleted bound source worktree is restored by the printed command", {
  skip: process.platform === "win32" ? "POSIX shell" : false,
}, (t) => {
  const f = nativeFixture(t);
  assert.equal(f.cxc(f.native, ["session", "source", f.linked]).code, 0);
  for (const [phase, slugged] of [["IDLE", true], ["B", true], ["P", false]] as const) {
    if (slugged) bound(f, () => {}, { phase, boundSourceRoot: f.linked });
    else seedState(f.native, { phase, boundSourceRoot: f.linked });
    assert.doesNotMatch(card(f).next, /worktree add/, "baseline " + phase);
    rmSync(f.linked, { recursive: true, force: true });
    const c = card(f);
    assert.equal(c.code, 1, phase);
    assert.match(c.output, /^problem: the bound source worktree .* is gone/m);
    assert.doesNotMatch(c.next, /cxc orchestrate/);
    const restore = /^(git .*), then cxc loop status$/.exec(c.next)?.[1] ?? "";
    const run = spawnSync("sh", ["-c", restore], { cwd: f.home, encoding: "utf8" });
    assert.equal(run.status, 0, c.next + "\n" + run.stderr);
    assert.doesNotMatch(card(f).output, /worktree add/, "restored " + phase);
  }
});

test("a lost source binding names the command that restores it", (t) => {
  const f = nativeFixture(t);
  assert.equal(f.cxc(f.native, ["session", "source", f.linked]).code, 0);
  bound(f, () => {}, { boundSourceRoot: f.linked });
  rmSync(join(f.native, ".codexclaw", "sources"), { recursive: true });
  const c = card(f);
  assert.equal(c.code, 1);
  assert.ok(c.next.includes('cxc session source "' + f.linked + '"'), c.next);
  assert.equal(f.cxc(f.native, ["session", "source", f.linked]).code, 0);
  assert.equal(card(f).next, "cxc orchestrate P");
});
