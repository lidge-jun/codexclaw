import { computeNextScanRound } from "../src/rescan-coordinator.ts";
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseScanCliArgs, runScanCli, type ScanCliArgs } from "../src/scan-cli.ts";
import { readInterviewEvents, readState } from "../src/state.ts";
import { defaultInterview, evaluateInterviewGate } from "../src/interview.ts";
import { deriveEventId, readQaEvents, recordTypedQa } from "../src/interview-ledger.ts";

/** One interview round: the questions, and the answers by question id. */
function round(cwd: string, sessionId: string, questions: Array<{ id: string; question: string }>, answers: Record<string, string> = {}): void {
  const result = recordTypedQa(cwd, sessionId, questions.map((q) => ({ questionId: q.id, text: q.question })),
    Object.entries(answers).map(([questionId, text]) => ({ questionId, text })));
  assert.equal(result.ok, true);
}

function freshCwd(t: TestContext): string {
  const cwd = mkdtempSync(join(tmpdir(), "codexclaw-scancli-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return cwd;
}

// ── parseScanCliArgs ─────────────────────────────────────────────────────────

test("scan parse: missing --session is an error (no latest-session fallback)", () => {
  const parsed = parseScanCliArgs(["record"], "/tmp");
  assert.ok("error" in parsed);
  assert.match(parsed.error, /--session <id> is required/);
});

test("scan parse: unknown action and unknown argument are errors", () => {
  const badAction = parseScanCliArgs(["evidence"], "/tmp");
  assert.ok("error" in badAction);
  assert.match(badAction.error, /unknown scan action 'evidence'/);

  const noAction = parseScanCliArgs([], "/tmp");
  assert.ok("error" in noAction);
  assert.match(noAction.error, /unknown scan action/);

  const badArg = parseScanCliArgs(["record", "--session", "s1", "--nope"], "/tmp");
  assert.ok("error" in badArg);
  assert.match(badArg.error, /unknown argument '--nope'/);
});

test("scan parse: negative or non-numeric counts are rejected", () => {
  const negContra = parseScanCliArgs(["record", "--session", "s1", "--contradictions", "-1"], "/tmp");
  assert.ok("error" in negContra);
  assert.match(negContra.error, /--contradictions must be a non-negative integer/);

  const negHigh = parseScanCliArgs(["record", "--session", "s1", "--high", "-2"], "/tmp");
  assert.ok("error" in negHigh);
  assert.match(negHigh.error, /--high must be a non-negative integer/);

  const nanContra = parseScanCliArgs(["record", "--session", "s1", "--contradictions", "abc"], "/tmp");
  assert.ok("error" in nanContra);
  assert.match(nanContra.error, /--contradictions must be a non-negative integer/);
});

test("scan parse: well-formed args parse with defaults 0/0 and the given cwd", () => {
  const explicit = parseScanCliArgs(["record", "--session", "s1", "--cwd", "/elsewhere"], "/some/cwd");
  assert.ok(!("error" in explicit));
  assert.equal(explicit.cwd, "/elsewhere");
  const parsed = parseScanCliArgs(["record", "--session", "s1"], "/some/cwd");
  assert.ok(!("error" in parsed));
  assert.deepEqual(parsed, {
    action: "record",
    sessionId: "s1",
    contradictionCount: 0,
    highContradictionCount: 0,
    cwd: "/some/cwd",
  } satisfies ScanCliArgs);
});

// ── runScanCli ───────────────────────────────────────────────────────────────

function record(cwd: string, sessionId: string, contradictions = 0, high = 0) {
  const parsed = parseScanCliArgs(
    ["record", "--session", sessionId, "--contradictions", String(contradictions), "--high", String(high)],
    cwd,
  );
  assert.ok(!("error" in parsed), "args must parse");
  return runScanCli(parsed);
}

test("scan rounds advance the tracker, gate and durable ledger together", (t) => {
  const cwd = freshCwd(t);
  const session = "s-ledger";
  assert.equal(readState(cwd, session).interview, null);
  const before = evaluateInterviewGate(null);
  assert.equal(before.scanRan, false);
  assert.ok(before.warnings.some((w) => /no contradiction scan/.test(w)));
  for (const roundId of [1, 2]) {
    const r = record(cwd, session, roundId + 1, roundId === 1 ? 1 : 0);
    assert.equal(r.code, 0, r.output);
    const tracker = readState(cwd, session).interview;
    assert.equal(tracker?.scanRounds, roundId);
    assert.equal(tracker?.lastScanRoundId, roundId);
    const gate = evaluateInterviewGate(tracker);
    assert.equal(gate.scanRan, true);
    assert.ok(!gate.warnings.some((w) => /no contradiction scan/.test(w)));
  }
  const raw = readFileSync(join(cwd, ".codexclaw", "interviews", session + ".jsonl"), "utf8");
  assert.deepEqual(raw.trim().split("\n").map(line => JSON.parse(line).event), ["scan_completed", "scan_completed"]);
  assert.deepEqual(readInterviewEvents(cwd, session).map(e =>
    [e.sessionId, e.roundId, e.contradictionCount, e.highContradictionCount]), [[session, 1, 2, 1], [session, 2, 3, 0]]);
});

function run(cwd: string, argv: string[]): { output: string; code: number } {
  const parsed = parseScanCliArgs(argv, cwd);
  assert.ok(!("error" in parsed), "error" in parsed ? parsed.error : "");
  return runScanCli(parsed as ScanCliArgs);
}

test("scan parse: dimension flags validate fail-closed", () => {
  const bad = [
    [["record", "--session", "s", "--dim", "nope=high"], /unknown dimension 'nope'/],
    [["record", "--session", "s", "--dim", "goal=enormous"], /invalid level 'enormous'/],
    [["record", "--session", "s", "--dim", "goal"], /--dim expects/],
    [["record", "--session", "s", "--confidence", "goal=7"], /within \[0,1\]/],
    [["record", "--session", "s", "--confidence", "goal=abc"], /within \[0,1\]/],
    [["record", "--session", "s", "--known", "goal="], /must not be empty/],
    [["record", "--session", "s", "--map", "q1=bogus"], /unknown dimension 'bogus'/],
  ] as const;
  for (const [argv, re] of bad) {
    const parsed = parseScanCliArgs([...argv], "/tmp");
    assert.ok("error" in parsed, `expected an error for ${argv.join(" ")}`);
    assert.match(parsed.error, re);
  }
});

test("scan record: --dim promotes only the named dimension", (t) => {
  const cwd = freshCwd(t);
  run(cwd, ["record", "--session", "s-dim", "--dim", "goal=high"]);
  const dims = readState(cwd, "s-dim").interview?.dimensions;
  assert.equal(dims?.goal.level, "high");
  assert.equal(dims?.constraint.level, "low");
  assert.equal(dims?.success.level, "low");
  assert.equal(dims?.ontology.level, "low");
});

test("scan record: --known/--unknown accumulate and survive a value containing = and :", (t) => {
  const cwd = freshCwd(t);
  const tricky = "endpoint=https://x/y?a=b:c";
  run(cwd, ["record", "--session", "s-acc", "--known", `goal=${tricky}`]);
  run(cwd, ["record", "--session", "s-acc", "--known", "goal=second fact", "--unknown", "success=how do we measure it"]);
  const dims = readState(cwd, "s-acc").interview?.dimensions;
  assert.deepEqual(dims?.goal.known, [tricky, "second fact"], "first-= split must preserve the value verbatim");
  assert.deepEqual(dims?.success.unknown, ["how do we measure it"]);
});

test("scan record: --derive folds RECORDED ANSWERS into dimensions (the WP2->WP3 seam)", (t) => {
  const cwd = freshCwd(t);
  // Only q_goal is answered; q_success stays open.
  round(cwd, "s-derive", [
    { id: "q_goal", question: "What is the core outcome?" },
    { id: "q_success", question: "How will we verify it?" },
  ], { q_goal: "ship the reader" });

  run(cwd, [
    "record", "--session", "s-derive", "--derive",
    "--map", "q_goal=goal",
    "--map", "q_success=success",
  ]);

  const dims = readState(cwd, "s-derive").interview?.dimensions;
  // The answer the user actually gave is now interview state.
  assert.deepEqual(dims?.goal.known, ["ship the reader"]);
  assert.equal(dims?.goal.level, "high", "answered with no open gap -> high");
  // The unanswered question is an explicit open gap, not silence.
  assert.deepEqual(dims?.success.unknown, ["How will we verify it?"]);
  assert.equal(dims?.success.level, "mid", "asked but unanswered -> mid");
  // Unmapped dimensions are never guessed at.
  assert.equal(dims?.ontology.level, "low");
  assert.deepEqual(dims?.ontology.known, []);
});

test("scan record: --derive never hands out max, and an explicit --dim wins", (t) => {
  const cwd = freshCwd(t);
  round(cwd, "s-max", [{ id: "q1", question: "Q?" }], { q1: "A" });
  run(cwd, ["record", "--session", "s-max", "--derive", "--map", "q1=goal"]);
  // "max" satisfies readiness with no ledger backing, so a heuristic must never
  // grant it. Derivation tops out at "high", which the I->P gate then checks
  // against the answer ledger (interview.test.ts).
  assert.equal(readState(cwd, "s-max").interview?.dimensions.goal.level, "high");

  // Nor can an operator flag grant it: that would be readiness with no evidence
  // and no attestation.
  const denied = parseScanCliArgs(["record", "--session", "s-max", "--dim", "goal=max"], cwd);
  assert.ok("error" in denied);

  // A lower explicit level still overrides derivation.
  run(cwd, ["record", "--session", "s-max", "--derive", "--map", "q1=goal", "--dim", "goal=mid"]);
  assert.equal(readState(cwd, "s-max").interview?.dimensions.goal.level, "mid", "explicit assertion wins over derivation");
});

test("scan record: no dimension flags leaves the tracker exactly as before", (t) => {
  const cwd = freshCwd(t);
  record(cwd, "s-noop");
  const tracker = readState(cwd, "s-noop").interview;
  for (const d of ["goal", "constraint", "success", "ontology"] as const) {
    assert.equal(tracker?.dimensions[d].level, "low");
    assert.deepEqual(tracker?.dimensions[d].known, []);
    assert.deepEqual(tracker?.dimensions[d].unknown, []);
    assert.equal(tracker?.dimensions[d].confidence, 0);
  }
  // The both-counters contract is untouched by the new code path.
  assert.equal(tracker?.scanRounds, 1);
  assert.equal(tracker?.lastScanRoundId, 1);
});

// ── WP3 audit round 2 remediation ────────────────────────────────────────────

test("scan record: a prototype-named questionId cannot crash the derivation", (t) => {
  const cwd = freshCwd(t);
  // No id filter is applied, so a caller can legitimately pass these. On a plain object literal `map["toString"]` resolves to an inherited
  // function, defeating the unmapped-skip and throwing mid-write -- which left
  // a scan_completed ledger row with no matching state write (counter drift).
  round(cwd, "s-proto", [
    { id: "toString", question: "hostile id?" },
    { id: "hasOwnProperty", question: "another?" },
    { id: "q_real", question: "legit?" },
  ], { q_real: "fine" });
  const res = run(cwd, ["record", "--session", "s-proto", "--derive", "--map", "q_real=goal"]);
  assert.equal(res.code, 0, res.output);
  const tracker = readState(cwd, "s-proto").interview;
  assert.deepEqual(tracker?.dimensions.goal.known, ["fine"]);
  // The both-counters contract must survive a hostile id.
  assert.equal(tracker?.scanRounds, 1);
  assert.equal(tracker?.lastScanRoundId, 1);
});

test("scan parse: --dim cannot grant max (that bypasses the attested I->P override)", () => {
  const parsed = parseScanCliArgs(["record", "--session", "s", "--dim", "goal=max"], "/tmp");
  assert.ok("error" in parsed);
  assert.match(parsed.error, /cannot set 'max'/);
  assert.match(parsed.error, /override.*true/, "the error must name the sanctioned path");
  // The other three levels stay available.
  for (const lvl of ["low", "mid", "high"]) {
    assert.ok(!("error" in parseScanCliArgs(["record", "--session", "s", "--dim", `goal=${lvl}`], "/tmp")));
  }
});

test("scan parse: --confidence rejects a numeric prefix like 0.5abc", () => {
  for (const bad of ["0.5abc", "abc", "", " ", "1.5", "-0.1"]) {
    const parsed = parseScanCliArgs(["record", "--session", "s", "--confidence", `goal=${bad}`], "/tmp");
    assert.ok("error" in parsed, `expected rejection for '${bad}'`);
  }
  assert.ok(!("error" in parseScanCliArgs(["record", "--session", "s", "--confidence", "goal=0.5"], "/tmp")));
});

test("scan record: answering a question retires its own gap", (t) => {
  const cwd = freshCwd(t);
  round(cwd, "s-retire", [{ id: "q1", question: "What is the goal?" }]);
  run(cwd, ["record", "--session", "s-retire", "--derive", "--map", "q1=goal"]);
  let goal = readState(cwd, "s-retire").interview?.dimensions.goal;
  assert.deepEqual(goal?.unknown, ["What is the goal?"], "asked but unanswered is an open gap");
  assert.equal(goal?.level, "mid");

  // Same question, now answered in a later turn.
  round(cwd, "s-retire", [{ id: "q1", question: "What is the goal?" }], { q1: "ship it" });
  run(cwd, ["record", "--session", "s-retire", "--derive", "--map", "q1=goal"]);
  goal = readState(cwd, "s-retire").interview?.dimensions.goal;
  assert.deepEqual(goal?.known, ["ship it"]);
  assert.deepEqual(goal?.unknown, [], "a resolved gap must not stay listed");
  assert.equal(goal?.level, "high", "no open gap -> high");
});

test("scan record: answers to the same id across turns accumulate", (t) => {
  const cwd = freshCwd(t);
  for (const answer of ["first", "second"]) round(cwd, "s-merge", [{ id: "q1", question: "Q?" }], { q1: answer });
  run(cwd, ["record", "--session", "s-merge", "--derive", "--map", "q1=goal"]);
  assert.deepEqual(readState(cwd, "s-merge").interview?.dimensions.goal.known, ["first", "second"]);
});

test("scan record: re-deriving is idempotent past the array cap", (t) => {
  const cwd = freshCwd(t);
  const questions = Array.from({ length: 60 }, (_, i) => ({ id: `q${i}`, question: `Q${i}?` }));
  round(cwd, "s-cap", questions, Object.fromEntries(questions.map((q, i) => [q.id, `fact-${i}`])));
  const argv = ["record", "--session", "s-cap", "--derive", ...questions.flatMap((q) => ["--map", `${q.id}=goal`])];
  run(cwd, argv);
  const pass1 = readState(cwd, "s-cap").interview?.dimensions.goal.known ?? [];
  run(cwd, argv);
  const pass2 = readState(cwd, "s-cap").interview?.dimensions.goal.known ?? [];
  assert.equal(pass1.length, 50, "capped at MAX_TRACKER_ARRAY");
  assert.deepEqual(pass2, pass1, "a no-op re-derive must reach a fixed point, not rotate the window");
  assert.equal(pass1[0], "fact-0", "keep-first: the earliest answers are the foundational ones");
});

test("scan record: --known alone still moves the level off low", (t) => {
  const cwd = freshCwd(t);
  run(cwd, ["record", "--session", "s-manual", "--known", "goal=a foundational fact"]);
  const goal = readState(cwd, "s-manual").interview?.dimensions.goal;
  assert.deepEqual(goal?.known, ["a foundational fact"]);
  assert.equal(goal?.level, "high", "a dimension holding a fact cannot claim nothing is known");
});

test("scan record: a --dim assertion survives later unrelated scans", (t) => {
  const cwd = freshCwd(t);
  run(cwd, ["record", "--session", "s-persist", "--dim", "goal=high", "--dim", "constraint=mid"]);
  let dims = readState(cwd, "s-persist").interview?.dimensions;
  assert.equal(dims?.goal.level, "high");
  assert.equal(dims?.constraint.level, "mid");

  // A routine scan round -- the command's original purpose -- must not wipe an
  // operator assertion just because it recomputes coverage.
  run(cwd, ["record", "--session", "s-persist", "--contradictions", "2", "--high", "1"]);
  dims = readState(cwd, "s-persist").interview?.dimensions;
  assert.equal(dims?.goal.level, "high", "an untouched dimension keeps its asserted level");
  assert.equal(dims?.constraint.level, "mid");

  // Touching a DIFFERENT dimension must also leave the assertions alone.
  run(cwd, ["record", "--session", "s-persist", "--known", "ontology=an entity"]);
  dims = readState(cwd, "s-persist").interview?.dimensions;
  assert.equal(dims?.goal.level, "high");
  assert.equal(dims?.ontology.level, "high", "the touched dimension is recomputed");
});

test("scan record: --derive without --map warns instead of reporting a silent no-op", (t) => {
  const cwd = freshCwd(t);
  round(cwd, "s-warn", [{ id: "q1", question: "Q?" }], { q1: "A" });
  // Every question is skipped when unmapped, so this writes an empty tracker.
  // Exiting 0 with no signal is the original blank-slate bug wearing a passing
  // command; the operator has to be told.
  const noMap = run(cwd, ["record", "--session", "s-warn", "--derive"]);
  assert.equal(noMap.code, 0);
  assert.match(noMap.output, /derived=0/);
  assert.match(noMap.output, /WARNING: no --map given/);

  // A map that matches nothing is a different mistake and says so.
  const wrongMap = run(cwd, ["record", "--session", "s-warn", "--derive", "--map", "nonexistent=goal"]);
  assert.match(wrongMap.output, /WARNING: nothing matched/);

  // A correct map stays quiet.
  const ok = run(cwd, ["record", "--session", "s-warn", "--derive", "--map", "q1=goal"]);
  assert.match(ok.output, /derived=1/);
  assert.doesNotMatch(ok.output, /WARNING/);
});

// ── typed questions and answers (no hook) ────────────────────────────────────

test("scan parse: --asked and --answer need an id and text, and keep = in the text", () => {
  for (const flag of ["--asked", "--answer"]) {
    for (const value of ["noseparator", "=text", "q1=", "q1=  "]) {
      assert.ok("error" in parseScanCliArgs(["record", "--session", "s", flag, value], "/tmp"), flag + " " + value);
    }
  }
  const parsed = parseScanCliArgs(["record", "--session", "s", "--asked", "q1=a=b?"], "/tmp");
  assert.ok(!("error" in parsed));
  assert.deepEqual(parsed.asked, [{ questionId: "q1", text: "a=b?" }]);
});

test("scan record: an async question stays an open gap until its answer arrives", (t) => {
  const cwd = freshCwd(t);
  const goal = () => readState(cwd, "s-async").interview?.dimensions.goal;
  assert.equal(run(cwd, ["record", "--session", "s-async", "--asked", "fmt=Which export format?", "--derive", "--map", "fmt=goal"]).code, 0);
  assert.equal(goal()?.level, "mid");
  assert.deepEqual(goal()?.unknown, ["Which export format?"]);

  const answered = run(cwd, ["record", "--session", "s-async", "--answer", "fmt=CSV", "--derive", "--map", "fmt=goal"]);
  assert.match(answered.output, /^answer: cli-[0-9a-f]{12}:fmt:answer_recorded$/m);
  assert.equal(goal()?.level, "high");
  assert.deepEqual(goal()?.unknown, []);
});

test("scan record: an answer without its question is refused and nothing is written", (t) => {
  const cwd = freshCwd(t);
  const res = run(cwd, ["record", "--session", "s-orphan", "--answer", "fmt=CSV"]);
  assert.equal(res.code, 1);
  assert.match(res.output, /no such question; add --asked fmt=/);
  assert.equal(existsSync(join(cwd, ".codexclaw", "interviews")), false);
  assert.equal(existsSync(join(cwd, ".codexclaw", "sessions")), false);
});

test("scan record: repeating a command adds no Q/A row, a corrected answer adds one", (t) => {
  const cwd = freshCwd(t);
  const argv = ["record", "--session", "s-rep", "--asked", "fmt=Which?", "--answer", "fmt=CSV"];
  run(cwd, argv);
  run(cwd, argv);
  assert.equal(readQaEvents(cwd, "s-rep").length, 2);
  run(cwd, ["record", "--session", "s-rep", "--answer", "fmt=JSON"]);
  assert.deepEqual(readQaEvents(cwd, "s-rep").flatMap((e) => e.answers ?? []), ["CSV", "JSON"]);
});

test("scan record: state mode none refuses to record instead of dropping the answer", (t) => {
  const cwd = freshCwd(t);
  const previous = process.env.CODEXCLAW_STATE_MODE;
  process.env.CODEXCLAW_STATE_MODE = "none";
  try {
    const res = run(cwd, ["record", "--session", "s-none", "--asked", "fmt=Which?"]);
    assert.equal(res.code, 1, res.output);
  } finally {
    if (previous === undefined) delete process.env.CODEXCLAW_STATE_MODE; else process.env.CODEXCLAW_STATE_MODE = previous;
  }
});

test("computeNextScanRound: scanRounds+1, ignores roundId/lastScanRoundId, missing->1", () => {
  const t = defaultInterview(0);
  assert.equal(computeNextScanRound(t), 1); // scanRounds 0 -> 1
  t.scanRounds = 3;
  t.roundId = 99;
  t.lastScanRoundId = 50;
  assert.equal(computeNextScanRound(t), 4); // derived from scanRounds only
  assert.equal(computeNextScanRound(null), 1);
  // malformed scanRounds -> treated as 0
  const bad = defaultInterview(0);
  (bad as unknown as { scanRounds: unknown }).scanRounds = "x";
  assert.equal(computeNextScanRound(bad), 1);
});

const asked = [
  { questionId: "q_scope", text: "How wide should the rescan be?" },
  { questionId: "q_chat", text: "Remove or keep chat-search?" },
];

test("questions and answers become one event each, and repeating them adds nothing", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-iledger-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const answers = [{ questionId: "q_scope", text: "adaptive 1-N" }];
  assert.equal(recordTypedQa(cwd, "s", asked, answers).ok, true);
  const first = readQaEvents(cwd, "s");
  assert.deepEqual(first.map((e) => [e.event, e.questionId, e.question ?? e.answers]), [
    ["question_asked", "q_scope", "How wide should the rescan be?"],
    ["question_asked", "q_chat", "Remove or keep chat-search?"],
    ["answer_recorded", "q_scope", ["adaptive 1-N"]],
  ]);
  assert.equal(recordTypedQa(cwd, "s", asked, answers).ok, true);
  assert.deepEqual(readQaEvents(cwd, "s"), first);
  appendFileSync(join(cwd, ".codexclaw", "interviews", "s.jsonl"), '{ not json\n[]\n5\nnull\n{"event":"answer_recorded"}\n');
  assert.deepEqual(readQaEvents(cwd, "s"), first);
});

test("deriveEventId is stable + distinct per kind", () => {
  assert.equal(deriveEventId("t1", "q", "question_asked"), "t1:q:question_asked");
  assert.notEqual(deriveEventId("t1", "q", "question_asked"), deriveEventId("t1", "q", "answer_recorded"));
});
