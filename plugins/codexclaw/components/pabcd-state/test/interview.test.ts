import {
  triageContradiction,
  autoResolveToAssumption,
  AUTO_RESOLVE_RHYTHM_LIMIT,
} from "../src/triage.ts";
import type { Contradiction } from "../src/interview.ts";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseScanCliArgs, runScanCli } from "../src/scan-cli.ts";
import { dimensionsBackedByAnswers } from "../src/interview-ledger.ts";
import { readState, writeState, defaultState } from "../src/state.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DIMENSIONS,
  MAX_TRACKER_ARRAY,
  defaultInterview,
  reconstructInterview,
  isInterviewReady,
  evaluateInterviewGate,
  type InterviewTracker,
} from "../src/interview.ts";

function readyTracker(): InterviewTracker {
  const t = defaultInterview("r1");
  for (const d of DIMENSIONS) t.dimensions[d] = { level: "max", known: ["x"], unknown: [], confidence: 1 };
  // 131/D2': readiness now also requires scan-evidence (a contradiction scan ran).
  t.scanRounds = 1;
  t.lastScanRoundId = 1;
  return t;
}

test("DIMENSIONS are the four IPABCD interview axes in order", () => {
  assert.deepEqual([...DIMENSIONS], ["goal", "constraint", "success", "ontology"]);
});

test("defaultInterview is not ready (all dimensions low)", () => {
  assert.equal(isInterviewReady(defaultInterview()), false);
});

test("isInterviewReady: high or max, no contradictions, recorded assumptions", () => {
  const t = readyTracker();
  assert.equal(isInterviewReady(t), true);
  t.dimensions.goal.level = "high";
  assert.equal(isInterviewReady(t), true, "a derived level satisfies the shape check");
  // Anything below "high" still means open gaps, and still blocks.
  t.dimensions.goal.level = "mid";
  assert.equal(isInterviewReady(t), false, "mid means unanswered questions remain");
  t.dimensions.goal.level = "low";
  assert.equal(isInterviewReady(t), false);
});

test("isInterviewReady: a single contradiction blocks readiness", () => {
  const t = readyTracker();
  t.contradictions = [{ contradictionId: "c1", severity: "low", summary: "x" }];
  assert.equal(isInterviewReady(t), false);
});

test("isInterviewReady: an unrecorded assumption blocks readiness", () => {
  const t = readyTracker();
  t.assumptions = [{ id: "a1", text: "assume X", recorded: false }];
  assert.equal(isInterviewReady(t), false);
  t.assumptions[0].recorded = true;
  assert.equal(isInterviewReady(t), true);
});

test("isInterviewReady: null/malformed -> false (fail-closed)", () => {
  assert.equal(isInterviewReady(null), false);
  assert.equal(isInterviewReady({} as unknown as InterviewTracker), false);
});

// ── 131/D2': scan-evidence readiness + soft-gate evaluation ──

test("131: scan-evidence is required for readiness (scanRounds:0 blocks, :1 allows)", () => {
  const t = readyTracker();
  t.scanRounds = 0;
  assert.equal(isInterviewReady(t), false, "maxed dims + empty contradictions but no scan -> NOT ready");
  t.scanRounds = 1;
  assert.equal(isInterviewReady(t), true);
});

test("131: reconstruct defaults scan fields to 0 (legacy trackers are not silently ready)", () => {
  const dims = {} as Record<string, unknown>;
  for (const d of DIMENSIONS) dims[d] = { level: "max", known: ["k"], unknown: [], confidence: 1 };
  // legacy persisted tracker WITHOUT scanRounds/lastScanRoundId
  const r = reconstructInterview({ roundId: 1, dimensions: dims, contradictions: [], assumptions: [{ id: "a", text: "x", recorded: true }] });
  assert.equal(r?.scanRounds, 0);
  assert.equal(r?.lastScanRoundId, 0);
  assert.equal(isInterviewReady(r), false, "legacy ready-shaped tracker must not pass without scan-evidence");
});

test("131: evaluateInterviewGate reports scanRan/high-contradiction/warnings", () => {
  const t = readyTracker();
  const ok = evaluateInterviewGate(t);
  assert.equal(ok.ready, true);
  assert.equal(ok.scanRan, true);
  assert.equal(ok.highContradictionCount, 0);
  assert.equal(ok.warnings.length, 0);

  t.scanRounds = 0;
  t.contradictions = [{ contradictionId: "c1", severity: "high", summary: "x" }];
  const bad = evaluateInterviewGate(t);
  assert.equal(bad.ready, false);
  assert.equal(bad.scanRan, false);
  assert.equal(bad.highContradictionCount, 1);
  assert.ok(bad.warnings.length >= 2);

  assert.equal(evaluateInterviewGate(null).ready, false);
});

test("reconstructInterview: null/non-object -> null", () => {
  assert.equal(reconstructInterview(null), null);
  assert.equal(reconstructInterview(undefined), null);
  assert.equal(reconstructInterview("nope"), null);
  assert.equal(reconstructInterview(42), null);
});

test("reconstructInterview: invalid level->low, invalid confidence->0 (T3 fail-closed)", () => {
  const r = reconstructInterview({
    roundId: "r",
    dimensions: { goal: { level: "ZZZ", confidence: 9, known: "bad", unknown: ["ok"] } },
  });
  assert.equal(r?.dimensions.goal.level, "low");
  assert.equal(r?.dimensions.goal.confidence, 0);
  assert.deepEqual(r?.dimensions.goal.known, []); // non-array known dropped
  assert.deepEqual(r?.dimensions.goal.unknown, ["ok"]);
  assert.equal(isInterviewReady(r), false);
});

test("reconstructInterview: legacy assumption w/o recorded -> recorded:false (T3)", () => {
  const r = reconstructInterview({ assumptions: [{ id: "a", text: "t" }] });
  assert.equal(r?.assumptions[0].recorded, false);
});

test("reconstructInterview: unknown contradiction severity -> high (blocks readiness)", () => {
  const r = reconstructInterview({ contradictions: [{ id: "c", severity: "weird", summary: "s" }] });
  assert.equal(r?.contradictions[0].severity, "high");
});

test("reconstructInterview: arrays capped at MAX_TRACKER_ARRAY (T2)", () => {
  const big = Array.from({ length: MAX_TRACKER_ARRAY + 20 }, (_, i) => ({ contradictionId: `c${i}`, severity: "low", summary: "s" }));
  const r = reconstructInterview({ contradictions: big });
  assert.equal(r?.contradictions.length, MAX_TRACKER_ARRAY);
  // drop-oldest: the last item survives
  assert.equal(r?.contradictions.at(-1)?.contradictionId, `c${MAX_TRACKER_ARRAY + 19}`);
});

// ── L8 A-gate regression: reviewer blockers (T3 fail-closed) ──
import { normalizeInterview, reconstructOntologySchema } from "../src/interview.ts";

test("CRITICAL-1: malformed persisted contradiction/assumption entries BLOCK readiness", () => {
  // all-max dimensions but malformed (non-object) array entries must NOT become ready
  const dims = {};
  for (const d of DIMENSIONS) dims[d] = { level: "max", known: [], unknown: [], confidence: 1 };
  const rc = reconstructInterview({ roundId: 1, dimensions: dims, contradictions: ["bad"], assumptions: [] });
  assert.equal(rc?.contradictions.length, 1, "malformed contradiction must be kept as a blocker, not dropped");
  assert.equal(isInterviewReady(rc), false);
  const ra = reconstructInterview({ roundId: 1, dimensions: dims, contradictions: [], assumptions: ["legacy", null] });
  assert.equal(ra?.assumptions.every((a) => a.recorded === false), true);
  assert.equal(isInterviewReady(ra), false);
});

test("CRITICAL-2: a partial {level:'max'} dimension is NOT ready (full shape required)", () => {
  const partial = { roundId: 1, dimensions: {}, contradictions: [], assumptions: [] };
  for (const d of DIMENSIONS) partial.dimensions[d] = { level: "max" }; // missing known/unknown/confidence
  assert.equal(isInterviewReady(partial), false);
});

test("HIGH-2: normalizeInterview caps oversized arrays for the write path (T2)", () => {
  const t = defaultInterview(3);
  t.dimensions.goal.known = Array.from({ length: MAX_TRACKER_ARRAY + 7 }, (_, i) => `k${i}`);
  t.contradictions = Array.from({ length: MAX_TRACKER_ARRAY + 9 }, (_, i) => ({ contradictionId: `c${i}`, severity: "low", summary: "s" }));
  t.assumptions = Array.from({ length: MAX_TRACKER_ARRAY + 5 }, (_, i) => ({ id: `a${i}`, text: "t", recorded: true }));
  const n = normalizeInterview(t);
  assert.equal(n?.dimensions.goal.known.length, MAX_TRACKER_ARRAY);
  assert.equal(n?.contradictions.length, MAX_TRACKER_ARRAY);
  assert.equal(n?.assumptions.length, MAX_TRACKER_ARRAY);
  assert.equal(n?.roundId, 3);
});

test("T6: roundId is a non-negative integer (monotonic horizon)", () => {
  assert.equal(defaultInterview().roundId, 0);
  assert.equal(reconstructInterview({ roundId: "bad" })?.roundId, 0);
  assert.equal(reconstructInterview({ roundId: 7.9 })?.roundId, 7);
});

// ── 080.3: seed ontology (additive, round-trip-safe) ──

test("080.3: ontologySchema is absent by default and on a fresh tracker", () => {
  assert.equal(defaultInterview().ontologySchema, undefined);
});

test("080.3: ontologySchema survives reconstruct + normalize round-trip", () => {
  const seeded = {
    roundId: 1,
    ontologySchema: [
      { name: "User", fields: ["id", "email"], relationships: [{ to: "Order", kind: "has-many" }] },
      { name: "Order", fields: ["id"], relationships: [] },
    ],
  };
  const recon = reconstructInterview(seeded);
  assert.ok(recon?.ontologySchema);
  assert.equal(recon!.ontologySchema!.length, 2);
  assert.deepEqual(recon!.ontologySchema![0], {
    name: "User", fields: ["id", "email"], relationships: [{ to: "Order", kind: "has-many" }],
  });
  // normalize (the writeState path) must preserve it
  const norm = normalizeInterview(recon);
  assert.ok(norm?.ontologySchema);
  assert.equal(norm!.ontologySchema!.length, 2);
});

test("080.3: malformed ontology entries are dropped, empty => undefined", () => {
  assert.equal(reconstructOntologySchema("nope"), undefined);
  assert.equal(reconstructOntologySchema([]), undefined);
  assert.equal(reconstructOntologySchema([{ fields: ["x"] }]), undefined); // no name
  const ok = reconstructOntologySchema([{ name: "E", fields: ["a", 2, "b"], relationships: [{ to: "F", kind: "ref" }, { kind: "x" }] }]);
  assert.deepEqual(ok, [{ name: "E", fields: ["a", "b"], relationships: [{ to: "F", kind: "ref" }] }]);
});

test("080.3: a tracker without ontologySchema normalizes without adding the key", () => {
  const t = defaultInterview();
  assert.equal("ontologySchema" in (normalizeInterview(t) ?? {}), false);
});

function freshSession(): string {
  const cwd = mkdtempSync(join(tmpdir(), "codexclaw-ivready-"));
  writeState(cwd, { ...defaultState("s1"), phase: "I" });
  return cwd;
}

/** The documented way in: the main session types the question and the reply. */
function askAndAnswer(cwd: string, questionId: string, dimension: string, answer: string): void {
  assert.equal(scan(cwd, ["--asked", questionId + "=what about " + dimension + "?", "--answer", questionId + "=" + answer]).code, 0);
}

function scan(cwd: string, argv: string[]): { output: string; code: number } {
  const args = parseScanCliArgs(["record", "--session", "s1", "--cwd", cwd, ...argv], cwd);
  assert.ok(!("error" in args), `scan args rejected: ${(args as { error?: string }).error}`);
  return runScanCli(args as never);
}

function gateOf(cwd: string) {
  const st = readState(cwd, "s1");
  return {
    tracker: st.interview,
    gate: evaluateInterviewGate(st.interview, { backedDimensions: dimensionsBackedByAnswers(cwd, "s1") }),
  };
}

const MAPPED = ["q1=goal", "q2=constraint", "q3=success", "q4=ontology"];
const PAIRS: Array<[string, string]> = [["q1", "goal"], ["q2", "constraint"], ["q3", "success"], ["q4", "ontology"]];

test("a real interview reaches ready with NO override", () => {
  const cwd = freshSession();
  for (const [qid, dim] of PAIRS) askAndAnswer(cwd, qid, dim, `the user's answer about ${dim}`);
  scan(cwd, ["--derive", ...MAPPED.flatMap((m) => ["--map", m])]);

  const { tracker, gate } = gateOf(cwd);
  for (const d of DIMENSIONS) assert.equal(tracker.dimensions[d].level, "high", `${d} derives to high`);
  assert.equal(gate.ready, true, "an answered, mapped, scanned interview is ready");
  assert.deepEqual(gate.warnings, []);
});

test("the trivial path does NOT reach ready: four --known flags are not an interview", () => {
  const cwd = freshSession();
  // The exact command measured while designing the fix.
  scan(cwd, ["--known", "goal=x", "--known", "constraint=x", "--known", "success=x", "--known", "ontology=x"]);

  const { tracker, gate } = gateOf(cwd);
  // The SHAPE is satisfied — this is precisely why shape alone cannot be the gate.
  assert.equal(isInterviewReady(tracker), true, "all four reach high, so the shape check passes");
  assert.equal(gate.ready, false, "but no dimension traces to an answered question");
  assert.match(gate.warnings.join(" "), /without an answered question in the interview ledger/);
});

test("an unanswered question leaves its dimension at mid and blocks", () => {
  const cwd = freshSession();
  for (const [qid, dim] of PAIRS.slice(0, 3)) askAndAnswer(cwd, qid, dim, "answered");
  // q4 asked, never answered.
  scan(cwd, ["--asked", "q4=what about ontology?"]);
  scan(cwd, ["--derive", ...MAPPED.flatMap((m) => ["--map", m])]);

  const { tracker, gate } = gateOf(cwd);
  assert.equal(tracker.dimensions.ontology.level, "mid", "an open gap pins the dimension at mid");
  assert.equal(gate.ready, false);
});

test("--known on top of a derived dimension does not un-derive it", () => {
  const cwd = freshSession();
  for (const [qid, dim] of PAIRS) askAndAnswer(cwd, qid, dim, "answered");
  scan(cwd, ["--derive", ...MAPPED.flatMap((m) => ["--map", m])]);
  scan(cwd, ["--known", "goal=an extra fact recorded later"]);

  const { gate } = gateOf(cwd);
  assert.equal(gate.ready, true, "adding a fact is additive, not destructive");
});

test("--known cannot lend provenance to a dimension that never had a question", () => {
  const cwd = freshSession();
  for (const [qid, dim] of PAIRS.slice(0, 3)) askAndAnswer(cwd, qid, dim, "answered");
  scan(cwd, ["--derive", "--map", "q1=goal", "--map", "q2=constraint", "--map", "q3=success"]);
  // ontology gets a typed fact only.
  scan(cwd, ["--known", "ontology=asserted without ever asking"]);

  const { tracker, gate } = gateOf(cwd);
  assert.equal(tracker.dimensions.ontology.level, "high", "the typed fact still reaches high");
  assert.equal(gate.ready, false, "but high without an answer is not readiness");
  assert.match(gate.warnings.join(" "), /ontology reached "high"/);
});

test("max still satisfies readiness without ledger backing", () => {
  const cwd = freshSession();
  scan(cwd, ["--known", "goal=x"]);
  const st = readState(cwd, "s1");
  const tracker = { ...st.interview };
  for (const d of DIMENSIONS) tracker.dimensions[d] = { level: "max", known: ["k"], unknown: [], confidence: 1 };
  writeState(cwd, { ...st, interview: tracker });

  const { gate } = gateOf(cwd);
  assert.equal(gate.ready, true, "max is a deliberate assertion, not a derived level");
});

test("the untouched conditions still block a fully derived interview", () => {
  const cwd = freshSession();
  for (const [qid, dim] of PAIRS) askAndAnswer(cwd, qid, dim, "answered");
  scan(cwd, ["--derive", ...MAPPED.flatMap((m) => ["--map", m])]);
  assert.equal(gateOf(cwd).gate.ready, true, "baseline for this test");

  const st = readState(cwd, "s1");
  writeState(cwd, {
    ...st,
    interview: { ...st.interview, contradictions: [{ contradictionId: "c1", severity: "high", summary: "conflict" }] },
  });
  assert.equal(gateOf(cwd).gate.ready, false, "one contradiction still blocks");

  const st2 = readState(cwd, "s1");
  writeState(cwd, {
    ...st2,
    interview: { ...st2.interview, contradictions: [], assumptions: [{ id: "a1", text: "unrecorded", recorded: false }] },
  });
  assert.equal(gateOf(cwd).gate.ready, false, "one unrecorded assumption still blocks");
});

test("without ledger evidence the gate degrades to shape, and says nothing false", () => {
  const cwd = freshSession();
  for (const [qid, dim] of PAIRS) askAndAnswer(cwd, qid, dim, "answered");
  scan(cwd, ["--derive", ...MAPPED.flatMap((m) => ["--map", m])]);

  // The human free-pass path has no cwd, so it calls the gate without evidence.
  const shapeOnly = evaluateInterviewGate(readState(cwd, "s1").interview);
  assert.equal(shapeOnly.ready, true, "shape-only stays the old contract for the human path");
});

test("L10.2: low/medium -> recorded assumption; high (manual) -> ask_user", () => {
  assert.equal(triageContradiction("low", "manual", 0).action, "record_assumption");
  assert.equal(triageContradiction("medium", "manual", 0).action, "record_assumption");

  const d = triageContradiction("high", "manual", 0);
  assert.equal(d.action, "ask_user");
  assert.equal(d.assumptionSeverity, undefined);
});

test("L10.2: goal-backfill high -> high-severity recorded assumption requiring review", () => {
  const d = triageContradiction("high", "goal-backfill", 0);
  assert.equal(d.action, "record_assumption");
  assert.equal(d.assumptionSeverity, "high");
});

test("L10.2: rhythm guard escalates after N consecutive auto-resolves", () => {
  // below the limit a low stays auto
  assert.equal(triageContradiction("low", "manual", AUTO_RESOLVE_RHYTHM_LIMIT - 1).action, "record_assumption");
  // at the limit, even a low is escalated to the user
  assert.equal(triageContradiction("low", "manual", AUTO_RESOLVE_RHYTHM_LIMIT).action, "ask_user");
});

test("L10.2: autoResolveToAssumption moves contradiction -> recorded assumption (with write proof) + bumps counter", () => {
  const c: Contradiction = { contradictionId: "1-contrarian", severity: "low", summary: "x" };
  const r = autoResolveToAssumption({
    contradictions: [c], assumptions: [], target: c,
    assumptionText: "Assume X holds (low severity)", consecutiveAutoResolves: 0,
    writtenToOpenAssumptions: true,
  });
  assert.equal(r.contradictions.length, 0);
  assert.equal(r.assumptions.length, 1);
  assert.equal(r.assumptions[0].recorded, true);
  assert.equal(r.assumptions[0].id, "1-contrarian");
  assert.equal(r.assumptions[0].severity, "low"); // severity carried
  assert.equal(r.consecutiveAutoResolves, 1);
});

test("L10.2: autoResolveToAssumption WITHOUT write proof -> recorded:false (fail-closed)", () => {
  const c: Contradiction = { contradictionId: "2-evaluator", severity: "high", summary: "y" };
  const r = autoResolveToAssumption({
    contradictions: [c], assumptions: [], target: c,
    assumptionText: "deferred high gap", consecutiveAutoResolves: 0,
    writtenToOpenAssumptions: false, requiresUserReview: true,
  });
  assert.equal(r.assumptions[0].recorded, false); // no proof -> not recorded -> keeps blocking readiness
  assert.equal(r.assumptions[0].requiresUserReview, true);
  assert.equal(r.assumptions[0].severity, "high"); // goal-backfill review metadata retained
});
