/**
 * attest.ts — pure (no IO) structural evidence gate for forward PABCD transitions.
 * Forces concrete `did`, reviewer `auditOutput`/`auditVerdict` (A->B), and `checkOutput`+`exitCode` (C->D).
 */
import { WORK_CLASS_RE,                            } from "./state.js";

/** A->B: the MAIN agent's structured judgment of the audit round (AUDIT-LOOP-01). */

export const AUDIT_VERDICTS                      = new Set(["pass", "near-pass", "fail"]);








































/** Forward gated transitions (P>A, A>B, B>C, C>D); backward edges and D>IDLE are ungated. */
export const GATED_TRANSITIONS                      = new Set(["P>A", "A>B", "B>C", "C>D"]);

/** Obvious placeholders that do not count as a real narrative. */
export const PLACEHOLDER_DID = /^(tbd|todo|n\/?a|none|done|ok|\.+|-+)$/i;

const MIN_SKIP_REASON_LEN = 15;
const TRIVIAL_SKIP_REASON = /^(?:x|n\/a|none|todo|tbd|too busy|skip|skipped|later|no time|fast|urgent)\.?$/i;
const AUDIT_EVIDENCE_CUE = /\b(?:verdict|reviewer|scope|blocker|blockers|finding|findings|checked|audited|passed|pass|go-with-fixes|near-pass|c-gate|files?|callers?|diff|security|contract|threat)\b/i;
const BARE_VERDICT_ONLY = /^verdict\s*[:=]\s*(?:pass|ok|approved|go-with-fixes)[\s.!]*$/i;

export function isTrivialSkipReason(reason                    )          {
  const trimmed = (reason ?? "").trim();
  return (
    trimmed.length < MIN_SKIP_REASON_LEN
    || PLACEHOLDER_DID.test(trimmed)
    || /^<[^<>]*>$/.test(trimmed)
    || TRIVIAL_SKIP_REASON.test(trimmed)
  );
}

function hasSubstantiveAuditEvidence(output                    )          {
  const trimmed = (output ?? "").trim();
  if (trimmed.length < 20) return false;
  if (BARE_VERDICT_ONLY.test(trimmed)) return false;
  return AUDIT_EVIDENCE_CUE.test(trimmed);
}

const CLASS_RANK                                      = { C0: 0, C1: 1, C2: 2, C3: 3, C4: 4, C5: 5 };

export function resolveWorkClass(input         , floor                   , source                   = "state")                                            {
  const raw = input?.trim().toUpperCase();
  if (!raw) return { effective: floor ?? undefined };
  if (!WORK_CLASS_RE.test(raw)) return { error: `Invalid workClass "${input}": expected one of C0, C1, C2, C3, C4, C5.` };
  const effective = raw             ;
  if (floor && CLASS_RANK[effective] < CLASS_RANK[floor]) {
    return { error: source === "plan"
      ? `workClass downgrade from ${floor} to ${effective} is not permitted without updating the plan`
      : `cannot downgrade workClass from ${floor} to ${effective} mid-cycle; replan instead` };
  }
  return { effective };
}











/** One rejection names the whole contract for this edge (issue #31). */
function failAttest(reasons          )               {
  const reason =
    reasons.length === 1
      ? reasons[0]
      : reasons.map((r, i) => `(${i + 1}/${reasons.length}) ${r}`).join("\n");
  return { ok: false, reason, reasons };
}

/**
 * Coerce an arbitrary parsed object (e.g. from --attest JSON) into an Attestation,
 * or null when from/to are not valid phases. A missing `did` still coerces (did:'')
 * so validateAttest can return a clear "did is required" reason.
 */
export function coerceAttest(obj         )                     {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return null;
  const rec = obj                           ;
  const from = rec.from;
  const to = rec.to;
  if (typeof from !== "string" || typeof to !== "string") return null;
  const att              = {
    from: from         ,
    to: to         ,
    did: typeof rec.did === "string" ? rec.did.trim() : "",
  };
  if (typeof rec.auditOutput === "string") att.auditOutput = rec.auditOutput.trim();
  if (typeof rec.auditVerdict === "string") att.auditVerdict = rec.auditVerdict.trim().toLowerCase();
  if (typeof rec.auditResidual === "string") att.auditResidual = rec.auditResidual.trim();
  if (typeof rec.auditRounds === "number" && Number.isFinite(rec.auditRounds)) {
    att.auditRounds = rec.auditRounds;
  }
  if (typeof rec.checkOutput === "string") att.checkOutput = rec.checkOutput.trim();
  if (typeof rec.exitCode === "number" && Number.isFinite(rec.exitCode)) {
    att.exitCode = rec.exitCode;
  }
  if (typeof rec.override === "boolean") {
    att.override = rec.override;
  }
  if (typeof rec.planUnit === "string") att.planUnit = rec.planUnit.trim();
  if (Array.isArray(rec.planPaths)) {
    const paths = rec.planPaths.filter((p)              => typeof p === "string").map((p) => p.trim()).filter((p) => p.length > 0);
    if (paths.length > 0) att.planPaths = paths;
  }
  if (rec.research && typeof rec.research === "object" && !Array.isArray(rec.research)) {
    const research = rec.research                           ;
    att.research = { size: typeof research.size === "string" ? research.size.trim().toLowerCase() : "" };
    if (typeof research.reason === "string") att.research.reason = research.reason.trim();
    if (typeof research.record === "string") att.research.record = research.record.trim();
  }
  if (typeof rec.workPhaseId === "string") att.workPhaseId = rec.workPhaseId.trim();
  if (typeof rec.workClass === "string") {
    const wc = rec.workClass.trim().toUpperCase();
    if (wc.length > 0) att.workClass = wc;
  }
  if (typeof rec.testReceiptPath === "string") att.testReceiptPath = rec.testReceiptPath.trim();
  if (rec.review && typeof rec.review === "object" && !Array.isArray(rec.review)) {
    const { kind, cases, reviewer, reason } = rec.review                           ;
    if (kind === "fix" || kind === "visual" || kind === "feature") {
      att.review = { kind };
      if (typeof cases === "number") att.review.cases = cases;
      if (typeof reviewer === "string") att.review.reviewer = reviewer.trim();
      if (typeof reason === "string") att.review.reason = reason.trim();
    }
  }
  return att;
}

/** True when the LAST verdict-shaped line among the final 5 non-empty lines is
 *  FAIL. An earlier `VERDICT: FAIL` corrected by a later final `VERDICT: PASS`
 *  does not trip (audit round 1 M1); free-text FAIL mentions never trip. */
export function hasFailVerdictTail(auditOutput        )          {
  const lines = auditOutput.split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0);
  const verdictLines = lines.slice(-5).filter((l) => /^verdict\s*[:=]/i.test(l));
  if (verdictLines.length === 0) return false;
  return /^verdict\s*[:=]\s*fail\b/i.test(verdictLines[verdictLines.length - 1]);
}

/**
 * LOOP-UNIT-CHAIN-01: pure work-phase binding check for gated edges.
 * Null `activeWorkPhaseId` passes so unbound HITL sessions remain unchanged.
 */
export function validateWorkPhaseBinding(att                    , activeWorkPhaseId               )               {
  if (activeWorkPhaseId == null) return { ok: true };
  if (!att?.workPhaseId) {
    return {
      ok: false,
      reason: `A goalplan is bound (active work-phase ${activeWorkPhaseId}); pass "workPhaseId" in the attest. One work-phase = one full PABCD cycle (LOOP-UNIT-CHAIN-01).`,
    };
  }
  if (att.workPhaseId !== activeWorkPhaseId) {
    return {
      ok: false,
      reason: `attest.workPhaseId=${att.workPhaseId} but the active work-phase is ${activeWorkPhaseId}. Close this cycle through D before touching another unit (LOOP-UNIT-CHAIN-01).`,
    };
  }
  return { ok: true };
}

/** Every edge enforces the class floor. Only forward gates require evidence. */
export function validateAttest(
  from       ,
  to       ,
  att                    ,
  stateWorkClass                   ,
)               {
  const key = `${from}>${to}`;
  const wc = resolveWorkClass(att?.workClass, stateWorkClass);
  if (wc.error) return failAttest([wc.error]);
  const accepted = wc.effective ? { ok: true, workClass: wc.effective } : { ok: true };
  if (!GATED_TRANSITIONS.has(key)) return accepted;

  if (!att) {
    return failAttest([
      `${from} -> ${to} requires an attestation with a non-empty "did". Pass --attest-file <path> (required on Windows) or --attest '{"from":"${from}","to":"${to}","did":"..."}'.`,
    ]);
  }
  if (att.from !== from || att.to !== to) {
    return failAttest([
      `Attestation from/to (${att.from}->${att.to}) does not match the requested transition ${from}->${to}.`,
    ]);
  }

  const reasons           = [];
  const effectiveWorkClass = wc.effective;
  const highRisk = effectiveWorkClass && CLASS_RANK[effectiveWorkClass] >= CLASS_RANK.C3;
  if (!att.did || PLACEHOLDER_DID.test(att.did)) {
    reasons.push(`${from} -> ${to} needs a specific "did" narrative (not empty or a placeholder).`);
  }
  if (key === "P>A" && att.research?.size === "skip" && isTrivialSkipReason(att.research.reason)) {
    reasons.push('research.size "skip" requires a substantive "reason" (at least 15 chars, not a trivial excuse) naming the repo pattern, reproduction, or limit.');
  }
  if (key === "A>B") {
    if (!att.auditOutput) {
      reasons.push(`A -> B additionally requires "auditOutput": paste the tail of the independent reviewer verdict you actually received. Dispatch a reviewer subagent with agent_type "reviewer" if the live schema exposes that native role; otherwise use agent_type "explorer" with CXC-ROLE: reviewer before TASK:; if the host has no agent_type field, omit agent_type and prepend CXC-ROLE: reviewer before TASK: (DISPATCH-AGENT-TYPE-01) at the A gate; a self-written sentence is not an audit.`);
    } else if (highRisk && !hasSubstantiveAuditEvidence(att.auditOutput)) {
      reasons.push(`A -> B for ${effectiveWorkClass} requires non-trivial "auditOutput" (>= 20 chars naming reviewer, scope, or verdict findings, not bare "VERDICT: PASS").`);
    }
    if (!att.auditVerdict || !AUDIT_VERDICTS.has(att.auditVerdict)) {
      reasons.push(`A -> B additionally requires "auditVerdict": "pass" | "near-pass" | "fail" - YOUR OWN judgment of this audit round (AUDIT-LOOP-01). "fail" never advances; "near-pass" means every blocking finding was folded into the plan or explicitly rebutted (also supply "auditResidual").`);
    }
    if (att.auditVerdict === "near-pass" && !att.auditResidual) {
      reasons.push(`A -> B with "near-pass" additionally requires "auditResidual": name each residual blocker and its disposition (folded into plan / rebutted with rationale), e.g. "GO-WITH-FIXES; 2 blockers folded back: (1) ..., (2) ...".`);
    }
    // Contradiction checks run only once every required field is present, so the
    // batched message can never both demand a field and reason about its value.
    if (reasons.length === 0) {
      if (att.auditVerdict === "fail") {
        reasons.push(`A -> B is blocked: you judged this audit round "fail". Synthesize the blockers (REVIEW-SYNTHESIS-01), amend the plan, and re-audit with the SAME reviewer (v2 surface: followup_task to its task_name; v1 surface: send_input to its agent_id). Re-attest with "pass" or "near-pass" once only folded/rebutted residuals remain; after 3 failed rounds return to P with a changed plan (LOOP-REPAIR-01).`);
      } else if (hasFailVerdictTail(att.auditOutput ?? "")) {
        reasons.push(`The pasted auditOutput tail ends with a FAIL verdict line, contradicting auditVerdict="${att.auditVerdict}". Run another audit round (same reviewer) and paste the round that actually reached PASS / GO-WITH-FIXES - or attest "fail" and keep looping (AUDIT-LOOP-01).`);
      }
    }
  }
  if (key === "C>D") {
    if (!att.checkOutput) {
      reasons.push(`C -> D additionally requires "checkOutput": paste the tail of the test/tsc command you actually ran.`);
    }
    // exitCode used to be optional, so "checkOutput: passed" cleared this edge on
    // its own - a claim that a check ran, with nothing to say how it ended. Pasted
    // text still cannot be verified, but omission is no longer an option.
    if (typeof att.exitCode !== "number") {
      reasons.push(`C -> D additionally requires "exitCode": the exit status of the command whose output you pasted. Report the real number - a check with no outcome is not a check.`);
    }
    if (highRisk) {
      if (!att.auditOutput || !hasSubstantiveAuditEvidence(att.auditOutput)) {
        reasons.push(`C -> D for ${effectiveWorkClass} requires non-trivial C-Gate "auditOutput" (>= 20 chars naming reviewer, scope, or verdict findings, not bare "VERDICT: PASS").`);
      } else if (hasFailVerdictTail(att.auditOutput)) {
        reasons.push(`C -> D for ${effectiveWorkClass} is blocked: pasted C-Gate "auditOutput" ends with a FAIL verdict.`);
      }
    }
    // Count MISSING-FIELD reasons only. The nonzero-exit reason below is not a missing
    // field - it is a complete attest whose check failed - and must not also draw a
    // receipt nag. Snapshot the count before that push.
    const missingFields = reasons.length;
    if (typeof att.exitCode === "number" && att.exitCode !== 0) {
      reasons.push(`C -> D requires a passing check, but the attestation reports exitCode ${att.exitCode}. Fix the failure (orchestrate B) before advancing.`);
    }
    // CHECK-BINDING-01 is enforced in check-gate.ts (attest.ts stays IO-free), so name
    // it here rather than letting a goalplan-bound session discover it one edge later.
    // The nag rides along only when the executor is already going back to fill in a
    // missing field, so it never turns a one-reason failure into two.
    if (missingFields > 0 && !att.testReceiptPath) {
      reasons.push(`C -> D on a goalplan-bound session ALSO requires "testReceiptPath" (CHECK-BINDING-01), produced by \`cxc receipt test -- <command>\`. Supplying it now avoids another round trip.`);
    }
  }
  return reasons.length === 0 ? accepted : failAttest(reasons);
}
