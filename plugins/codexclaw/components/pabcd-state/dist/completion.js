/**
 * completion.ts: is this session's loop finished?
 *
 * The one evaluation behind cxc loop finish and the status card. It refuses whenever it
 * cannot tell: no plan, unreadable state, a moved source or any unexpected error. A PR
 * record is never read here, because one merged PR says nothing about later work-phases.
 */
import { existsSync } from "node:fs";
import {
  effectiveSchemaVersion,
  readGoalplanDetailed,
  schemaMarkerPath,
  validateGoalplan,


} from "./goalplan.js";
import { resolveSessionSource } from "./session-source.js";
import { captureSessionSourceIdentity } from "./session-source-identity.js";
import { captureSourceIdentity, compareSource } from "./source-identity.js";
import { parseSourceBoundReceipt } from "./source-receipt.js";
import { readStateStrict,            } from "./state.js";





/** The tree and receipt access validateGoalplan needs. */
export function validationContext(cwd        , sessionId         )                        {
  return {
    cwd,
    captureSourceIdentity: (at) => sessionId ? captureSessionSourceIdentity(at, sessionId) : captureSourceIdentity(at),
    compareSource,
    readReceipt: (path, expectedKind) => parseSourceBoundReceipt(path, cwd, expectedKind),
  };
}

/** Names the open phase and a legal way on: an Interview leads to P, everything else to D. */
export function openCycle(phase       )         {
  return `a cycle is open at phase ${phase}; ${phase === "I" ? "finish the Interview and continue with P" : "close it through D"}`;
}

/** Work-phases that count towards completion; a superseded one is covered by another. */
export function liveWorkPhases(plan          )                         {
  return plan.workPhases.filter((wp) => wp.status !== "superseded");
}

/** Why a new plan may not declare this schema version, or null. */
export function schemaRefusal(version        )                {
  return version < 2 ? null : "schemaVersion 2 and later need an approved final review gate, and no command in this build records one, so the plan could never finish";
}

/** Set when the plan needs a final gate that no command can record. */
export function unfinishableSchema(cwd        , plan          )                {
  const version = effectiveSchemaVersion(plan, existsSync(schemaMarkerPath(cwd, plan.slug)));
  if (version < 2 || plan.finalGate?.status === "approved") return null;
  return `the bound goalplan declares schemaVersion ${version}, which needs an approved final review gate, and no command in this build records one, so it cannot finish; replace it through loop init --supersede`;
}

export function evaluateCompletion(cwd        , sessionId        )             {
  const no = (...reasons          )             => ({ ok: false, reasons });
  try {
    const { state, unreadable } = readStateStrict(cwd, sessionId);
    if (unreadable) return no("session state is unreadable; restore it");
    if (!state.slug) return no("no goalplan is bound to this session");
    const plan = readGoalplanDetailed(cwd, state.slug).plan;
    if (!plan) return no(`the bound goalplan '${state.slug}' is missing or malformed; restore it`);
    if (plan.workPhases.length === 0 && plan.criteria.length === 0) {
      return no("the bound goalplan is empty; register work-phases and criteria");
    }
    const schema = unfinishableSchema(cwd, plan);
    if (schema) return no(schema);
    resolveSessionSource(cwd, sessionId); // throws when the bound source moved

    const reasons           = [];
    if (state.dcloseRecovery) reasons.push("a D close is unfinished; run the same D command again");
    else if (state.phase !== "IDLE") reasons.push(openCycle(state.phase));
    const live = liveWorkPhases(plan).length;
    if (live === 0) reasons.push("the plan has no live work-phase; add one");
    if (plan.criteria.length === 0) reasons.push("the plan has no criteria; add one");
    reasons.push(...validateGoalplan(plan, validationContext(cwd, sessionId)).reasons);
    if (reasons.length > 0) return no(...reasons);

    return { ok: true, slug: state.slug, phases: `${live}/${live}`, criteria: `${plan.criteria.length}/${plan.criteria.length}` };
  } catch (err) {
    return no(`completion could not be evaluated: ${err instanceof Error ? err.message : String(err)}`);
  }
}
