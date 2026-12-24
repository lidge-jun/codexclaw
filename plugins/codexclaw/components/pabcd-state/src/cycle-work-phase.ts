/**
 * cycle-work-phase.ts: which work-phase an open cycle is for.
 *
 * P>A records it in session state. State written by 0.2.48 and older has no record, and the
 * plan alone gives a wrong answer once a decision was asked or answered during the cycle.
 * The plan is therefore read as it stood at the cycle's P>A ledger row. When that row is
 * missing and the plan allows more than one answer, the user has to name the work-phase.
 */
import { withCwd } from "./cwd-flag.ts";
import { effectiveActiveWorkPhaseId, type Goalplan, type GoalplanDecision } from "./goalplan.ts";
import { ledgerPath, readJsonlObjects, type State } from "./state.ts";

export type CycleWorkPhase =
  | { kind: "known"; id: string | null }
  | { kind: "ambiguous"; candidates: string[] };

export function resolveCycleWorkPhase(cwd: string, state: State, plan: Goalplan): CycleWorkPhase {
  if (state.cycleWorkPhaseId !== undefined) return { kind: "known", id: state.cycleWorkPhaseId };
  const now = effectiveActiveWorkPhaseId(plan);
  if (!["A", "B", "C"].includes(state.phase)) return { kind: "known", id: now };

  const start = cycleStart(cwd, state.sessionId);
  let candidates: string[];
  if (start === null) {
    candidates = possibleWorkPhases(plan);
  } else {
    // A decision stamped in the same millisecond as P>A may belong to either side of it.
    const then = [start, start - 1].map((time) => effectiveActiveWorkPhaseId(planAt(plan, time)));
    candidates = then.filter((id) => id !== null);
    // Nothing could run at P>A, so 0.2.48 opened the cycle without naming a work-phase.
    if (candidates.length === 0 && now !== null) candidates = possibleWorkPhases(plan);
  }
  const distinct = [...new Set(candidates)];
  return distinct.length > 1 ? { kind: "ambiguous", candidates: distinct } : { kind: "known", id: distinct[0] ?? null };
}

/** The command that records the user's answer. */
export function nameCycleCommand(candidates: string[]): string {
  return `cxc loop cycle-work-phase --work-phase "<${candidates.join(" or ")}>"`;
}

export function ambiguousCycle(candidates: string[], sessionId: string, cwdFlag?: string): string {
  const command = withCwd(`${nameCycleCommand(candidates)} --session ${sessionId}`, cwdFlag);
  return `the state of this cycle comes from an older version and does not say whether it is for ${candidates.join(" or ")}. Ask the user, then run \`${command}\`. Nothing was written.`;
}

/** When this session last entered A from P, or null when the ledger cannot say. */
function cycleStart(cwd: string, sessionId: string): number | null {
  let rows: Array<Record<string, unknown>>;
  try { rows = readJsonlObjects(ledgerPath(cwd)).filter((row) => row.sessionId === sessionId); }
  catch { return null; }
  const index = rows.findLastIndex((row) => row.from === "P" && row.to === "A");
  // A later row outside A, B and C means that the row of the current cycle was lost.
  if (index < 0 || rows.slice(index).some((row) => !["A", "B", "C"].includes(String(row.to)))) return null;
  const time = Date.parse(String(rows[index].ts));
  return Number.isNaN(time) ? null : time;
}

/** The plan with only the questions asked, and only the answers given, up to that time. */
function planAt(plan: Goalplan, time: number): Goalplan {
  const asked = (decision: GoalplanDecision) => Date.parse(decision.askedAt) <= time;
  const later = new Set((plan.decisions ?? []).filter((decision) => !asked(decision)).map((decision) => decision.id));
  return {
    ...plan,
    decisions: (plan.decisions ?? []).filter(asked).map((decision) =>
      decision.decidedAt !== undefined && Date.parse(decision.decidedAt) > time ? { ...decision, status: "open" as const } : decision),
    workPhases: plan.workPhases.map((wp) => ({ ...wp, awaitsDecision: (wp.awaitsDecision ?? []).filter((id) => !later.has(id)) })),
  };
}

/** Every work-phase the plan could have chosen, whichever of its decisions were open then. */
function possibleWorkPhases(plan: Goalplan): string[] {
  const waits = new Set(plan.workPhases.filter((wp) => (wp.awaitsDecision ?? []).length > 0).map((wp) => wp.id));
  let rest: Goalplan = { ...plan, workPhases: plan.workPhases.map((wp) => ({ ...wp, awaitsDecision: [] })) };
  const found: string[] = [];
  for (;;) {
    const id = effectiveActiveWorkPhaseId(rest);
    if (id === null) return found;
    found.push(id);
    if (!waits.has(id)) return found;
    rest = { ...rest, workPhases: rest.workPhases.map((wp) => wp.id === id ? { ...wp, status: "blocked" as const } : wp) };
  }
}
