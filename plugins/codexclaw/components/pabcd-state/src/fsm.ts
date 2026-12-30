import { WORK_PHASES, type Phase, type State } from "./state.ts";
import { type Attestation, validateAttest } from "./attest.ts";
import { isInterviewReady } from "./interview.ts";

/** Canonical work-phase order (I..D). IDLE is the rest state outside this order. */
export const ORDER: readonly Phase[] = WORK_PHASES;

/** Adjacency is checked before gate flags. A->P and C->P replan without
 *  repeating the interview. A->B still needs fresh evidence after a replan,
 *  even if a previous round set auditPassed (LOOP-REPAIR-01). */
export const VALID_TRANSITIONS: Readonly<Record<Phase, readonly Phase[]>> = {
  IDLE: ["I", "P"],
  I: ["P", "IDLE"],
  P: ["I", "A"],
  A: ["I", "B", "P"],
  B: ["I", "C"],
  C: ["I", "D", "B", "P"],
  D: ["I", "IDLE"],
};

/** True when `to` is a legal adjacency from `from` per VALID_TRANSITIONS. */
export function isLegalEdge(from: Phase, to: Phase): boolean {
  return (VALID_TRANSITIONS[from] ?? []).includes(to);
}

export function canEnter(to: Phase, state: State): { ok: boolean; reason?: string } {
  // Adjacency precheck (L2): an illegal edge is rejected up front, before any
  // flag-based gate, so a stray auditPassed/checkPassed cannot authorize a jump
  // that the state machine forbids (e.g. I->B, IDLE->A, P->IDLE).
  if (!isLegalEdge(state.phase, to)) {
    return { ok: false, reason: `illegal transition ${state.phase}->${to}` };
  }
  switch (to) {
    case "IDLE":
      // Closing/resetting to IDLE is always permitted (cycle close or reset).
      return { ok: true };
    case "I":
      return { ok: true };
    case "P":
      // P is enterable from IDLE (interview optional) or from I once interview ran.
      // The replan routes C->P and A->P need no interview flag: re-planning after a
      // failed check or a failed audit is not a reason to redo requirements discovery.
      if (state.phase === "IDLE" || state.phase === "C" || state.phase === "A") return { ok: true };
      return state.flags.interview
        ? { ok: true }
        : { ok: false, reason: "interview not completed (I->P needs interview flag)" };
    case "A":
      return { ok: true };
    case "B":
      return state.flags.auditPassed
        ? { ok: true }
        : { ok: false, reason: "audit gate closed (need auditPassed via A->B attestation)" };
    case "C":
      return { ok: true };
    case "D":
      return state.flags.checkPassed
        ? { ok: true }
        : { ok: false, reason: "check gate closed (need checkPassed via C->D attestation)" };
    default:
      return { ok: false, reason: `unknown phase ${String(to)}` };
  }
}

/**
 * nextPhase follows I,P,A,B,C,D and then closes to IDLE after D. From IDLE the
 * caller chooses the entry (I or P) explicitly, so nextPhase(IDLE) is null.
 */
export function nextPhase(state: State): Phase | null {
  if (state.phase === "D") return "IDLE";
  if (state.phase === "IDLE") return null;
  const i = ORDER.indexOf(state.phase);
  return i < 0 || i + 1 >= ORDER.length ? null : ORDER[i + 1];
}

export const isAuditGateOpen = (s: State): boolean => s.phase === "A" || s.flags.auditPassed;
export const isBuildGateOpen = (s: State): boolean => s.flags.auditPassed;
export const isDone = (s: State): boolean => s.phase === "D" && s.flags.checkPassed;
export const isIdle = (s: State): boolean => s.phase === "IDLE";

/** I->P requires tracker readiness even when a trigger asks to advance. */
export function deriveInterviewFlag(state: State): State {
  return { ...state, flags: { ...state.flags, interview: isInterviewReady(state.interview) } };
}

export interface TransitionResult {
  ok: boolean;
  state?: State;
  reason?: string;
}

/** Only a validated transition opens audit and check gates. The caller
 *  persists the returned state. A refusal leaves the input untouched. */
export function transition(state: State, to: Phase, attest?: Attestation | null): TransitionResult {
  const from = state.phase;

  const gate = validateAttest(from, to, attest ?? null, state.workClass);
  if (!gate.ok) return { ok: false, reason: gate.reason };

  const flags = { ...state.flags };
  if (from === "A" && to === "B") flags.auditPassed = true;
  if (from === "C" && to === "D") flags.checkPassed = true;
  if (from === "IDLE" && to === "I") flags.interview = false; // fresh cycle

  const legal = canEnter(to, { ...state, flags });
  if (!legal.ok) return { ok: false, reason: legal.reason };

  if (from === "D" && to === "IDLE") {
    return {
      ok: true,
      state: { ...state, phase: to, workClass: null, flags: { interview: false, auditPassed: false, checkPassed: false } },
    };
  }

  const next = { ...state, phase: to, flags };
  if (to === "IDLE") next.workClass = null;
  else if (gate.workClass) next.workClass = gate.workClass;
  return { ok: true, state: next };
}
