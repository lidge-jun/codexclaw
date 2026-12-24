/**
 * completion.ts: is this session's loop finished?
 *
 * The one evaluation behind cxc loop finish and the status card. It refuses whenever it
 * cannot tell: no plan, unreadable state, a moved source or any unexpected error. A PR
 * record is never read here, because one merged PR says nothing about later work-phases.
 */
import { readGoalplanDetailed, validateGoalplan,                            } from "./goalplan.js";
import { resolveSessionSource } from "./session-source.js";
import { captureSessionSourceIdentity } from "./session-source-identity.js";
import { captureSourceIdentity, compareSource } from "./source-identity.js";
import { parseSourceBoundReceipt } from "./source-receipt.js";
import { readStateStrict } from "./state.js";





/** The tree and receipt access validateGoalplan needs. */
export function validationContext(cwd        , sessionId         )                        {
  return {
    cwd,
    captureSourceIdentity: (at) => sessionId ? captureSessionSourceIdentity(at, sessionId) : captureSourceIdentity(at),
    compareSource,
    readReceipt: (path, expectedKind) => parseSourceBoundReceipt(path, cwd, expectedKind),
  };
}

export function evaluateCompletion(cwd        , sessionId        )             {
  const no = (...reasons          )             => ({ ok: false, reasons });
  try {
    const { state, unreadable } = readStateStrict(cwd, sessionId);
    if (unreadable) return no("session state is unreadable; restore it");
    if (!state.slug) return no("no goalplan is bound to this session; run cxc loop init");
    const plan = readGoalplanDetailed(cwd, state.slug).plan;
    if (!plan) return no(`the bound goalplan '${state.slug}' is missing or malformed; restore it`);
    if (plan.workPhases.length === 0 && plan.criteria.length === 0) {
      return no("the bound goalplan is empty; register work-phases and criteria");
    }
    resolveSessionSource(cwd, sessionId); // throws when the bound source moved

    const reasons           = [];
    if (state.dcloseRecovery) reasons.push("a D close is unfinished; run the same D command again");
    else if (state.phase !== "IDLE") reasons.push(`a cycle is open at phase ${state.phase}; close it through D`);
    reasons.push(...validateGoalplan(plan, validationContext(cwd, sessionId)).reasons);
    if (reasons.length > 0) return no(...reasons);

    const live = plan.workPhases.filter((wp) => wp.status !== "superseded").length;
    return { ok: true, slug: state.slug, phases: `${live}/${live}`, criteria: `${plan.criteria.length}/${plan.criteria.length}` };
  } catch (err) {
    return no(`completion could not be evaluated: ${err instanceof Error ? err.message : String(err)}`);
  }
}
