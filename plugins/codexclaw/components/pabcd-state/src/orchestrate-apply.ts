/**
 * orchestrate-apply.ts: the resting state a cycle returns to, and the explicit reset.
 *
 * Forward transitions go through transition() in fsm.ts. Pure: the caller persists.
 */
import type { LedgerEntry, State } from "./state.ts";

/** The cleared resting state a reset/close produces (mirrors fsm D->IDLE close). */
export function clearedIdle(state: State): State {
  // The next cycle chooses its own work-phase.
  const { cycleWorkPhaseId: _closed, reviewBase: _reviewed, ...rest } = state;
  return {
    ...rest,
    phase: "IDLE",
    flags: { interview: false, auditPassed: false, checkPassed: false },
    // 050: a B snapshot must never outlive its cycle. Left in place it would be
    // compared against the next cycle's B and answer a question nobody asked.
    phaseEntrySource: null,
    // 060: same discipline — the plan unit belongs to one A, not to the session.
    planUnit: null,
    checkEpoch: null,
    // 050 wp5: a reset clears the D-close recovery marker explicitly rather than
    // letting the spread carry it into the resting state. A marker that outlives its
    // cycle would let the next D-close resume a close nobody asked for.
    dcloseRecovery: null,
  };
}

/**
 * Reset from any phase, or null when the session is already at rest. It bypasses the
 * adjacency table, which rejects a mid-cycle move to IDLE.
 */
export function resetCycle(state: State): { state: State; ledger: LedgerEntry } | null {
  // 050 wp5: IDLE alone is not rest. A D-close marker or a retained check epoch is
  // leftover work, and answering no-op there leaves the operator no way to clear it.
  if (state.phase === "IDLE" && state.checkEpoch === null && state.dcloseRecovery === null) return null;
  return {
    state: clearedIdle(state),
    ledger: { ts: new Date().toISOString(), sessionId: state.sessionId, from: state.phase, to: "IDLE", reason: "reset" },
  };
}
