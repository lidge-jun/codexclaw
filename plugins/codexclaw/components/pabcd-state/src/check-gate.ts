/**
 * check-gate.ts — the C>D receipt check (075).
 *
 * Lives outside attest.ts for the same reason plan-gate.ts does: attest stays pure,
 * and anything that touches the filesystem belongs to a module the caller invokes
 * deliberately.
 *
 * It also lives outside parseSourceBoundReceipt's acceptance rules. That parser is
 * shared with the final gate, so tightening it there would invalidate every
 * existing final-gate receipt. The extra requirements are asked here, on the one
 * edge that needs them.
 */
import { parseSourceBoundReceipt, isReceiptError } from "./source-receipt.ts";
import { withCwd } from "./cwd-flag.ts";
import { compareSource } from "./source-identity.ts";
import { captureSessionSourceIdentity } from "./session-source-identity.ts";
import type { State } from "./state.ts";

export type CheckGateResult = { ok: true } | { ok: false; reason: string };

/**
 * Verify the receipt named by a C>D attestation.
 *
 * Bound sessions only. A HITL session keeps the form-level gate from 070, which
 * already requires an exit code. A bound session whose goalplan cannot be read is
 * NOT treated as HITL — that is the cheapest way past every gate in this unit.
 */
export function validateCheckReceipt(
  state: State,
  sessionId: string,
  receiptPath: string | undefined,
  cwd: string,
  cwdFlag?: string,
): CheckGateResult {
  const refuse = (why: string): CheckGateResult => ({
    ok: false,
    reason: `${why} (CHECK-BINDING-01). Produce one with: ${withCwd("cxc receipt test -- <command>", cwdFlag)}, then pass its path as testReceiptPath.`,
  });

  if (!receiptPath) return refuse('C -> D on a goalplan-bound session requires "testReceiptPath"');
  if (!state.checkEpoch) {
    return {
      ok: false,
      reason: `this check cycle predates CHECK-BINDING-01, so no receipt can bind to it. Step back with \`${withCwd("cxc orchestrate B", cwdFlag)}\` and re-enter \`${withCwd("cxc orchestrate C", cwdFlag)}\` to mint a binding.`,
    };
  }

  const parsed = parseSourceBoundReceipt(receiptPath, cwd, "test");
  if (isReceiptError(parsed)) return refuse(parsed.error);

  // The fields the shared parser preserves but does not require.
  if (!parsed.command || parsed.command.trim().length === 0) {
    return refuse("the receipt names no command, so it records nothing about what ran");
  }
  if (parsed.exitCode !== 0) {
    return refuse(`the receipt reports exitCode ${parsed.exitCode ?? "none"}; only a passing run closes a check`);
  }
  if (!parsed.createdAtProvided) {
    return refuse("the receipt carries no usable createdAt");
  }
  if (parsed.ownerSessionId !== sessionId) {
    return refuse("the receipt was produced by a different session");
  }
  if (parsed.checkEpoch !== state.checkEpoch) {
    return refuse("the receipt belongs to an earlier check cycle — re-run the command for this one");
  }

  // #49 wiring: re-capture with the SAME exclusions the receipt was captured with.
  // Dropping generatedPaths here compared an exclusive hash against an inclusive one,
  // which no amount of re-running could reconcile while a declared path kept moving.
  let now;
  try {
    now = captureSessionSourceIdentity(cwd, sessionId, {
      excludeCodexclawArtifacts: true,
      ...(parsed.generatedPaths ? { generatedPaths: parsed.generatedPaths } : {}),
    });
  } catch (err) {
    return refuse(`SOURCE-ROOT: ${err instanceof Error ? err.message : String(err)}`);
  }
  const cmp = compareSource(parsed.sourceIdentity, now);
  if (cmp.kind === "different") {
    return refuse(`the source changed after the check ran (${cmp.detail})`);
  }
  if (cmp.kind === "unavailable") {
    return refuse(`git could not resolve the source identity (${cmp.reason})`);
  }
  return { ok: true };
}
