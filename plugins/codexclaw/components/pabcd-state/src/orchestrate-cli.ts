/**
 * Phase changes require transition evidence, except an explicit I→P interview override.
 * Codex supplies a verified session id. Direct mutations require an explicit session.
 * The verb is argv[0] and --attest consumes one JSON token.
 */
import { closeCycle } from "./orchestrate-close.ts";
import { readGoalplan } from "./goalplan.ts";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { withCwd } from "./cwd-flag.ts";
import { inspectState, resolveReadSession, siblingRoots } from "./session-resolve.ts";
import { coerceAttest, resolveWorkClass, PLACEHOLDER_DID, validateWorkPhaseBinding, GATED_TRANSITIONS, type Attestation } from "./attest.ts";
import { ambiguousCycle, resolveCycleWorkPhase } from "./cycle-work-phase.ts";
import { canEnter, transition, isLegalEdge, VALID_TRANSITIONS } from "./fsm.ts";
import { validatePlanArtifacts, type ResearchProof } from "./plan-gate.ts";
import { compareSource, describeSource } from "./source-identity.ts";
import { resolveSessionSource } from "./session-source.ts";
import { checkBoundSourceIdentity } from "./source-gate.ts";
import { captureSessionSourceIdentity } from "./session-source-identity.ts";
import { randomBytes } from "node:crypto";
import { validateCheckReceipt } from "./check-gate.ts";
import { evaluateInterviewGate } from "./interview.ts";
import { dimensionsBackedByAnswers } from "./interview-ledger.ts";
import { resetCycle } from "./orchestrate-apply.ts";
import { prRecordSince, readPrRecord } from "./pr-record.ts";
import { capturePlanEntry, describePlanRemedy, describePlanUnchanged, planDeltaSince } from "./plan-delta.ts";
import {
  appendLedger, findForeignSessionCopies, matchesDcloseRecovery, readState, writeState,
  SESSIONS_SUBDIR, STATE_DIR, type Phase, type State,
} from "./state.ts";

/** One nonce per entry to C. Time alone would collide on a fast re-check. */
function mintCheckEpoch(): string {
  return `c-${new Date().toISOString().replace(/[^0-9]/g, "").slice(0, 14)}-${randomBytes(3).toString("hex")}`;
}

/** Work-phase verbs (IDLE excluded, nobody enters it by name) and control verbs. */
type OrchestrateVerb = Exclude<Phase, "IDLE"> | "status" | "reset";

const VERBS: Readonly<Record<string, OrchestrateVerb>> = {
  i: "I", p: "P", a: "A", b: "B", c: "C", d: "D", status: "status", reset: "reset",
};

export interface OrchestrateCliArgs {
  verb: OrchestrateVerb;
  attest: Attestation | null;
  attestError?: string;
  session?: string;
  cwd: string;
  /** --cwd as typed, repeated in printed advice. */
  cwdFlag?: string;
  json: boolean;
}

export interface OrchestrateCliHelpArgs {
  help: true;
  cwd: string;
}

export interface CliParseError {
  error: string;
  session?: string;
  cwd: string;
}

export type OrchestrateCliParsed = OrchestrateCliArgs | OrchestrateCliHelpArgs | CliParseError;

function isHelpToken(value: string | undefined): boolean {
  return value === "help" || value === "--help" || value === "-h";
}

function readFlagValue(argv: string[], name: string): string | undefined {
  const idx = argv.indexOf(name);
  return idx >= 0 ? argv[idx + 1] : undefined;
}

export function renderOrchestrateHelp(platform: NodeJS.Platform = process.platform): string {
  // win32 shells cannot pass the inline JSON as one argv token, so the file flag is
  // the only workable form there (issue #31).
  const attestExamples = platform === "win32"
    ? [
        "Attestation examples (PowerShell single quotes do NOT protect embedded double",
        "quotes and cmd.exe ignores them entirely, so write the JSON to a file):",
        "  '{\"from\":\"P\",\"to\":\"A\",\"did\":\"wrote and audited the plan\",\"planUnit\":\"devlog/_plan/260714_slug\",\"research\":{\"size\":\"standard\",\"record\":\"001_research.md\"},\"workPhaseId\":\"wp1\"}' | Set-Content -Encoding utf8 .codexclaw/attest.json",
        "  cxc orchestrate A --attest-file .codexclaw/attest.json",
      ]
    : [
        "Attestation examples:",
        "  cxc orchestrate A --attest '{\"from\":\"P\",\"to\":\"A\",\"did\":\"wrote and audited the plan\",\"planUnit\":\"devlog/_plan/260714_slug\",\"research\":{\"size\":\"standard\",\"record\":\"001_research.md\"},\"workPhaseId\":\"wp1\"}'",
        "  cxc orchestrate B --attest '{\"from\":\"A\",\"to\":\"B\",\"did\":\"audit passed\",\"auditOutput\":\"VERDICT: PASS\",\"auditVerdict\":\"pass\",\"workPhaseId\":\"wp1\"}'",
        "  cxc orchestrate C --attest '{\"from\":\"B\",\"to\":\"C\",\"did\":\"implemented <files>\",\"workPhaseId\":\"wp1\"}'",
        "  cxc orchestrate D --attest '{\"from\":\"C\",\"to\":\"D\",\"did\":\"verified\",\"checkOutput\":\"tests passed\",\"exitCode\":0,\"testReceiptPath\":\".codexclaw/evidence/<session>/test-receipt.json\",\"workPhaseId\":\"wp1\"}'",
      ];
  return [
    "cxc orchestrate — agent-gated IPABCD phase control",
    "",
    "Usage:",
    "  cxc orchestrate <I|P|A|B|C|D|status|reset> [--session <id>] [--attest <json> | --attest-file <path>] [--cwd <path>] [--json]",
    "  cxc orchestrate --help",
    "",
    "Phases:",
    "  IDLE -> P -> A -> B -> C -> D -> IDLE",
    "  I can be entered from IDLE/P/A/B/C/D to clarify requirements.",
    "  D is a closing action; the resting state after D is IDLE.",
    "",
    "Agent safety:",
    "  Omit --session inside Codex: the command verifies CODEX_THREAD_ID and creates missing state.",
    "  Mutating verbs (I/P/A/B/C/D/reset) need --session cli in a plain terminal.",
    "  When a refusal names a directory with existing work, repeat the command with that --cwd.",
    "  status uses native CODEX_THREAD_ID when present; plain terminals may use latest-session fallback.",
    "",
    ...attestExamples,
    "  Every attest carries from/to naming the edge; they are coerced before any gate runs.",
    "  (workPhaseId is required on gated edges whenever a goalplan is bound to the session,",
    "   and testReceiptPath is required on C -> D for a bound session — see `cxc receipt test`)",
    "",
    "  For test additions include review.kind (feature, fix, visual). Fixes need review.cases.",
    "  More test than production additions require review.reviewer and review.reason.",
    "Status:",
    "  cxc orchestrate status",
    "  cxc orchestrate status --json",
  ].join("\n");
}

/** Structural argv parse. argv excludes the `orchestrate` kind token. */
export function parseOrchestrateCliArgs(argv: string[], cwd: string): OrchestrateCliParsed {
  if (argv.length === 0 || argv.some(isHelpToken)) return { help: true, cwd };

  const verbTok = (argv[0] ?? "").toLowerCase();
  const verb = VERBS[verbTok];
  if (!verb) {
    return {
      error: `unknown orchestrate verb '${argv[0] ?? ""}' (expected I|P|A|B|C|D|status|reset); run cxc orchestrate --help`,
      session: readFlagValue(argv, "--session"),
      cwd: readFlagValue(argv, "--cwd") ?? cwd,
    };
  }

  let attest: Attestation | null = null;
  let attestError: string | undefined;
  let attestFile: string | undefined;
  let sawInlineAttest = false;
  let session: string | undefined;
  let cwdOut = cwd;
  let cwdFlag: string | undefined;
  let json = false;

  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--attest") {
      sawInlineAttest = true;
      const raw = argv[++i];
      if (raw === undefined) { attestError = "--attest requires a JSON argument"; continue; }
      try {
        const parsed = JSON.parse(raw) as unknown;
        const coerced = coerceAttest(parsed);
        if (!coerced) attestError = "attest JSON missing valid from/to";
        else attest = coerced;
      } catch {
        attestError = "attest JSON is not valid JSON";
      }
    } else if (a === "--attest-file") {
      const raw = argv[++i];
      if (raw === undefined) { attestError = "--attest-file requires a path argument"; continue; }
      // Resolved AFTER the loop: --cwd may still be ahead of us in argv order.
      attestFile = raw;
    } else if (a === "--session") {
      session = argv[++i];
    } else if (a === "--cwd") {
      cwdFlag = argv[++i];
      cwdOut = cwdFlag ?? cwd;
    } else if (a === "--json") {
      json = true;
    }
  }
  if (attestFile !== undefined) {
    if (sawInlineAttest) {
      attestError = "pass --attest OR --attest-file, not both";
    } else {
      const path = resolve(cwdOut, attestFile);
      try {
        // Windows PowerShell 5.1 `Set-Content -Encoding utf8` writes a UTF-8 BOM, and
        // JSON.parse rejects it. Stripping it here is what makes the documented
        // win32 write-then-attest recipe actually work.
        const text = readFileSync(path, "utf8").replace(/^\uFEFF/, "");
        const parsed = JSON.parse(text) as unknown;
        const coerced = coerceAttest(parsed);
        if (!coerced) attestError = `attest file ${path} is missing valid from/to`;
        else attest = coerced;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        attestError = `could not read the attest file at ${path} (${msg})`;
      }
    }
  }
  return { verb, attest, attestError, session, cwd: cwdOut, ...(cwdFlag === undefined ? {} : { cwdFlag }), json };
}

/**
 * Resolve the target session id. Explicit `--session` wins; else the most-recently
 * modified `.codexclaw/sessions/*.json` (ties broken by filename); else null when no
 * session exists. Never throws on a missing/empty dir.
 */
export function resolveSession(cwd: string, explicit?: string): string | null {
  if (explicit) return explicit;
  const dir = join(cwd, STATE_DIR, SESSIONS_SUBDIR);
  if (!existsSync(dir)) return null;
  let best: { id: string; mtime: number } | null = null;
  for (const f of readdirSync(dir)) {
    if (!f.endsWith(".json") || f.endsWith(".tmp")) continue;
    const id = f.slice(0, -".json".length);
    let mtime = 0;
    try { mtime = statSync(join(dir, f)).mtimeMs; } catch { continue; }
    if (!best || mtime > best.mtime || (mtime === best.mtime && id < best.id)) {
      best = { id, mtime };
    }
  }
  return best?.id ?? null;
}

/** Only reserved terminal keys can bootstrap state. Codex verifies its own thread ids. */
export const RESERVED_SESSION_KEYS: ReadonlySet<string> = new Set(["cli"]);

/** True when a session file already exists for this id under the cwd. */
function sessionFileExists(cwd: string, sessionId: string): boolean {
  return existsSync(join(cwd, STATE_DIR, SESSIONS_SUBDIR, `${sessionId}.json`));
}

function renderPhaseContext(state: State, sessionId: string): string {
  return `current=${state.phase} session=${sessionId}`;
}

/** Show the required keys for the requested edge, using the session phase when known. */
export function renderAttestShapeHint(verb: OrchestrateVerb, from: Phase | null, cwdFlag?: string): string {
  if (verb === "status" || verb === "reset") return "";
  const to = verb;
  const legal = from === null || isLegalEdge(from, to);
  if (from !== null && !legal) {
    return (
      ` Note ${from} -> ${to} is not a legal edge, so no attest can advance it:` +
      ` legal from ${from} is ${(VALID_TRANSITIONS[from] ?? []).join("|")}.`
    );
  }
  const fromText = from ?? "<see status>";
  const extras: Partial<Record<OrchestrateVerb, string>> = {
    A: ', plus "planUnit":"devlog/_plan/YYMMDD_slug" and "research":{"size":"standard","record":"001_research.md"} (or {"size":"skip","reason":"..."})',
    B: ', plus "auditOutput":"<reviewer verdict tail>" and "auditVerdict":"pass|near-pass|fail"',
    D: ', plus "checkOutput":"<command output tail>" and "exitCode":0',
  };
  const extra = extras[to] ?? "";
  const statusHint = from
    ? ""
    : ` Run \`${withCwd("cxc orchestrate status --session <id>", cwdFlag)}\` to read the current phase.`;
  return (
    ` Every attest names the edge it advances: {"from":"${fromText}","to":"${to}","did":"..."}${extra}.` +
    ` A goalplan-bound session also needs "workPhaseId"${to === "D" ? ' and "testReceiptPath"' : ''}.` +
    statusHint
  );
}

function renderStatus(state: State, json: boolean, elsewhere: string[] = [], selection = "explicit"): string {
  if (json) {
    return JSON.stringify({
      phase: state.phase,
      flags: state.flags,
      sessionId: state.sessionId,
      selection,
      ...(elsewhere.length > 0 ? { alsoFoundAt: elsewhere } : {}),
    });
  }
  const line = `session=${state.sessionId} phase=${state.phase} interview=${state.flags.interview} auditPassed=${state.flags.auditPassed} checkPassed=${state.flags.checkPassed}`
    + (selection === "latest-file" ? " selection=latest-file (unverified terminal fallback)" : "");
  if (elsewhere.length === 0) return line;
  return [
    line,
    `WARNING: this session id also has state in ${elsewhere.length} other tree(s); the phase above describes THIS cwd only.`,
    ...elsewhere.map((p) => `  also at: ${p}`),
    "  Pass --cwd <path> to address a specific tree.",
  ].join("\n");
}

export function renderOrchestrateParseError(error: CliParseError): string {
  if (error.session && sessionFileExists(error.cwd, error.session)) {
    const state = readState(error.cwd, error.session);
    return `orchestrate: ${renderPhaseContext(state, error.session)}; ${error.error}`;
  }
  return `orchestrate: ${error.error}`;
}

export interface CliResult { code: number; output: string; }

export interface OrchestrateCommitHooks {
  afterRecoveryMarkerWrite?: () => void;
  afterGoalplanCommit?: () => void;
  afterStateWrite?: () => void;
  afterPabcdLedgerAppend?: () => void;
}

/**
 * Name the first work of P on entry to it. The P>A gate checks the research entry it announces.
 */
function withPlanHint(phase: Phase, output: string): string {
  return phase === "P"
    ? `${output} [P: research before the plan. Size it (skip, standard, deep), send the lanes out together, compare options, then write. P -> A needs "research" in the attest (cxc-pabcd research-gate)]`
    : output;
}

function runStatus(args: OrchestrateCliArgs, nativeEnv: NodeJS.ProcessEnv): CliResult {
  let sessionId: string | null;
  if (!args.session && nativeEnv.CODEX_THREAD_ID !== undefined) {
    const read = resolveReadSession({ cwd: args.cwd, cwdGiven: args.cwdFlag !== undefined, invokedFrom: process.cwd(), env: nativeEnv }, false);
    if (!read.ok) return { code: 1, output: args.json
      ? JSON.stringify({ error: read.error, phase: null })
      : `orchestrate status: ${read.error}` };
    sessionId = read.sessionId;
  } else {
    sessionId = resolveSession(args.cwd, args.session);
  }
  if (!sessionId) return { code: 0, output: "no active session" };
  if (!sessionFileExists(args.cwd, sessionId)) {
    const creates = RESERVED_SESSION_KEYS.has(sessionId) || sessionId === nativeEnv.CODEX_THREAD_ID;
    const error = "session state is missing in this cwd; " + (creates
      ? "the first phase or loop command creates it"
      : "a phase command does not create it for this id. In a plain terminal use --session cli");
    return { code: 1, output: args.json
      ? JSON.stringify({ sessionId, phase: null, stateExists: false, error })
      : `session=${sessionId}: ${error}` };
  }
  const checked = inspectState(args.cwd, sessionId);
  if (!checked.ok) return { code: 1, output: args.json
    ? JSON.stringify({ sessionId, phase: null, stateExists: true, error: checked.error })
    : `session=${sessionId}: ${checked.error}` };
  return {
    code: 0,
    output: renderStatus(
      readState(args.cwd, sessionId),
      args.json,
      findForeignSessionCopies(args.cwd, sessionId, siblingRoots(args.cwd)),
      args.session ? "explicit" : nativeEnv.CODEX_THREAD_ID !== undefined ? "native" : "latest-file",
    ),
  };
}

function handleInterview(args: OrchestrateCliArgs, state: State, sessionId: string): CliResult | null {
  const to = "P";
  const gate = evaluateInterviewGate(state.interview ?? null, {
    backedDimensions: dimensionsBackedByAnswers(args.cwd, sessionId),
  });
  if (gate.ready) return null;
  if (args.attest?.override === true) {
    if (!args.attest.did || PLACEHOLDER_DID.test(args.attest.did)) {
      return { code: 1, output: `orchestrate ${args.verb}: ${renderPhaseContext(state, sessionId)}; I→P override requires a specific "did" narrative explaining why the interview is complete (not empty or placeholder).` };
    }
    if (args.attest.from !== "I" || args.attest.to !== "P") {
      return { code: 1, output: `orchestrate ${args.verb}: ${renderPhaseContext(state, sessionId)}; I→P override attest from/to must be I/P, got ${args.attest.from}/${args.attest.to}.` };
    }
    const flags = { ...state.flags, interview: true };
    const legal = canEnter(to, { ...state, flags });
    const wc = resolveWorkClass(args.attest.workClass, state.workClass);
    if (!legal.ok || wc.error) return { code: 1, output: `orchestrate ${args.verb}: ${renderPhaseContext(state, sessionId)}; ${legal.reason ?? wc.error}` };
    const next: State = { ...state, phase: to, flags, phaseEntrySource: null, planUnit: null, checkEpoch: null };
    if (wc.effective) next.workClass = wc.effective;
    delete next.cycleWorkPhaseId;
    writeState(args.cwd, next);
    appendLedger(args.cwd, {
      ts: new Date().toISOString(),
      sessionId: state.sessionId,
      from: state.phase,
      to,
      reason: "cli",
      actor: "agent",
      override: true,
      scanEvidence: { scanRounds: state.interview?.scanRounds ?? 0, highContradictionCount: gate.highContradictionCount },
      ...(args.attest?.did ? { evidence: args.attest.did } : {}),
    });
    return { code: 0, output: withPlanHint("P", `orchestrate P: I → P (agent override, session ${sessionId})`) };
  } else {
    return {
      code: 1,
      output: `orchestrate ${args.verb}: ${renderPhaseContext(state, sessionId)}; interview soft-gate: ${gate.warnings.join("; ")}. Pass override:true in --attest to proceed.`,
    };
  }
}

function checkBuildDelta(args: OrchestrateCliArgs, state: State, sessionId: string, sourceCwd: string) {
  let planDelta: ReturnType<typeof planDeltaSince> = null;
  if (!state.phaseEntrySource && sourceCwd !== args.cwd) {
    return { code: 1, output: "orchestrate C: SOURCE-ROOT: bound source has no valid B baseline. Re-plan before continuing." };
  }
  if (state.phaseEntrySource) {
    const now = captureSessionSourceIdentity(args.cwd, sessionId, { excludeCodexclawArtifacts: true });
    if (state.phaseEntrySource.sourceRoot !== now.sourceRoot) {
      return { code: 1, output: "orchestrate C: SOURCE-ROOT: source binding changed since B began. Re-plan and capture a new baseline; nothing was written." };
    }
    const cmp = compareSource(state.phaseEntrySource, now);
    if (cmp.kind === "same" && !prRecordSince(readPrRecord(args.cwd, sessionId), state.phaseEntrySource.capturedAt)) {
      planDelta = planDeltaSince(state.phaseEntryPlan ?? null);
      if (!planDelta) return {
        code: 1,
        output: `orchestrate C: ${renderPhaseContext(state, sessionId)}; the source is unchanged since B began (${describeSource(now)})${describePlanUnchanged(state.phaseEntryPlan ?? null)}, so nothing was implemented in this B (SOURCE-DELTA-01).${describePlanRemedy(state.phaseEntryPlan ?? null)} Implement inside B rather than carrying earlier work across the edge, or, if this B delivered a merged or green PR, record it: \`${withCwd(`cxc loop pr-record --session ${sessionId} --pr <url>`, args.cwdFlag)}\`. Nothing was written.`,
      };
    }
  }
  return { planDelta };
}

function commitTransition(
  args: OrchestrateCliArgs, state: State, sessionId: string, destination: State,
  validatedUnit: string | null, cycleWorkPhaseId: string | null,
  planResearch: ResearchProof | null, planDelta: ReturnType<typeof planDeltaSince>,
): CliResult {
  const entrySource = destination.phase === "B" ? captureSessionSourceIdentity(args.cwd, sessionId, { excludeCodexclawArtifacts: true }) : null;
  const entryPlan = destination.phase === "B"
    ? capturePlanEntry(args.cwd, state.planUnit, state.phaseEntryPlan)
    : destination.phase === "C" ? state.phaseEntryPlan ?? null : null;
  const nextUnit = validatedUnit !== null ? validatedUnit : destination.phase === "A" ? state.planUnit : null;
  const nextCheckEpoch = destination.phase !== "C" ? null : state.phase === "C" ? state.checkEpoch : mintCheckEpoch();
  const nextState: State = { ...destination };
  nextState.reviewBase ??= state.phaseEntrySource?.commitSha || entrySource?.commitSha || undefined;
  if (nextState.phase === "IDLE") delete nextState.reviewBase;
  delete nextState.cycleWorkPhaseId;
  if (cycleWorkPhaseId !== null && ["A", "B", "C"].includes(nextState.phase)) nextState.cycleWorkPhaseId = cycleWorkPhaseId;
  writeState(args.cwd, { ...nextState, phaseEntrySource: entrySource, phaseEntryPlan: entryPlan, ...(entrySource?.sourceRoot ? { boundSourceRoot: entrySource.sourceRoot } : {}), planUnit: nextUnit, checkEpoch: nextCheckEpoch });
  appendLedger(args.cwd, {
    ts: new Date().toISOString(),
    sessionId: state.sessionId,
    from: state.phase,
    to: destination.phase,
    reason: "cli",
    ...(args.attest?.did ? { evidence: args.attest.did } : {}),
    ...(planDelta ? { planDelta } : {}),
    ...(planResearch ? { research: planResearch } : {}),
  });
  return { code: 0, output: withPlanHint(destination.phase, `orchestrate ${args.verb}: current=${state.phase} -> ${destination.phase} (${state.phase} → ${destination.phase}, session ${sessionId})`) };
}

function resolvePlanEdge(args: OrchestrateCliArgs, state: State, sessionId: string) {
  if (state.phase !== "P" || args.verb !== "A") {
    return { ok: true as const, unit: null, research: null, attest: args.attest };
  }
  const planCheck = validatePlanArtifacts(args.attest, args.cwd);
  const reject = (reason: string) => ({ ok: false as const, error: `orchestrate ${args.verb}: ${renderPhaseContext(state, sessionId)}; ${reason}` });
  if (!planCheck.ok) return reject(planCheck.reason);
  const wc = resolveWorkClass(args.attest?.workClass, planCheck.workClass, "plan");
  if (wc.error) return reject(wc.error);
  const attest = args.attest && wc.effective ? { ...args.attest, workClass: wc.effective } : args.attest;
  return { ok: true as const, unit: planCheck.unit, research: planCheck.research, attest };
}

function runPhase(args: OrchestrateCliArgs, state: State, sessionId: string, commitHooks: OrchestrateCommitHooks): CliResult {
  // A matching retry already consumed the binding, transition and receipt gates.
  const closePhaseId = args.verb === "D" ? args.attest?.workPhaseId?.trim() ?? "" : "";
  const recoveringDclose = args.verb === "D" && matchesDcloseRecovery(state, closePhaseId);
  if (recoveringDclose) {
    const wc = resolveWorkClass(args.attest?.workClass, state.workClass);
    if (wc.error) return { code: 1, output: `orchestrate D: ${wc.error}` };
  }
  const to = args.verb as Phase;
  let sourceCwd: string;
  try { sourceCwd = resolveSessionSource(args.cwd, sessionId); }
  catch (err) { return { code: 1, output: `orchestrate ${args.verb}: SOURCE-ROOT: ${err instanceof Error ? err.message : String(err)}` }; }
  if (to === "P" && (state.phase === "IDLE" || state.phase === "I") && state.slug) {
    const gate = checkBoundSourceIdentity(args.cwd, sessionId);
    if (!gate.ok) return { code: 1, output: `orchestrate ${args.verb}: ${gate.reason}\nNothing was written.` };
  }
  const planEdge = resolvePlanEdge(args, state, sessionId);
  if (!planEdge.ok) return { code: 1, output: planEdge.error };
  const { attest } = planEdge;
  let cycleWorkPhaseId = state.cycleWorkPhaseId ?? null;
  if (GATED_TRANSITIONS.has(`${state.phase}>${to}`) && state.slug && !recoveringDclose) {
    if (cycleWorkPhaseId === null) {
      let plan: ReturnType<typeof readGoalplan> = null;
      try { plan = readGoalplan(args.cwd, state.slug); }
      catch { /* FAIL-OPEN: unreadable goalplan never blocks HITL work */ }
      const cycle = plan ? resolveCycleWorkPhase(args.cwd, state, plan) : { kind: "known" as const, id: null };
      if (cycle.kind === "ambiguous") return { code: 1, output: `orchestrate ${args.verb}: ${renderPhaseContext(state, sessionId)}; ${ambiguousCycle(cycle.candidates, sessionId, args.cwdFlag)}` };
      cycleWorkPhaseId = cycle.id;
    }
    const bindCheck = validateWorkPhaseBinding(attest, cycleWorkPhaseId);
    if (!bindCheck.ok) return { code: 1, output: `orchestrate ${args.verb}: ${renderPhaseContext(state, sessionId)}; ${bindCheck.reason}` };
  }
  if (state.phase === "I" && to === "P") {
    const interview = handleInterview(args, state, sessionId);
    if (interview) return interview;
  }
  const result = recoveringDclose
    ? { ok: true as const, state: { ...state, phase: "D" as const } }
    : transition(state, to, attest);
  if (!result.ok || !result.state) return { code: 1, output: `orchestrate ${args.verb}: ${renderPhaseContext(state, sessionId)}; ${result.reason ?? "transition refused"}` };
  let planDelta: ReturnType<typeof planDeltaSince> = null;
  if (state.phase === "B" && to === "C") {
    const delta = checkBuildDelta(args, state, sessionId, sourceCwd);
    if (delta.code !== undefined) return delta;
    planDelta = delta.planDelta;
  }
  if (to === "D") {
    if (state.slug && !recoveringDclose) {
      const receiptCheck = validateCheckReceipt(state, sessionId, attest?.testReceiptPath, args.cwd, args.cwdFlag);
      if (!receiptCheck.ok) return { code: 1, output: `orchestrate D: ${renderPhaseContext(state, sessionId)}; ${receiptCheck.reason} Nothing was written.` };
    }
    return closeCycle({
      args, state, sessionId, closePhaseId, cycleWorkPhaseId, commitHooks,
      context: renderPhaseContext(state, sessionId),
      recovery: recoveringDclose ? state.dcloseRecovery : null,
    }, sourceCwd);
  }
  return commitTransition(args, state, sessionId, result.state, planEdge.unit, cycleWorkPhaseId, planEdge.research, planDelta);
}

/** Execute a parsed orchestrate CLI command. Does its own state IO. Never throws. */
export function runOrchestrateCli(args: OrchestrateCliArgs | OrchestrateCliHelpArgs, commitHooks: OrchestrateCommitHooks = {}, nativeEnv: NodeJS.ProcessEnv = {}): CliResult {
  if ("help" in args) return { code: 0, output: renderOrchestrateHelp() };

  if (args.attestError && args.verb !== "status" && args.verb !== "reset") {
    const sessionIdForError = args.session && sessionFileExists(args.cwd, args.session) ? args.session : null;
    const stateForError = sessionIdForError ? readState(args.cwd, sessionIdForError) : null;
    const context =
      stateForError && sessionIdForError
        ? `${renderPhaseContext(stateForError, sessionIdForError)}; `
        : "";
    const hint = args.attestError.includes("missing valid from/to")
      ? renderAttestShapeHint(args.verb, stateForError?.phase ?? null, args.cwdFlag)
      : "";
    return { code: 1, output: `orchestrate ${args.verb}: ${context}${args.attestError}.${hint}` };
  }

  if (args.verb === "status") return runStatus(args, nativeEnv);
  const sessionId = resolveSession(args.cwd, args.session);
  if (!args.session) {
    return {
      code: 1,
      output: `orchestrate ${args.verb}: mutating verbs require an explicit --session. In a plain terminal use --session cli. The implicit most-recent-session fallback is disabled for writes: a concurrent or forked session must never mutate another session's FSM.`,
    };
  }

  if (!sessionId) {
    return { code: 1, output: `orchestrate ${args.verb}: no active session. In a plain terminal use --session cli` };
  }

  if (args.session && !sessionFileExists(args.cwd, sessionId) && !RESERVED_SESSION_KEYS.has(sessionId)) {
    return {
      code: 1,
      output: `orchestrate ${args.verb}: unknown session '${sessionId}' — no .codexclaw/sessions/${sessionId}.json exists. Run the command from the session's directory. In a plain terminal use --session cli.`,
    };
  }
  const state = readState(args.cwd, sessionId);
  if (args.verb === "reset") {
    const reset = resetCycle(state);
    if (!reset) return { code: 0, output: `orchestrate reset: ${renderPhaseContext(state, sessionId)}; already IDLE` };
    writeState(args.cwd, reset.state);
    appendLedger(args.cwd, reset.ledger);
    return { code: 0, output: `orchestrate reset: current=${state.phase} -> IDLE (session ${sessionId})` };
  }
  return runPhase(args, state, sessionId, commitHooks);
}
