import { checkDiff } from "./diff-gate.ts";
import { join } from "node:path";
import { durableDir } from "./state-root.ts";
import { withCwd } from "./cwd-flag.ts";
import { clearedIdle } from "./orchestrate-apply.ts";
import { appendLedger, LEDGER_FILE, matchesDcloseRecovery, readJsonlObjects, readState, writeState, type State } from "./state.ts";
import type { CliResult, OrchestrateCliArgs, OrchestrateCommitHooks } from "./orchestrate-cli.ts";
import {
  advanceWorkPhase,
  appendGoalplanLedger,
  dependencyDeadlock,
  GOALPLAN_LEDGER_FILE,
  goalplanDir,
  goalplanDefinitionIntegrityReasons,
  goalplanDependencyCompletionReasons,
  withGoalplanWriteLock,
  writeGoalplan,
  absentSuccessorDetail,
  closeFixedWorkPhase,
  resumeAbsentTarget,
  type Goalplan,
} from "./goalplan.ts";

function hasGoalplanRow(cwd: string, slug: string, event: string, detail: string): boolean {
  return readJsonlObjects(join(goalplanDir(cwd, slug), GOALPLAN_LEDGER_FILE))
    .some((row) => row.event === event && row.detail === detail);
}

function hasPabcdCloseRow(
  cwd: string,
  sessionId: string,
  checkEpoch: string | null,
  closedWorkPhaseId: string | null,
): boolean {
  return readJsonlObjects(join(durableDir(cwd), LEDGER_FILE)).some(
    (row) => row.sessionId === sessionId && row.from === "C"
      && row.to === "IDLE" && row.reason === "done"
      && row.checkEpoch === checkEpoch
      && row.closedWorkPhaseId === closedWorkPhaseId,
  );
}

interface CloseRequest {
  args: OrchestrateCliArgs;
  state: State;
  sessionId: string;
  slug: string;
  context: string;
  closePhaseId: string;
  cycleWorkPhaseId: string | null;
  recovery: State["dcloseRecovery"];
  commitHooks: OrchestrateCommitHooks;
  close: { sessionId: string; from: "C"; to: "IDLE"; reason: "done"; evidence: string };
}

// A retry must use the recorded successor even if the plan has since been reordered.
function resumeClose(plan: Goalplan, request: CloseRequest, marker: NonNullable<State["dcloseRecovery"]>) {
  const { args, sessionId, closePhaseId } = request;
  let closedPlan = plan;
  let writeClosedPlan = false;
  if (marker.legacy) {
    return {
      code: 1 as const,
      allDone: false as const,
      output: `orchestrate D: the recovery marker for ${closePhaseId} predates the successor field, so this retry cannot tell whether the plan commit landed. The marker was kept; inspect the goalplan, set the work-phase statuses and activeWorkPhaseId by hand, then run \`${withCwd(`cxc orchestrate reset --session ${sessionId}`, args.cwdFlag)}\` to clear the marker. Nothing was written.`,
    };
  }
  const fixed = plan.workPhases.find((workPhase) => workPhase.id === closePhaseId);
  if (!fixed) {
    const orphan = resumeAbsentTarget(plan, marker.nextWorkPhaseId);
    if (orphan.kind === "successor_lost") {
      return {
        code: 1 as const,
        allDone: false as const,
        output: `orchestrate D: recovery target ${closePhaseId} is gone from the plan and the successor ${orphan.successorId} it recorded ${absentSuccessorDetail(orphan.reason)}, so this retry cannot tell what to finish. The marker was kept; inspect the goalplan, set the work-phase statuses and activeWorkPhaseId by hand, then run \`${withCwd(`cxc orchestrate reset --session ${sessionId}`, args.cwdFlag)}\` to clear the marker. Nothing was written.`,
      };
    }
    if (orphan.kind === "activate") {
      closedPlan = orphan.plan;
      writeClosedPlan = true;
    }
  }
  if (fixed) {
    const closed = closeFixedWorkPhase(plan, closePhaseId, marker.nextWorkPhaseId);
    if (closed.kind === "tasks_pending") {
      const open = closed.pending.map((task) => `${task.id} (${task.title})`).join("; ");
      return {
        code: 1 as const,
        allDone: false as const,
        output: `orchestrate D: recovery target ${closePhaseId} gained ${closed.pending.length} open task(s) after its marker was written, so this cycle cannot close (CYCLE-COMPLETION-01): ${open}. The recovery marker was kept; close those tasks and run the same D request again. Nothing was written.`,
      };
    }
    if (closed.kind === "not_runnable") {
      return {
        code: 1 as const,
        allDone: false as const,
        output: `orchestrate D: recovery target ${closePhaseId} is now ${closed.status}, so this cycle cannot close (CYCLE-COMPLETION-01). The recovery marker was kept; restore that work-phase and run the same D request again. Nothing was written.`,
      };
    }
    if (closed.kind === "dependencies_unmet") {
      return {
        code: 1 as const,
        allDone: false as const,
        output: `orchestrate D: recovery target ${closePhaseId} now waits for ${closed.unmet.join(", ")}, so this cycle cannot close (CYCLE-COMPLETION-01). The recovery marker was kept; satisfy those work-phases and run the same D request again. Nothing was written.`,
      };
    }
    if (closed.kind === "successor_lost") {
      if (closed.reason === "corrupt") {
        return {
          code: 1 as const,
          allDone: false as const,
          output: `orchestrate D: the recovery marker for ${closePhaseId} names that same work-phase as its successor, which no close can produce, so this retry cannot tell what to finish. The marker was kept; inspect the goalplan, set the work-phase statuses and activeWorkPhaseId by hand, then run \`${withCwd(`cxc orchestrate reset --session ${sessionId}`, args.cwdFlag)}\` to clear the marker. Nothing was written.`,
        };
      }
      const detail = closed.reason === "absent"
        ? "is no longer in the plan"
        : closed.reason === "not_runnable"
          ? "can no longer be started"
          : "now waits for another work-phase";
      return {
        code: 1 as const,
        allDone: false as const,
        output: `orchestrate D: recovery target ${closePhaseId} was closed with successor ${closed.successorId}, which ${detail}, so this cycle cannot close (CYCLE-COMPLETION-01). The recovery marker was kept; restore that work-phase and run the same D request again. Nothing was written.`,
      };
    }
    if (closed.kind === "ok") {
      closedPlan = closed.plan;
      writeClosedPlan = true;
    }
  }
  return { closedPlan, writeClosedPlan };
}

function beginClose(plan: Goalplan, request: CloseRequest) {
  const { args, sessionId, state, slug, closePhaseId, cycleWorkPhaseId, close, commitHooks, context } = request;
  if (plan.workPhases.every((workPhase) => workPhase.status === "done")) {
    if (state.phase === "C" && !hasPabcdCloseRow(args.cwd, sessionId, state.checkEpoch, null)) {
      appendLedger(args.cwd, {
        ...close, ts: new Date().toISOString(),
        checkEpoch: state.checkEpoch,
        closedWorkPhaseId: null,
      });
      commitHooks.afterPabcdLedgerAppend?.();
    }
    return { code: 0 as const, allDone: true as const };
  }
  if (!closePhaseId) {
    return {
      code: 1 as const,
      allDone: false as const,
      output: "orchestrate D: attest.workPhaseId is required. Nothing was written.",
    };
  }
  const target = plan.workPhases.find((workPhase) => workPhase.id === closePhaseId);
  if (!target) {
    return {
      code: 1 as const,
      allDone: false as const,
      output: `orchestrate D: work-phase ${closePhaseId} is not in the bound goalplan. Nothing was written.`,
    };
  }
  const advanced = cycleWorkPhaseId === null
    ? advanceWorkPhase(plan)
    : closeFixedWorkPhase(plan, cycleWorkPhaseId);
  if (advanced.kind === "dependencies_unmet" || advanced.kind === "not_runnable" || advanced.kind === "absent" || advanced.kind === "successor_lost") {
    const why = advanced.kind === "dependencies_unmet" ? `waits for ${advanced.unmet.join(", ")}`
      : advanced.kind === "not_runnable" ? `is ${advanced.status}` : "cannot be closed";
    return {
      code: 1 as const,
      allDone: false as const,
      output: `orchestrate D: ${context}; work-phase ${closePhaseId} ${why}, so this cycle cannot close (CYCLE-COMPLETION-01). Nothing was written.`,
    };
  }
  if (advanced.kind === "tasks_pending") {
    const open = advanced.pending.map((task) => `${task.id} (${task.title})`).join("; ");
    return {
      code: 1 as const,
      allDone: false as const,
      output: `orchestrate D: ${context}; work-phase ${advanced.workPhaseId} still has ${advanced.pending.length} open task(s), so this cycle cannot close (CYCLE-COMPLETION-01): ${open}. Nothing was written.`,
    };
  }
  if (advanced.kind === "no_active") {
    const deadlock = dependencyDeadlock(plan);
    const reason = deadlock
      ? `Dependency deadlock: ${deadlock.reasons.join("; ")}`
      : "every remaining work-phase is blocked or superseded — unblock one";
    return {
      code: 1 as const,
      allDone: false as const,
      output: `orchestrate D: ${context}; the bound goalplan "${slug}" has no work-phase to close (CYCLE-COMPLETION-01): ${reason}. Nothing was written.`,
    };
  }
  if (advanced.kind === "ok" && advanced.closedId !== closePhaseId) {
    return {
      code: 1 as const,
      allDone: false as const,
      output: `orchestrate D: fixed close target ${closePhaseId} does not match active work-phase ${advanced.closedId}. Nothing was written.`,
    };
  }
  const closedPlan = advanced.kind === "ok" ? advanced.plan : plan;

  // Persist the marker before committing the plan so either write can be retried.
  if (state.phase !== "C" || !state.checkEpoch) {
    return {
      code: 1 as const,
      allDone: false as const,
      output: "orchestrate D: current C check epoch is required. Nothing was written.",
    };
  }
  writeState(args.cwd, {
    ...state,
    dcloseRecovery: {
      sessionId: state.sessionId,
      checkEpoch: state.checkEpoch,
      closedWorkPhaseId: closePhaseId,
      nextWorkPhaseId: closedPlan.activeWorkPhaseId,
    },
  });
  commitHooks.afterRecoveryMarkerWrite?.();
  return { closedPlan, writeClosedPlan: true };
}

function commitClose(plan: Goalplan, request: CloseRequest) {
  const { args, slug, closePhaseId, recovery, commitHooks, context } = request;
  const integrityReasons = [
    ...goalplanDefinitionIntegrityReasons(plan),
    ...goalplanDependencyCompletionReasons(plan),
  ];
  if (integrityReasons.length > 0) {
    return {
      code: 1 as const,
      allDone: false as const,
      output: `orchestrate D: invalid goalplan: ${integrityReasons.join("; ")}. Nothing was written.`,
    };
  }
  if (plan.workPhases.length === 0) {
    return {
      code: 1 as const,
      allDone: false as const,
      output: `orchestrate D: ${context}; the bound goalplan "${slug}" has no work-phase to close (CYCLE-COMPLETION-01): the plan is empty — register workPhases[] first. Nothing was written.`,
    };
  }

  const prepared = recovery ? resumeClose(plan, request, recovery) : beginClose(plan, request);
  if (prepared.code !== undefined) return prepared;
  const { closedPlan, writeClosedPlan } = prepared;
  if (writeClosedPlan) {
    writeGoalplan(args.cwd, closedPlan);
    commitHooks.afterGoalplanCommit?.();
  }

  if (!hasGoalplanRow(args.cwd, slug, "workphase_done", `closed ${closePhaseId}`)) {
    appendGoalplanLedger(args.cwd, slug, {
      ts: new Date().toISOString(), slug, event: "workphase_done",
      detail: `closed ${closePhaseId}`,
    });
  }
  const startedId = recovery
    ? recovery.nextWorkPhaseId
    : closedPlan.activeWorkPhaseId;
  if (startedId && !hasGoalplanRow(args.cwd, slug, "workphase_started", `started ${startedId}`)) {
    appendGoalplanLedger(args.cwd, slug, {
      ts: new Date().toISOString(), slug, event: "workphase_started",
      detail: `started ${startedId}`,
    });
  }
  return { code: 0 as const, allDone: false as const };
}

function closeGoalplanCycle(request: CloseRequest): CliResult {
  const { args, sessionId, state, slug, closePhaseId, close, commitHooks } = request;
  const locked = withGoalplanWriteLock(args.cwd, slug, (plan) => commitClose(plan, request));
  if (locked.kind === "locked") {
    return { code: 1, output: `orchestrate D: ${locked.reason} D-close was not applied. Nothing was written.` };
  }
  if (locked.kind === "unreadable") {
    return { code: 1, output: `orchestrate D: the bound goalplan "${slug}" could not be read (CYCLE-COMPLETION-01): ${locked.reason}. Nothing was written.` };
  }
  if (locked.value.code !== 0) return locked.value;
  const allDoneClose = locked.value.allDone;

  const recovery = readState(args.cwd, sessionId).dcloseRecovery;
  const closeCheckEpoch = recovery?.checkEpoch ?? state.checkEpoch;
  const closedWorkPhaseId = allDoneClose ? null : closePhaseId;
  if (state.phase !== "IDLE") {
    writeState(args.cwd, {
      ...clearedIdle(state),
      checkEpoch: allDoneClose ? null : recovery?.checkEpoch ?? null,
      dcloseRecovery: allDoneClose ? null : recovery,
    });
    commitHooks.afterStateWrite?.();
  }
  const finalize = allDoneClose
    ? { kind: "ok" as const, value: undefined }
    : withGoalplanWriteLock(args.cwd, slug, () => {
        if (!hasPabcdCloseRow(args.cwd, sessionId, closeCheckEpoch, closedWorkPhaseId)) {
          appendLedger(args.cwd, {
            ...close, ts: new Date().toISOString(),
            checkEpoch: closeCheckEpoch,
            closedWorkPhaseId,
          });
          commitHooks.afterPabcdLedgerAppend?.();
        }
        const current = readState(args.cwd, sessionId);
        if (matchesDcloseRecovery(current, closePhaseId)) {
          writeState(args.cwd, { ...current, checkEpoch: null, dcloseRecovery: null });
        }
      });
  if (finalize.kind !== "ok") {
    return {
      code: 0,
      output: `orchestrate D: close target ${closePhaseId} is committed and the cycle is closed, but ledger/marker finalization is pending: ${finalize.reason} The recovery marker is still on the session, so running the same D request again finishes the cleanup.`,
    };
  }
  return { code: 0, output: `orchestrate D: close target ${closePhaseId} is complete (cycle closed, session ${sessionId})` };
}

export function closeCycle(request: Omit<CloseRequest, "slug" | "close">, sourceCwd: string): CliResult {
  const { args, state, sessionId, recovery } = request;
  const diff = !recovery && state.reviewBase ? checkDiff(sourceCwd, state.reviewBase, args.attest?.review) : {};
  if (diff.error) return { code: 1, output: `orchestrate D: ${diff.error} Nothing was written.` };
  const close = { sessionId, from: "C", to: "IDLE", reason: "done",
    evidence: [args.attest?.did, diff.evidence].filter(Boolean).join(" "),
  } as const;
  if (!state.slug) {
    writeState(args.cwd, clearedIdle(state));
    appendLedger(args.cwd, { ...close, ts: new Date().toISOString() });
    return { code: 0, output: `orchestrate D: current=${state.phase} -> IDLE (${state.phase} → IDLE, cycle closed, session ${sessionId})` };
  }
  return closeGoalplanCycle({ ...request, slug: state.slug, close });
}
