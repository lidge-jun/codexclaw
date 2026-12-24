/**
 * recovery-card.ts: cxc loop status, and the one table of phase commands.
 *
 * The card rebuilds the position of a loop from session state, goalplan and decisions, so
 * it works after compaction and in a new process. It reads only. Every command it prints
 * repeats the caller's --cwd, because a loop outside the native directory is reached that
 * way alone.
 */
import { nameCycleCommand, resolveCycleWorkPhase } from "./cycle-work-phase.ts";
import { evaluateCompletion, liveWorkPhases, unfinishableSchema } from "./completion.ts";
import { quoteArg, quotePath, withCwd, withFlag } from "./cwd-flag.ts";
import {
  decisionWait,
  dependencyDeadlock,
  effectiveActiveWorkPhaseId,
  goalplanDefinitionIntegrityReasons,
  goalplanDependencyCompletionReasons,
  openDecisionIdsForPhase,
  readGoalplanDetailed,
  readyWorkPhases,
  unmetCriteria,
  type Goalplan,
} from "./goalplan.ts";
import { checkObjectivePlateau, readObjectiveKind } from "./metrics.ts";
import { receiptPathFor } from "./receipt-cli.ts";
import { resolveNativeThread } from "./session-binding.ts";
import { sourceRepair } from "./session-source.ts";
import { describeCopies, findWork, inspectState, sameDirectory } from "./session-resolve.ts";
import { devlogLabel, durableLabel } from "./state-root.ts";
import { readState, statePath, type Phase, type State } from "./state.ts";

const STOP_NEXT_COMMAND: Partial<Record<Phase, string>> = {
  I: '`cxc orchestrate P --attest \'{"from":"I","to":"P","did":"interview complete with recorded requirements"}\'`',
  // 260825 wp1: these are the commands agents copy straight out of a Stop block,
  // so an example missing a required key spends the agent's next turn on a
  // refusal. P>A needs planUnit and research; every gated edge needs workPhaseId when a
  // goalplan is bound; C>D needs testReceiptPath. The bound-only keys are shown
  // with a marker rather than omitted — a key you must delete is cheaper to fix
  // than a key you never knew existed.
  P: '`cxc orchestrate A --attest \'{"from":"P","to":"A","did":"diff-level plan written with files and acceptance criteria","planUnit":"devlog/_plan/YYMMDD_slug","research":{"size":"skip|standard|deep","record":"<standard or deep: 001_research.md>","reason":"<skip only>"},"workPhaseId":"<bound goalplan only>"}\'`',
  A: '`cxc orchestrate B --attest \'{"from":"A","to":"B","did":"audit loop closed: blockers folded into plan","auditOutput":"<reviewer verdict tail>","auditVerdict":"pass|near-pass","auditResidual":"<near-pass only: residual blockers + disposition>","workPhaseId":"<bound goalplan only>"}\'`',
  B: '`cxc orchestrate C --attest \'{"from":"B","to":"C","did":"implementation completed and verifier reviewed it","workPhaseId":"<bound goalplan only>"}\'`',
  C: '`cxc orchestrate D --attest \'{"from":"C","to":"D","did":"checks passed","checkOutput":"<test tail>","exitCode":0,"testReceiptPath":"<bound goalplan only: cxc receipt test output path>","workPhaseId":"<bound goalplan only>"}\'`',
  D: '`cxc orchestrate reset` after the DONE summary is recorded',
};

/** win32 cannot pass this JSON inline (002 B1), so point at the file flag there. */
export function stopNextCommand(phase: Phase, platform: NodeJS.Platform = process.platform): string | undefined {
  const posix = STOP_NEXT_COMMAND[phase];
  if (posix === undefined || platform !== "win32") return posix;
  const json = /--attest '(\{.*\})'/.exec(posix)?.[1];
  const verb = /cxc orchestrate (\S+)/.exec(posix)?.[1];
  if (!json || !verb) return posix;
  // Backtick-quoted for the Stop reason renderer, same as the POSIX table entries.
  const q = String.fromCharCode(96);
  const write = q + "'" + json + "' | Set-Content -Encoding utf8 .codexclaw/attest.json" + q;
  const run = q + "cxc orchestrate " + verb + " --attest-file .codexclaw/attest.json" + q;
  return write + " then " + run;
}

const PHASE_NAMES: Partial<Record<Phase, string>> = {
  I: "Interview", P: "Plan", A: "Audit", B: "Build", C: "Check", D: "Done",
};
const MAX_ITEMS = 5;
const MAX_TEXT = 80;

/** Ids are plain tokens in practice; anything else is quoted so the command still runs. */
const arg = (id: string): string => /^[\w.-]+$/.test(id) ? id : quoteArg(id);
const oneLine = (text: string): string => text.replace(/\s+/g, " ").trim();
const clip = (text: string): string => {
  const chars = [...oneLine(text)];
  return chars.length <= MAX_TEXT ? chars.join("") : `${chars.slice(0, MAX_TEXT - 1).join("")}…`;
};
function capped(items: string[]): string {
  const more = items.length - MAX_ITEMS;
  return items.slice(0, MAX_ITEMS).join("; ") + (more > 0 ? `; +${more} more` : "");
}

export interface RecoveryCardInput {
  /** The directory whose state is shown. */
  cwd: string;
  /** --cwd as the caller typed it, repeated in every printed command. */
  cwdFlag?: string;
  sessionId: string;
  env: NodeJS.ProcessEnv;
  invokedFrom?: string;
  platform?: NodeJS.Platform;
}

/** The phase command with this session's work-phase id and receipt path filled in. */
function phaseCommand(phase: Phase, input: RecoveryCardInput, fill: { workPhaseId: string | null; receiptPath: string | null }): string {
  const platform = input.platform ?? process.platform;
  const entry = stopNextCommand(phase, "linux") ?? "";
  const verb = /cxc orchestrate (\S+)/.exec(entry)?.[1] ?? "status";
  const shape = JSON.parse(/--attest '(\{.*\})'/.exec(entry)?.[1] ?? "{}") as Record<string, unknown>;
  if ("planUnit" in shape) shape.planUnit = devlogLabel(input.cwd, "_plan", "YYMMDD_slug");
  for (const [key, value] of [["workPhaseId", fill.workPhaseId], ["testReceiptPath", fill.receiptPath]] as const) {
    if (!(key in shape)) continue;
    if (value === null) delete shape[key];
    else shape[key] = value;
  }
  const json = JSON.stringify(shape);
  if (platform !== "win32") return printed(`cxc orchestrate ${verb} --attest ${quoteArg(json)}`, input);
  // --attest-file resolves against --cwd, so the file is written there too.
  const file = ".codexclaw/attest.json";
  const target = input.cwdFlag === undefined ? file : quotePath(`${input.cwdFlag.replace(/[\\/]+$/, "")}/${file}`, platform);
  return `'${json.replace(/'/g, "''")}' | Set-Content -Encoding utf8 ${target}, then ${printed(`cxc orchestrate ${verb} --attest-file ${file}`, input)}`;
}

/** A command that runs as printed: --cwd as given, and --session where Codex supplies none. */
function printed(command: string, input: RecoveryCardInput): string {
  const carried = withCwd(command, input.cwdFlag, input.platform);
  return input.env.CODEX_THREAD_ID === undefined ? withFlag(carried, `--session ${input.sessionId}`) : carried;
}

type Next = { code: number; next: string; problem?: string };

const waitFor = (id: string, input: RecoveryCardInput): string =>
  `wait for the user's reply, then ${printed(`cxc loop decide --id ${arg(id)} --answer "<reply>"`, input)}`;

function idleNext(input: RecoveryCardInput, plan: Goalplan, planPath: string): Next {
  const cmd = (command: string) => printed(command, input);
  const schema = unfinishableSchema(input.cwd, plan);
  if (schema) return { code: 1, problem: schema, next: cmd('cxc loop init --objective "<goal objective>" --supersede "<reason>"') };
  const completion = evaluateCompletion(input.cwd, input.sessionId);
  if (completion.ok) return { code: 0, next: cmd("cxc loop finish") };
  const wait = decisionWait(plan);
  if (wait && wait.unlinkedCriterionIds.length === 0) {
    const id = plan.workPhases.filter((wp) => wait.waitingPhaseIds.includes(wp.id))
      .flatMap((wp) => openDecisionIdsForPhase(plan, wp))[0];
    return { code: 0, next: waitFor(id, input) };
  }
  if (wait) {
    const link = [`cxc loop link-criterion --work-phase ${arg(wait.waitingPhaseIds[0])}`, ...wait.unlinkedCriterionIds.map((id) => `--criterion ${arg(id)}`)].join(" ");
    return { code: 0, next: `${cmd(link)}, or do the work ${wait.unlinkedCriterionIds.join(", ")} needs` };
  }
  if (plan.workPhases.length === 0 && plan.criteria.length === 0) {
    return { code: 0, next: `${cmd('cxc loop add-criterion --criterion "<observable result>"')} and ${cmd('cxc loop add-work-phase --id wp1 --title "<title>"')}` };
  }
  if (liveWorkPhases(plan).length === 0) return { code: 0, next: cmd('cxc loop add-work-phase --id wp1 --title "<title>"') };
  if (readyWorkPhases(plan).length > 0) return { code: 0, next: cmd("cxc orchestrate P") };
  const deadlock = dependencyDeadlock(plan);
  if (deadlock) return { code: 1, problem: deadlock.reasons.join("; "), next: `repair the plan at ${planPath}, then ${cmd("cxc loop validate")}` };
  const unmet = unmetCriteria(plan)[0];
  if (unmet) return { code: 0, next: `${cmd(`cxc loop meet-criterion --id ${arg(unmet.id)} --evidence "<proof>"`)}, or add a work-phase` };
  if (plan.criteria.length === 0) return { code: 0, next: cmd('cxc loop add-criterion --criterion "<observable result>"') };
  // Every phase is done and every criterion met, but the evaluation still refuses.
  return { code: 1, problem: completion.reasons.join("; "), next: `resolve the problem, then ${cmd("cxc loop finish")}` };
}

function activeNext(input: RecoveryCardInput, state: State, plan: Goalplan | null, workPhaseId: string | null): Next {
  const cmd = (command: string) => printed(command, input);
  const receiptPath = state.slug ? receiptPathFor(input.cwd, input.sessionId) : null;
  if (state.phase === "I") return { code: 0, next: `finish the interview, then ${cmd("cxc orchestrate P")}` };
  if (state.phase === "D") return { code: 0, next: cmd("cxc orchestrate reset") };
  const phase = plan?.workPhases.find((wp) => wp.id === workPhaseId);
  const open = plan && phase ? openDecisionIdsForPhase(plan, phase)[0] : undefined;
  if (open) return { code: 0, next: waitFor(open, input) };
  const command = phaseCommand(state.phase, input, { workPhaseId, receiptPath });
  // P has no record yet, so a question about the phase being planned moves the choice on.
  if (state.phase === "P" && plan && workPhaseId) {
    const undecided = { ...plan, workPhases: plan.workPhases.map((wp) => ({ ...wp, awaitsDecision: [] })) };
    const waiting = plan.workPhases.find((wp) => wp.id === effectiveActiveWorkPhaseId(undecided));
    if (waiting && waiting.id !== workPhaseId) {
      return { code: 0, next: `re-plan for ${workPhaseId} (${waiting.id} waits on ${openDecisionIdsForPhase(plan, waiting).join(", ")}), then ${command}` };
    }
  }
  // Only a bound session needs, and can always produce, a receipt.
  if (state.phase !== "C" || receiptPath === null) return { code: 0, next: command };
  return { code: 0, next: `${cmd("cxc receipt test -- <check command>")}, then ${command}` };
}

function plateauLine(cwd: string, sessionId: string): string[] {
  try {
    if (readObjectiveKind(cwd, sessionId) !== "maximize") return [];
    const plateau = checkObjectivePlateau(cwd, sessionId);
    return plateau.flat
      ? [`plateau: ${plateau.metricName} ${plateau.values.join(" -> ")}; re-plan with at least two different approaches`]
      : [];
  } catch {
    return []; // the metric log is advisory
  }
}

export function recoveryCard(input: RecoveryCardInput): { code: number; output: string } {
  const { cwd, sessionId, env } = input;
  const card = (code: number, slug: string, lines: string[], problem: string | undefined, next: string) => ({
    code,
    output: [
      `LOOP STATUS session=${sessionId} slug=${slug || "none"}`,
      ...lines,
      ...(problem === undefined ? [] : [`problem: ${oneLine(problem)}`]),
      `next: ${next}`,
    ].join("\n"),
  });
  const here = inspectState(cwd, sessionId);
  if (!here.ok) return card(1, "", ["phase: unknown"], here.error, `restore ${statePath(cwd, sessionId)}; do not reset it`);

  // This session's own card also looks for work it has elsewhere.
  const thread = env.CODEX_THREAD_ID === sessionId ? resolveNativeThread(env) : null;
  const nativeCwd = thread?.ok ? thread.cwd : null;
  const usable = here.hasWork && (nativeCwd === null || input.cwdFlag !== undefined || sameDirectory(cwd, nativeCwd));
  if (!usable) {
    const roots = [input.invokedFrom ?? cwd, ...(nativeCwd === null ? [] : [nativeCwd])];
    const copies = findWork({ cwd, sessionId, roots });
    if (copies.length > 0) {
      const next = copies.map((copy) => printed("cxc loop status", { ...input, cwdFlag: copy.dir })).join(" or ");
      return card(1, "", [`phase: ${here.phase ?? "IDLE (no session state here)"}`], describeCopies(copies), next);
    }
  }

  const state = readState(cwd, sessionId);
  const name = PHASE_NAMES[state.phase];
  const lines = [`phase: ${state.phase}${name ? ` (${name})` : ""}`];
  const repair = sourceRepair(cwd, sessionId);
  const lostSource: Next | null = repair
    ? { code: 1, problem: repair.problem, next: `${repair.next}, then ${printed("cxc loop status", input)}` } : null;
  if (!state.slug) {
    lines.push("work-phase: none");
    const next: Next = lostSource ?? (state.phase === "IDLE"
      ? { code: 0, next: printed('cxc loop init --objective "<goal objective>"', input) }
      : activeNext(input, state, null, null));
    return card(next.code, "", [...lines, ...plateauLine(cwd, sessionId)], next.problem, next.next);
  }

  const planPath = durableLabel(cwd, "goalplans", state.slug, "goalplan.json");
  const read = readGoalplanDetailed(cwd, state.slug);
  const plan = read.plan;
  if (!plan) {
    const detail = read.diagnostic && "detail" in read.diagnostic ? `: ${read.diagnostic.detail}` : "";
    return card(1, state.slug, lines, `the bound goalplan is missing or malformed${detail}`, `restore ${planPath}`);
  }
  const recovering = state.dcloseRecovery;
  const cycle = resolveCycleWorkPhase(cwd, state, plan);
  const unnamed = !recovering && cycle.kind === "ambiguous" ? cycle.candidates : null;
  // With nothing runnable an open cycle still shows the first unfinished work-phase.
  const activeId = recovering ? recovering.closedWorkPhaseId
    : cycle.kind === "ambiguous" ? null
      : cycle.id ?? (state.phase === "IDLE" ? null
        : plan.workPhases.find((wp) => wp.status === "pending" || wp.status === "in_progress")?.id ?? null);
  const active = plan.workPhases.find((wp) => wp.id === activeId);
  lines.push(`work-phase: ${active ? `${active.id} (${clip(active.title)})` : unnamed ? `unknown (${unnamed.join(" or ")})` : activeId ?? "none"}`);
  const unmet = unmetCriteria(plan);
  lines.push(unmet.length === 0
    ? `unmet: none of ${plan.criteria.length}`
    : `unmet: ${unmet.length} of ${plan.criteria.length}: ${capped(unmet.map((c) => `${c.id} (${clip(c.scenario)})`))}`);
  const tasks = active?.tasks.filter((task) => task.status !== "done") ?? [];
  if (tasks.length > 0) lines.push(`open tasks: ${capped(tasks.map((task) => `${task.id} (${clip(task.title)})`))}`);
  const questions = (plan.decisions ?? []).filter((decision) => decision.status === "open");
  if (questions.length > 0) lines.push(`waiting on you: ${capped(questions.map((d) => `${d.id} (${clip(d.question)})`))}`);
  lines.push(...plateauLine(cwd, sessionId));

  const broken = [...goalplanDefinitionIntegrityReasons(plan), ...goalplanDependencyCompletionReasons(plan)];
  let next: Next;
  if (broken.length > 0) {
    next = { code: 1, problem: broken.join("; "), next: `repair ${planPath}, then ${printed("cxc loop validate", input)}` };
  } else if (lostSource) {
    next = lostSource;
  } else if (unnamed) {
    next = { code: 1, problem: "the state comes from an older version and does not name this cycle's work-phase",
      next: `ask the user which work-phase this cycle is for, then ${printed(nameCycleCommand(unnamed), input)}` };
  } else if (recovering) {
    next = { code: 0, next: phaseCommand("C", input, { workPhaseId: recovering.closedWorkPhaseId, receiptPath: receiptPathFor(cwd, sessionId) }) };
  } else if (state.phase === "IDLE") {
    next = idleNext(input, plan, planPath);
  } else {
    next = activeNext(input, state, plan, activeId);
  }
  return card(next.code, state.slug, lines, next.problem, next.next);
}
