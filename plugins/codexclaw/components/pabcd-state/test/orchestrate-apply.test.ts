/** The resting state after a close, and the explicit reset. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { clearedIdle, resetCycle } from "../src/orchestrate-apply.ts";
import { defaultState, type State } from "../src/state.ts";

const at = (phase: State["phase"], patch: Partial<State> = {}): State => ({ ...defaultState("t"), phase, ...patch });

test("reset from a mid-cycle phase clears flags and every per-cycle field", () => {
  const result = resetCycle(at("C", {
    slug: "plan", flags: { interview: true, auditPassed: true, checkPassed: true }, cycleWorkPhaseId: "wp1", checkEpoch: "c-1", planUnit: "unit",
  }));
  assert.deepEqual(result?.state, { ...at("IDLE", { slug: "plan" }), updatedAt: result?.state.updatedAt });
  assert.deepEqual([result?.ledger.from, result?.ledger.to, result?.ledger.reason], ["C", "IDLE", "reset"]);
});

test("reset at rest does nothing", () => {
  assert.equal(resetCycle(at("IDLE")), null);
});

test("reset from IDLE clears a D-close marker and check epoch instead of becoming a no-op", () => {
  const result = resetCycle(at("IDLE", {
    checkEpoch: "c-recovery",
    dcloseRecovery: { sessionId: "t", checkEpoch: "c-recovery", closedWorkPhaseId: "wp-1", nextWorkPhaseId: "wp-2" },
  }));
  assert.equal(result?.state.checkEpoch, null);
  assert.equal(result?.state.dcloseRecovery, null);
});

test("a closed cycle keeps the plan binding of the session", () => {
  assert.equal(clearedIdle(at("C", { slug: "plan", boundSourceRoot: "/w" })).boundSourceRoot, "/w");
});
