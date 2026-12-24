/**
 * goalplan-cli.ts — `cxc loop <verb>` terminal surface (also `cxc goalplan`).
 *
 * The no-interview local-loop entry: `init --objective "<text>"` captures a REAL objective
 * directly (not a slug placeholder) and seeds a project-local goalplan under
 * `.codexclaw/goalplans/<slug>/`. `show` renders the current plan; `validate` is the read-only
 * quality gate (E8) that 040's Stop consults before a final D-close.
 *
 * codexclaw never writes the host goal DB — `init` only writes the local artifact. Arming a
 * host goal stays the MAIN session's job (see freeze GOAL_ACTIVATION_DIRECTIVE).
 *
 * Structural argv parsing only (no prompt grammar): verb is argv[0]; flags take the next token.
 */
import {
  addGoalplanTask,
  askGoalplanDecision,
  decideGoalplanDecision,
  linkGoalplanCriteria,
  openDecisionIdsForPhase,
  buildGoalplan,
  completeGoalplanTask,
  goalplanDefinitionIntegrityReasons,
  goalplanDependencyCompletionReasons,
  goalplanWriteLockStatus,
  meetGoalplanCriterion,
  readGoalplan,
  readGoalplanDetailed,
  readyTasks,
  readyWorkPhases,
  withGoalplanWriteLock,
  GoalplanExistsError,
  writeGoalplan,
  appendGoalplanLedger,
  validateGoalplan,
  isGoalplanComplete,
  remainingWorkPhases,
  unmetCriteria,
  type Goalplan,
  type GoalplanLifecycleResult,
  type GoalplanReadResult,
  type GoalplanWriteLockStatus,
} from "./goalplan.ts";
import { deriveSlug } from "./freeze.ts";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { isCanonicalSessionId, readState, readStateStrict, writeState } from "./state.ts";
import { evaluateCompletion, openCycle, schemaRefusal, validationContext } from "./completion.ts";
import { withCwd, withFlag } from "./cwd-flag.ts";
import { ambiguousCycle, resolveCycleWorkPhase } from "./cycle-work-phase.ts";
import { recoveryCard } from "./recovery-card.ts";
import { checkBoundSourceIdentity } from "./source-gate.ts";
import { resolveSessionSource } from "./session-source.ts";
import { applySteeringBatch } from "./steering.ts";
import { DurableStateDisabledError } from "./state-root.ts";
import { runPrRecord } from "./pr-record.ts";
import { newerThanInstallHint } from "./install-version.ts";

export type GoalplanVerb =
  | "init"
  | "show"
  | "validate"
  | "steer"
  | "add-criterion"
  | "add-work-phase"
  | "ready"
  | "add-task"
  | "complete-task"
  | "meet-criterion"
  | "ask"
  | "decide"
  | "link-criterion"
  | "cycle-work-phase"
  | "pr-record"
  | "finish"
  | "status"
  | "help";

export interface GoalplanCliArgs {
  verb: GoalplanVerb;
  cwd: string;
  /** --cwd as typed, repeated in every printed command. */
  cwdFlag?: string;
  objective?: string;
  slug?: string;
  criteria: string[];
  /**
   * 030.3: when set, `init` persists the derived slug into this session's state.json so
   * the goalplan is resolved strictly by `state.slug` (session-bound, never a
   * directory scan). Without it, `init` only writes the local artifact.
   */
  session?: string;
  /** `steer` only: a JSON batch, or a path to a file holding one. */
  batchJson?: string;
  /** `add-criterion`: the criterion surface (logic|web|tui|desktop). `init` rejects it. */
  surface?: string;
  /** True when --surface appeared at all, even without a value; init refuses it. */
  surfaceGiven?: boolean;
  /** `add-criterion` only; valid only with --surface desktop. */
  presented?: string;
  /**
   * `init` only: the schemaVersion the new plan DECLARES. Absent means
   * `DEFAULT_NEW_SCHEMA_VERSION` (1). 2 and 3 add a final-gate requirement that
   * no shipped verb can currently satisfy, so they are opt-in.
   */
  schemaVersion?: number;
  /** `init` only: why the bound, unfinished plan is given up. */
  supersede?: string;
  /** `add-work-phase`, `add-task`, `complete-task`, `meet-criterion`. */
  id?: string;
  title?: string;
  /**
   * 060 wp6: repeated `--depends-on`. One flag per prerequisite, so a comma-separated
   * value stays ONE id and lands on the dangling-reference check instead of being split
   * into two ids the plan never declared.
   */
  dependsOn?: string[];
  /** `add-task` / `complete-task`: which work phase owns the task. */
  workPhaseId?: string;
  workPhaseIds?: string[];
  question?: string;
  recommendation?: string;
  /** `ask`: options offered with the question; absent unless --option was given. */
  options?: string[];
  answer?: string;
  /** `complete-task`: the outcome evidence a done task must carry. */
  outcome?: string;
  /** `meet-criterion`: the captured evidence a met criterion must carry. */
  evidence?: string;
  /** `pr-record`: the pull request URL or number. */
  pr?: string;
  /**
   * `ready` only. Optional so the `--help` early return, which builds
   * `{ verb: "help", cwd, criteria: [] }`, still type-checks.
   */
  json?: boolean;
}

export interface GoalplanCliParseError {
  error: string;
}

const VERBS: ReadonlySet<string> = new Set<GoalplanVerb>([
  "init",
  "show",
  "validate",
  "steer",
  "add-criterion",
  "add-work-phase",
  "ready",
  "add-task",
  "complete-task",
  "meet-criterion",
  "ask",
  "decide",
  "link-criterion",
  "cycle-work-phase",
  "pr-record",
  "finish",
  "status",
]);

type GoalplanFlag =
  | "--objective" | "--slug" | "--criterion" | "--cwd" | "--session"
  | "--batch-json" | "--surface" | "--presented" | "--id" | "--title" | "--work-phase"
  | "--outcome" | "--schema-version" | "--evidence" | "--json" | "--depends-on"
  | "--question" | "--recommendation" | "--option" | "--answer" | "--pr" | "--supersede";

type VerbRule = {
  allowed: ReadonlySet<GoalplanFlag>;
  repeatable: ReadonlySet<GoalplanFlag>;
  usage: string;
};

const VERB_RULES: Readonly<Record<GoalplanVerb, VerbRule>> = {
  init: { allowed: new Set(["--objective", "--session", "--criterion", "--schema-version", "--supersede", "--cwd"]), repeatable: new Set(["--criterion"]), usage: "init --objective <text> [--session <id>] [--criterion <text>]... [--supersede <reason>] [--schema-version 1] [--cwd <path>]" },
  show: { allowed: new Set(["--slug", "--objective", "--session", "--cwd"]), repeatable: new Set(), usage: "show (--slug <slug> | --objective <text> | --session <id>) [--cwd <path>]" },
  validate: { allowed: new Set(["--slug", "--objective", "--session", "--cwd"]), repeatable: new Set(), usage: "validate (--slug <slug> | --objective <text> | --session <id>) [--cwd <path>]" },
  steer: { allowed: new Set(["--session", "--batch-json", "--cwd"]), repeatable: new Set(), usage: "steer [--session <id>] --batch-json <path-or-json> [--cwd <path>]" },
  "add-criterion": { allowed: new Set(["--session", "--criterion", "--surface", "--presented", "--cwd"]), repeatable: new Set(), usage: "add-criterion [--session <id>] --criterion <text> [--surface logic|web|tui|desktop] [--presented native] [--cwd <path>]" },
  "add-work-phase": { allowed: new Set(["--session", "--id", "--title", "--depends-on", "--criterion", "--cwd"]), repeatable: new Set(["--depends-on", "--criterion"]), usage: "add-work-phase [--session <id>] --id <id> --title <text> [--depends-on <id>]... [--criterion <criterion-id>]... [--cwd <path>]" },
  ready: { allowed: new Set(["--slug", "--objective", "--session", "--json", "--cwd"]), repeatable: new Set(), usage: "ready (--slug <slug> | --objective <text> | --session <id>) [--json] [--cwd <path>]" },
  "add-task": { allowed: new Set(["--session", "--work-phase", "--id", "--title", "--depends-on", "--cwd"]), repeatable: new Set(["--depends-on"]), usage: "add-task [--session <id>] --work-phase <id> --id <id> --title <text> [--depends-on <task-id>]... [--cwd <path>]" },
  "complete-task": { allowed: new Set(["--session", "--work-phase", "--id", "--outcome", "--cwd"]), repeatable: new Set(), usage: "complete-task [--session <id>] --work-phase <id> --id <id> --outcome <text> [--cwd <path>]" },
  "meet-criterion": { allowed: new Set(["--session", "--id", "--evidence", "--cwd"]), repeatable: new Set(), usage: "meet-criterion [--session <id>] --id <id> --evidence <text> [--cwd <path>]" },
  ask: { allowed: new Set(["--session", "--id", "--question", "--recommendation", "--option", "--work-phase", "--criterion", "--cwd"]), repeatable: new Set(["--option", "--work-phase", "--criterion"]), usage: "ask [--session <id>] --id <id> --question <text> [--recommendation <text>] [--option <text>]... [--work-phase <id>]... [--criterion <criterion-id>]... [--cwd <path>]" },
  decide: { allowed: new Set(["--session", "--id", "--answer", "--cwd"]), repeatable: new Set(), usage: "decide [--session <id>] --id <id> --answer <text> [--cwd <path>]" },
  "link-criterion": { allowed: new Set(["--session", "--work-phase", "--criterion", "--cwd"]), repeatable: new Set(["--criterion"]), usage: "link-criterion [--session <id>] --work-phase <id> --criterion <criterion-id>... [--cwd <path>]" },
  "cycle-work-phase": { allowed: new Set(["--session", "--work-phase", "--cwd"]), repeatable: new Set(), usage: "cycle-work-phase [--session <id>] --work-phase <id> [--cwd <path>]" },
  "pr-record": { allowed: new Set(["--session", "--pr", "--cwd"]), repeatable: new Set(), usage: "pr-record [--session <id>] --pr <url|number> [--cwd <path>]" },
  finish: { allowed: new Set(["--session", "--cwd"]), repeatable: new Set(), usage: "finish [--session <id>] [--cwd <path>]" },
  status: { allowed: new Set(["--session", "--cwd"]), repeatable: new Set(), usage: "status [--session <id>] [--cwd <path>]" },
  help: { allowed: new Set(), repeatable: new Set(), usage: "--help" },
};

/** Structural argv parse. argv excludes the `goalplan` kind token. */
export function parseGoalplanCliArgs(argv: string[], cwd: string): GoalplanCliArgs | GoalplanCliParseError {
  const verb = (argv[0] ?? "").toLowerCase();
  // #47: `--help` on a sibling command used to be reported as an unknown verb, so an
  // agent that followed `cxc --help`'s own pointer hit a non-zero exit and had to
  // discover every flag one rejection at a time. Same contract as orchestrate.
  if (verb === "help" || verb === "--help" || verb === "-h") {
    if (argv.length > 1) return { error: `help: unexpected argument '${argv[1]}'` };
    return { verb: "help", cwd, criteria: [] };
  }
  if (!VERBS.has(verb)) {
    return {
      error: `unknown loop verb '${argv[0] ?? ""}' (expected init|show|validate|steer|add-criterion|add-work-phase|ready|add-task|complete-task|meet-criterion|ask|decide|link-criterion|cycle-work-phase|pr-record|finish|status); run cxc loop --help. If a skill names this verb, ${newerThanInstallHint("that skill")}`,
    };
  }
  const selected = verb as GoalplanVerb;
  const rule = VERB_RULES[selected];
  const out: GoalplanCliArgs = { verb: selected, cwd, criteria: [], dependsOn: [], workPhaseIds: [] };
  const seen = new Set<GoalplanFlag>();
  const reject = (message: string): GoalplanCliParseError => ({ error: `${selected}: ${message}` });
  for (let i = 1; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith("--")) return reject(`unexpected positional argument '${token}'`);
    // Every value flag also takes `--flag=value`, the only way to pass a value
    // that itself starts with `--` (the space form treats that as a missing value).
    const eq = token.indexOf("=");
    const flag = (eq > 0 ? token.slice(0, eq) : token) as GoalplanFlag;
    const inlineValue = eq > 0 ? token.slice(eq + 1) : undefined;
    if (!rule.allowed.has(flag)) {
      if (selected === "init" && flag === "--surface") {
        return reject("--surface is not applied at init; use add-criterion --surface <logic|web|tui|desktop>. Nothing was written.");
      }
      return reject(`unknown flag '${token}'`);
    }
    if (seen.has(flag) && !rule.repeatable.has(flag)) return reject(`${flag} may be provided only once`);
    seen.add(flag);
    if (flag === "--json") {
      if (inlineValue !== undefined) return reject("--json takes no value");
      out.json = true;
      continue;
    }
    const value = inlineValue !== undefined ? inlineValue : argv[++i];
    const missing = inlineValue !== undefined
      ? inlineValue.length === 0
      : value === undefined || value.startsWith("--");
    if (missing) {
      if (flag === "--surface") return reject("--surface needs a value (logic|web|tui|desktop)");
      return reject(inlineValue !== undefined
        ? `${flag} requires a value`
        : `${flag} requires a value (use ${flag}=<value> for a value that starts with --)`);
    }
    switch (flag) {
      case "--objective": out.objective = value; break;
      case "--slug": out.slug = value; break;
      case "--criterion": out.criteria.push(value); break;
      case "--cwd": out.cwd = value; out.cwdFlag = value; break;
      case "--session": out.session = value; break;
      case "--batch-json": out.batchJson = value; break;
      case "--surface": out.surfaceGiven = true; out.surface = value; break;
      case "--presented": out.presented = value; break;
      case "--id": out.id = value; break;
      case "--title": out.title = value; break;
      case "--work-phase": {
        if (selected !== "ask") { out.workPhaseId = value; break; }
        const phaseId = value.trim();
        if (!phaseId) return reject("--work-phase requires one non-empty id");
        if (out.workPhaseIds!.includes(phaseId)) return reject(`--work-phase must not repeat id '${phaseId}'`);
        out.workPhaseIds!.push(phaseId);
        break;
      }
      case "--question": out.question = value; break;
      case "--recommendation": out.recommendation = value; break;
      case "--option": {
        const option = value.trim();
        if (!option) return reject("--option requires one non-empty value");
        const options = out.options ?? (out.options = []);
        if (options.includes(option)) return reject(`--option must not repeat '${option}'`);
        options.push(option);
        break;
      }
      case "--answer": out.answer = value; break;
      case "--pr": out.pr = value; break;
      case "--supersede":
        if (!value.trim()) return reject("--supersede requires the reason");
        out.supersede = value.trim();
        break;
      case "--outcome": out.outcome = value; break;
      case "--schema-version": {
        const parsed = Number(value);
        if (!Number.isFinite(parsed)) return reject("--schema-version requires a finite number");
        out.schemaVersion = parsed;
        break;
      }
      case "--evidence": out.evidence = value; break;
      case "--depends-on": {
        const dependency = value.trim();
        if (!dependency) return reject("--depends-on requires one non-empty prerequisite id");
        if (out.dependsOn!.includes(dependency)) return reject(`--depends-on must not repeat prerequisite id '${dependency}'`);
        out.dependsOn!.push(dependency);
        break;
      }
      default: return reject(`unknown flag '${flag}'`);
    }
  }
  return out;
}

export interface GoalplanCliResult {
  output: string;
  code: number;
}

function resolveSlug(args: GoalplanCliArgs): string | null {
  if (typeof args.slug === "string" && args.slug.length > 0) return deriveSlug(args.slug);
  if (typeof args.objective === "string" && args.objective.length > 0) return deriveSlug(args.objective);
  // #48: `loop init --session` already binds the slug into the session file, so a
  // later `show`/`validate` can recover it without the caller re-typing a
  // 47-character derived slug. This also makes the session the source of truth
  // when the same id has state in more than one tree.
  if (typeof args.session === "string" && args.session.length > 0) {
    const bound = readState(args.cwd, args.session).slug;
    if (typeof bound === "string" && bound.length > 0) return bound;
  }
  return null;
}

function renderPlan(plan: Goalplan, lock?: GoalplanWriteLockStatus): string {
  return renderPlanLines(plan, lock);
}

/** The command that binds a plan, for a session without one. */
function initCommand(session: string, cwdFlag?: string): string {
  return withCwd(`cxc loop init --session ${session}`, cwdFlag);
}

/** Mutations acknowledge persisted facts; show remains the full-plan retrieval path. */
function renderMutationReceipt(plan: Goalplan, verb: string, id: string, session?: string, cwdFlag?: string): string {
  const retrieval = session ? `--session ${session}` : `--slug "${plan.slug}"`;
  return `loop ${verb}: ${plan.slug} ${id} applied (phases=${plan.workPhases.length} remaining=${remainingWorkPhases(plan).length}, criteria=${plan.criteria.length} unmet=${unmetCriteria(plan).length}); full plan: ${withCwd(`cxc loop show ${retrieval}`, cwdFlag)}`;
}

/**
 * Turn a failed read into one sentence that names the actual failure.
 *
 * Every failure used to render as "no plan found at slug X", so a truncated write
 * and an absent plan were indistinguishable and the suggested remedy (`loop init`)
 * was wrong for half of them (issue #29).
 */
function describeReadFailure(read: GoalplanReadResult, verb: string, slug: string, cwdFlag?: string): string {
  const d = read.diagnostic;
  const detail =
    d?.kind === "absent"
      ? `no plan found at slug '${slug}' (${d.path} does not exist) - run \`${withCwd('cxc loop init --objective "..."', cwdFlag)}\``
      : d?.kind === "invalid-json"
        ? `the plan at ${d.path} is not valid JSON: ${d.detail}`
        : d?.kind === "invalid-shape"
          ? `the plan at ${d.path} is structurally invalid - field '${d.field}': ${d.detail}`
          : `the plan at ${d?.path ?? slug} could not be read: ${d?.kind === "unreadable" ? d.detail : "unknown"}`;
  return `loop ${verb}: ${detail}`;
}

/**
 * `steer` resolves its plan through the session binding rather than a slug flag:
 * steering targets whatever this session is actually working on.
 *
 * The session id must be canonical. State paths sanitize it, so `a/b` would
 * quietly resolve to session `a-b` and steer a different goal — silent data
 * corruption dressed up as a typo.
 */
function runSteer(args: GoalplanCliArgs): GoalplanCliResult {
  const session = (args.session ?? "").trim();
  if (session.length === 0) return { output: "loop steer: --session <id> is required", code: 1 };
  if (!isCanonicalSessionId(session)) {
    return {
      output: `loop steer: --session "${session}" is not a canonical session id — it would resolve to a different state file and steer another goal`,
      code: 1,
    };
  }
  const raw = (args.batchJson ?? "").trim();
  if (raw.length === 0) return { output: "loop steer: --batch-json <path-or-json> is required", code: 1 };

  let text = raw;
  if (!raw.startsWith("{")) {
    try {
      text = readFileSync(resolve(args.cwd, raw), "utf8");
    } catch (err) {
      return { output: `loop steer: could not read the batch at ${raw} (${err instanceof Error ? err.message : String(err)})`, code: 1 };
    }
  }
  let batch: unknown;
  try {
    batch = JSON.parse(text);
  } catch (err) {
    return { output: `loop steer: batch is not valid JSON (${err instanceof Error ? err.message : String(err)})`, code: 1 };
  }

  const slug = readState(args.cwd, session).slug;
  if (!slug) {
    return { output: `loop steer: session '${session}' has no bound goalplan — run \`${initCommand(session, args.cwdFlag)}\` first`, code: 1 };
  }

  const result = applySteeringBatch(args.cwd, slug, batch);
  switch (result.kind) {
    case "applied":
      return {
        output: result.warning
          ? `loop steer: applied ${result.entry.idempotencyKey} (${result.entry.summary})\n  warning: ${result.warning}`
          : `loop steer: applied ${result.entry.idempotencyKey} (${result.entry.summary})`,
        code: 0,
      };
    case "duplicate":
      return {
        output: `loop steer: ${result.entry.idempotencyKey} was already applied at ${result.entry.appliedAt} — nothing to do`,
        code: 0,
      };
    case "locked":
      return { output: `loop steer: ${result.reason}`, code: 1 };
    case "rejected":
      return { output: `loop steer: ${result.reason}`, code: 1 };
  }
}

/**
 * `add-criterion` and `add-work-phase` are thin sugar over applySteeringBatch:
 * that path already owns the lock, the idempotency key and the ledger entry, so a
 * second write path would be a second chance to corrupt the plan.
 */
const SURFACES: ReadonlySet<string> = new Set(["logic", "web", "tui", "desktop"]);
function runAddOp(args: GoalplanCliArgs): GoalplanCliResult {
  const session = (args.session ?? "").trim();
  if (session.length === 0) return { output: `loop ${args.verb}: --session <id> is required`, code: 1 };
  if (!isCanonicalSessionId(session)) {
    return {
      output: `loop ${args.verb}: --session "${session}" is not a canonical session id - it would resolve to a different state file and steer another goal`,
      code: 1,
    };
  }
  const slug = readState(args.cwd, session).slug;
  if (!slug) {
    return {
      output: `loop ${args.verb}: session '${session}' has no bound goalplan - run \`${initCommand(session, args.cwdFlag)}\` first`,
      code: 1,
    };
  }

  let op: Record<string, unknown>;
  let summary: string;
  let keyPrefix: string = args.verb;
  let keySource: string | undefined;
  if (args.verb === "add-criterion") {
    const scenario = (args.criteria[0] ?? "").trim();
    if (scenario.length === 0) {
      return { output: 'loop add-criterion: --criterion "<scenario>" is required', code: 1 };
    }
    if (args.surfaceGiven && args.surface === undefined) {
      return { output: "loop add-criterion: --surface needs a value (logic|web|tui|desktop)", code: 1 };
    }
    const surface = args.surface ?? "logic";
    if (!SURFACES.has(surface)) {
      return { output: `loop add-criterion: --surface must be logic|web|tui|desktop (got '${args.surface}')`, code: 1 };
    }
    if (args.presented !== undefined && (surface !== "desktop" || args.presented !== "native")) {
      return { output: "loop add-criterion: --presented native requires --surface desktop", code: 1 };
    }
    op = { kind: "add-criterion", scenario, surface, ...(args.presented === "native" ? { presented: "native" } : {}) };
    summary = scenario;
  } else {
    const id = (args.id ?? "").trim();
    const title = (args.title ?? "").trim();
    if (id.length === 0 || title.length === 0) {
      return { output: "loop add-work-phase: --id <id> and --title <text> are both required", code: 1 };
    }
    const dependsOn = args.dependsOn ?? [];
    const criteriaIds = args.criteria.map((criterionId) => criterionId.trim());
    if (criteriaIds.some((criterionId) => !criterionId) || new Set(criteriaIds).size !== criteriaIds.length) {
      return { output: "loop add-work-phase: --criterion requires distinct non-empty criterion ids", code: 1 };
    }
    op = { kind: "add-work-phase", id, title, ...(dependsOn.length > 0 ? { dependsOn } : {}), ...(criteriaIds.length > 0 ? { criteriaIds } : {}) };
    // dependsOn stays OUT of the summary so a phase registered without prerequisites keeps
    // the exact idempotency key it had before this upgrade. Re-running an old command must
    // still be recorded as a duplicate, not applied a second time.
    summary = `${id}: ${title}`;
    // A command that links criteria gets its own key namespace and a structured key
    // source, so no title text can collide with it and drop the link as a "duplicate".
    if (criteriaIds.length > 0) {
      keyPrefix = "add-work-phase-linked";
      keySource = JSON.stringify({ id, title, criteriaIds });
    }
  }

  // The idempotency key is content-derived, so re-running the same command is a
  // recorded duplicate rather than a second criterion with the same text.
  const key = `${keyPrefix}-${createHash("sha256").update(keySource ?? summary).digest("hex").slice(0, 12)}`;
  const result = applySteeringBatch(args.cwd, slug, {
    idempotencyKey: key,
    rationale: `cxc loop ${args.verb}`,
    evidence: summary,
    ops: [op],
  });
  switch (result.kind) {
    case "applied": {
      const id = args.verb === "add-work-phase" ? String(op.id) : result.plan.criteria.at(-1)!.id;
      return { output: renderMutationReceipt(result.plan, args.verb, id, session, args.cwdFlag), code: 0 };
    }
    case "duplicate":
      return { output: `loop ${args.verb}: already applied at ${result.entry.appliedAt} - nothing to do`, code: 0 };
    case "locked":
    case "rejected":
      return { output: `loop ${args.verb}: ${result.reason}`, code: 1 };
  }
}

/**
 * 060 wp6: "what can I run right now" as a first-class read, not a derivation the caller
 * has to redo. `loop status` consumes the SAME two helpers, so the two cannot disagree about
 * readiness.
 *
 * Integrity is checked FIRST. Listing ready items out of a plan with a duplicate id or a
 * dangling edge would hand back a confident answer computed from a graph the plan itself
 * rejects.
 */
function runReady(args: GoalplanCliArgs, plan: Goalplan): GoalplanCliResult {
  const reasons = [
    ...goalplanDefinitionIntegrityReasons(plan),
    ...goalplanDependencyCompletionReasons(plan),
  ];
  if (reasons.length > 0) {
    return {
      output: [`loop ready: ${plan.slug} has an invalid dependency graph`, ...reasons.map((r) => `  - ${r}`)].join("\n"),
      code: 1,
    };
  }

  const phases = readyWorkPhases(plan);
  const tasks = readyTasks(plan);
  const openDecisions = (plan.decisions ?? []).filter((decision) => decision.status === "open")
    .map(({ id, question, recommendation, options, askedAt }) => ({ id, question,
      ...(recommendation === undefined ? {} : { recommendation }),
      ...(options === undefined ? {} : { options }), askedAt }));
  const awaitingDecisions = plan.workPhases
    .filter((wp) => wp.status === "pending" || wp.status === "in_progress")
    .map((wp) => ({ workPhaseId: wp.id, decisionIds: openDecisionIdsForPhase(plan, wp).filter((id) =>
      (plan.decisions ?? []).some((decision) => decision.id === id && decision.status === "open")) }))
    .filter((entry) => entry.decisionIds.length > 0);
  if (args.json === true) {
    return {
      output: JSON.stringify({
        slug: plan.slug,
        // dependsOn is part of the answer: "wp-live is ready" and "wp-live is ready BECAUSE
        // wp-base is done" are different claims, and only the second one can be audited.
        readyWorkPhases: phases.map((wp) => ({
          id: wp.id,
          title: wp.title,
          status: wp.status,
          dependsOn: wp.dependsOn ?? [],
        })),
        readyTasks: tasks.map((entry) => ({
          workPhaseId: entry.workPhaseId,
          id: entry.task.id,
          title: entry.task.title,
        })),
        ...(plan.decisions === undefined ? {} : { openDecisions, awaitingDecisions }),
      }),
      code: 0,
    };
  }

  const lines = [`[codexclaw loop ready: ${plan.slug}]`];
  lines.push(phases.length > 0
    ? `readyWorkPhases: ${phases.map((wp) => `${wp.id} (${wp.title})`).join("; ")}`
    : "readyWorkPhases: none");
  lines.push(tasks.length > 0
    ? `readyTasks: ${tasks.map((entry) => `${entry.workPhaseId}/${entry.task.id} (${entry.task.title})`).join("; ")}`
    : "readyTasks: none");
  if (plan.decisions !== undefined) {
    lines.push(openDecisions.length > 0
      ? `openDecisions: ${openDecisions.map((decision) => `${decision.id} (${decision.question})`).join("; ")}`
      : "openDecisions: none");
    lines.push(awaitingDecisions.length > 0
      ? `awaitingDecisions: ${awaitingDecisions.map((entry) => `${entry.workPhaseId}: ${entry.decisionIds.join(", ")}`).join("; ")}`
      : "awaitingDecisions: none");
  }
  return { output: lines.join("\n"), code: 0 };
}

/** The phases that belong to one work-phase. */
const CYCLE_PHASES: ReadonlySet<string> = new Set(["A", "B", "C"]);

/**
 * Record the work-phase the user named for a cycle whose old state does not say. It never
 * replaces a recorded one, and it refuses a name that the ledger contradicts.
 */
function runCycleWorkPhase(args: GoalplanCliArgs): GoalplanCliResult {
  const refuse = (reason: string): GoalplanCliResult => ({ output: `loop cycle-work-phase: ${reason}`, code: 1 });
  const session = (args.session ?? "").trim();
  if (!session) return refuse("--session <id> is required outside a Codex session");
  if (!isCanonicalSessionId(session)) return refuse("session id is not canonical");
  const id = (args.workPhaseId ?? "").trim();
  if (!id) return refuse("--work-phase <id> is required");
  const slug = readState(args.cwd, session).slug;
  if (!slug) return refuse(`session '${session}' has no bound goalplan`);
  const locked = withGoalplanWriteLock<GoalplanCliResult>(args.cwd, slug, (plan) => {
    const state = readState(args.cwd, session);
    if (!CYCLE_PHASES.has(state.phase)) return refuse(`no cycle is open in A, B or C (phase ${state.phase}); P>A records the work-phase itself`);
    const cycle = resolveCycleWorkPhase(args.cwd, state, plan);
    const allowed = cycle.kind === "ambiguous" ? cycle.candidates : cycle.id === null ? [] : [cycle.id];
    if (!allowed.includes(id)) return refuse(`this cycle is for ${allowed.join(" or ") || "no work-phase of the plan"}, so '${id}' was not recorded`);
    if (state.cycleWorkPhaseId === undefined) writeState(args.cwd, { ...state, cycleWorkPhaseId: id });
    return { output: `loop cycle-work-phase: this cycle is for ${id}`, code: 0 };
  });
  return locked.kind === "ok" ? locked.value : refuse(locked.reason);
}

/** Record a host-submitted question, its answer, or a criterion link under the goalplan write lock. */
function runDecision(args: GoalplanCliArgs): GoalplanCliResult {
  const session = (args.session ?? "").trim();
  if (!session) return { output: `loop ${args.verb}: --session <id> is required`, code: 1 };
  if (!isCanonicalSessionId(session)) return { output: `loop ${args.verb}: session id is not canonical`, code: 1 };
  const slug = readState(args.cwd, session).slug;
  if (!slug) return { output: `loop ${args.verb}: session '${session}' has no bound goalplan - run \`${initCommand(session, args.cwdFlag)}\` first`, code: 1 };
  const id = (args.id ?? "").trim();
  if (args.verb === "ask" && (!id || !(args.question ?? "").trim())) {
    return { output: "loop ask: --id and non-empty --question are required", code: 1 };
  }
  if (args.verb === "decide" && (!id || !(args.answer ?? "").trim())) {
    return { output: "loop decide: --id and non-empty --answer are required", code: 1 };
  }
  type DecisionCommit = { kind: "rejected"; reason: string } | { kind: "changed" } | { kind: "unchanged"; reason: string };
  const locked = withGoalplanWriteLock<DecisionCommit>(args.cwd, slug, (plan) => {
    const result = args.verb === "ask"
      ? askGoalplanDecision(plan, {
          id, question: args.question!, recommendation: args.recommendation,
          ...(args.options === undefined ? {} : { options: args.options }),
          workPhaseIds: args.workPhaseIds ?? [], criterionIds: args.criteria, askedAt: new Date().toISOString(),
        })
      : args.verb === "decide"
        ? decideGoalplanDecision(plan, id, args.answer!, new Date().toISOString())
        : linkGoalplanCriteria(plan, args.workPhaseId ?? "", args.criteria);
    if (result.kind === "rejected") return { kind: "rejected", reason: result.reason };
    if (result.kind === "unchanged") return { kind: "unchanged", reason: result.reason };
    // State from before the record existed: fix the cycle's work-phase before the plan changes.
    const state = readState(args.cwd, session);
    if (state.cycleWorkPhaseId === undefined && CYCLE_PHASES.has(state.phase)) {
      const cycle = resolveCycleWorkPhase(args.cwd, state, plan);
      if (cycle.kind === "ambiguous") return { kind: "rejected", reason: ambiguousCycle(cycle.candidates, session, args.cwdFlag) };
      if (cycle.id !== null) writeState(args.cwd, { ...state, cycleWorkPhaseId: cycle.id });
    }
    writeGoalplan(args.cwd, result.plan);
    return { kind: "changed" };
  });
  if (locked.kind === "locked" || locked.kind === "unreadable") {
    return { output: `loop ${args.verb}: ${locked.reason}`, code: 1 };
  }
  if (locked.value.kind === "rejected") return { output: `loop ${args.verb}: ${locked.value.reason}`, code: 1 };
  if (locked.value.kind === "unchanged") return { output: `loop ${args.verb}: ${locked.value.reason}; nothing to do`, code: 0 };
  if (args.verb === "link-criterion") {
    return { output: `loop link-criterion: ${slug} ${args.workPhaseId} now lists ${args.criteria.join(", ")}`, code: 0 };
  }
  return { output: `loop ${args.verb}: ${slug} ${id} applied`, code: 0 };
}

/**
 * 060 wp6: the three lifecycle verbs share one locked read-modify-write.
 *
 * They all read the plan, apply one pure transition, then write. Giving each verb its own
 * critical section would be three chances to forget the lock; sharing one is why the lock
 * audit counts exactly one new locked write for all three.
 *
 * goalplan.json is the commit point. A failed ledger append returns success with a warning
 * rather than claiming the transition did not happen — the plan on disk already moved.
 */
function runLifecycle(args: GoalplanCliArgs): GoalplanCliResult {
  const session = (args.session ?? "").trim();
  if (session.length === 0) return { output: `loop ${args.verb}: --session <id> is required`, code: 1 };
  if (!isCanonicalSessionId(session)) {
    return {
      output: `loop ${args.verb}: --session "${session}" is not a canonical session id - it would resolve to a different state file and steer another goal`,
      code: 1,
    };
  }
  const slug = readState(args.cwd, session).slug;
  if (!slug) {
    return {
      output: `loop ${args.verb}: session '${session}' has no bound goalplan - run \`${initCommand(session, args.cwdFlag)}\` first`,
      code: 1,
    };
  }

  const id = (args.id ?? "").trim();

  let ledgerEvent: "task_done" | "criterion_met" | "dependency_registered" | null = null;
  let ledgerDetail = "";
  let transition: (plan: Goalplan) => GoalplanLifecycleResult;

  if (args.verb === "add-task") {
    const workPhaseId = (args.workPhaseId ?? "").trim();
    const title = (args.title ?? "").trim();
    // One sentence naming every required argument. Reporting them one rejection at a time
    // is what issue #31 was about: the caller pays a round trip per missing flag.
    if (workPhaseId.length === 0 || id.length === 0 || title.length === 0) {
      return { output: "loop add-task: --work-phase, --id, and non-empty --title are required", code: 1 };
    }
    const dependsOn = args.dependsOn ?? [];
    if (dependsOn.length > 0) {
      ledgerEvent = "dependency_registered";
      ledgerDetail = `task ${workPhaseId}/${id} depends on ${dependsOn.join(", ")}`;
    }
    transition = (plan) => addGoalplanTask(plan, workPhaseId, { id, title, dependsOn });
  } else if (args.verb === "complete-task") {
    const workPhaseId = (args.workPhaseId ?? "").trim();
    const outcome = (args.outcome ?? "").trim();
    if (workPhaseId.length === 0 || id.length === 0 || outcome.length === 0) {
      return { output: "loop complete-task: --work-phase, --id, and non-empty --outcome are required", code: 1 };
    }
    ledgerEvent = "task_done";
    ledgerDetail = outcome;
    transition = (plan) => completeGoalplanTask(plan, workPhaseId, id, outcome);
  } else {
    const evidence = (args.evidence ?? "").trim();
    if (id.length === 0 || evidence.length === 0) {
      return { output: "loop meet-criterion: --id and non-empty --evidence are required", code: 1 };
    }
    ledgerEvent = "criterion_met";
    ledgerDetail = evidence;
    transition = (plan) => meetGoalplanCriterion(plan, id, evidence);
  }

  type LifecycleCommit =
    | { kind: "missing" }
    | { kind: "refused"; reason: string }
    | { kind: "committed"; plan: Goalplan }
    // `unchanged` is the idempotent resubmission: the plan already carries this
    // transition. It exits 0 like a fresh apply, but it must NOT append a second
    // ledger row or the ledger would claim the task finished twice.
    | { kind: "unchanged"; reason: string };

  const locked = withGoalplanWriteLock<LifecycleCommit>(args.cwd, slug, () => {
    const plan = readGoalplan(args.cwd, slug);
    if (!plan) return { kind: "missing" };
    const result = transition(plan);
    if (result.kind === "rejected") return { kind: "refused", reason: result.reason };
    if (result.kind === "unchanged") return { kind: "unchanged", reason: result.reason };
    writeGoalplan(args.cwd, result.plan);
    return { kind: "committed", plan: result.plan };
  });

  if (locked.kind === "locked" || locked.kind === "unreadable") {
    return { output: `loop ${args.verb}: ${locked.reason}`, code: 1 };
  }
  const inner = locked.value;
  if (inner.kind === "missing") {
    const read = readGoalplanDetailed(args.cwd, slug);
    return { output: describeReadFailure(read, args.verb, slug, args.cwdFlag), code: 1 };
  }
  if (inner.kind === "refused") {
    return { output: `loop ${args.verb}: ${inner.reason}`, code: 1 };
  }
  if (inner.kind === "unchanged") {
    // The pure reason IS the message. Wrapping it in a second sentence would give the
    // same state two different wordings depending on which surface reported it.
    return { output: `loop ${args.verb}: ${inner.reason}; nothing to do`, code: 0 };
  }

  let warning = "";
  if (ledgerEvent) {
    try {
      appendGoalplanLedger(args.cwd, slug, {
        ts: new Date().toISOString(),
        slug,
        event: ledgerEvent,
        detail: ledgerDetail,
      });
    } catch (err) {
      warning = `\nwarning: goalplan state was committed, but ledger append failed: ${(err as Error)?.message ?? String(err)}`;
    }
  }
  return { output: `${renderMutationReceipt(inner.plan, args.verb, id, session, args.cwdFlag)}${warning}`, code: 0 };
}

function renderPlanLines(plan: Goalplan, lock?: GoalplanWriteLockStatus): string {
  const lines = [
    `[codexclaw loop: ${plan.slug}]`,
    `objective: ${plan.objective}`,
    `host: armed=${plan.host.armed} source=${plan.host.source}`,
    `workPhases: ${plan.workPhases.length} (remaining ${remainingWorkPhases(plan).length})`,
    `criteria: ${plan.criteria.length} (unmet ${unmetCriteria(plan).length})`,
    `complete: ${isGoalplanComplete(plan)}`,
  ];
  if (lock) {
    // 060 wp6: a stuck lock used to be invisible from the CLI, so a blocked write looked
    // like a hung command. The age is what tells a live holder from an abandoned one.
    lines.push(lock.exists
      ? `writeLock: present path=${lock.path} ageMs=${lock.ageMs}`
      : `writeLock: absent path=${lock.path}`);
  }
  for (const wp of plan.workPhases) {
    lines.push(`  - ${wp.id} [${wp.status}] ${wp.title}`);
  }
  for (const c of plan.criteria) {
    lines.push(`  - ${c.id} [${c.status}] ${c.scenario}`);
  }
  for (const decision of plan.decisions ?? []) {
    if (decision.status !== "open") continue;
    lines.push(`  - ${decision.id} [open] ${decision.question}`);
    if (decision.options !== undefined) {
      lines.push(`    options: ${decision.options.join(" | ")}${decision.recommendation === undefined ? "" : ` (recommended: ${decision.recommendation})`}`);
    }
    const waiting = plan.workPhases.filter((wp) => wp.awaitsDecision?.includes(decision.id));
    lines.push(`    waiting: ${waiting.map((wp) => wp.id).join(", ") || "none"}`);
  }
  return lines.join("\n");
}

/**
 * #47: every flag below used to be discoverable only by running the command and
 * reading the rejection, one missing argument at a time. The steer batch shape is
 * spelled out for the same reason.
 */
export function renderGoalplanHelp(): string {
  return [
    "cxc loop — durable goalplan for a multi-cycle PABCD loop",
    "",
    "Usage:",
    ...(["init", "show", "validate", "steer", "add-criterion", "add-work-phase", "ready", "add-task", "complete-task", "meet-criterion", "ask", "decide", "link-criterion", "cycle-work-phase", "pr-record", "finish", "status", "help"] as const)
      .map((verb) => `  cxc loop ${VERB_RULES[verb].usage}`),
    "",
    "Notes:",
    "  Omit --session inside Codex: the command verifies this session and creates its state.",
    "  In a plain terminal pass --session cli. show, validate, ready and status are read-only.",
    "  status prints where the loop stands and the next command. finish prints one line starting",
    "  LOOP DONE when every work phase and criterion is complete, and otherwise exits 1 with the reasons.",
    "  Unknown flags, stray positionals, missing values, and flags on the wrong verb are rejected before dispatch.",
    "  Every value flag also accepts --flag=value; use it for a value that starts with --.",
    "  The goalplan lives at <durable root>/goalplans/<slug>/goalplan.json (<cwd>/.codexclaw in",
    "  repo mode; `cxc state path` prints it), so --cwd matters when the process cwd is not",
    "  the workspace you are planning in.",
    "  Repeat --depends-on once per prerequisite; add-task accepts only existing task ids",
    "  from the same work phase; comma-separated values are one id.",
    "  complete-task requires non-empty outcome evidence and never replaces a stored outcome.",
    "  init refuses while a cycle is open or the bound plan is unfinished. --supersede \"<reason>\" gives up",
    "  an unfinished plan at IDLE: the old plan stays on disk and its ledger records the reason.",
    "  init creates schemaVersion 1. It refuses 2 and later, because they need a final review gate that",
    "  no command in this build records.",
    "  meet-criterion requires non-empty captured evidence for the same reason.",
    "  Send the question through the host first, then record it with ask; ask never sends a message.",
    "  Record the user's reply with decide. It changes only the decision record.",
    "  status says to wait for the user only when every remaining phase awaits an open decision AND every",
    "  unmet criterion is listed by one of those phases. Tie a criterion to its phase with",
    "  add-work-phase --criterion, ask --criterion (needs --work-phase) or link-criterion. A linked",
    "  criterion still has to be met with evidence before the loop can finish.",
    "  cycle-work-phase is only for a cycle opened by an older version, when status says that its work phase is",
    "  unknown. Ask the user which one it is; it never replaces a recorded one.",
    "  Repeat --option once per offered option; the recommendation must be one of them, and the answer stays free text.",
    "  pr-record checks the PR once with gh (merged, or open with every check passing). The record lets",
    "  B>C accept an unchanged source for this B. It does not count towards completion: every work phase",
    "  still closes through D and every criterion is met with evidence, which may be the PR URL.",
    "",
    "steer --batch-json expects an object with:",
    '  { "idempotencyKey": "<unique>", "rationale": "<why>", "evidence": "<proof>",',
    '    "ops": [ { "kind": "annotate", "note": "..." } ] }',
    "  op kinds: annotate | add-criterion | add-work-phase (all additive — steering",
    "  cannot weaken a completion criterion). add-work-phase takes optional",
    '  "dependsOn" and "criteriaIds" arrays of existing ids.',
  ].join("\n");
}

/** env is supplied by the terminal entry; it only selects the session identity shown by status. */
export function runGoalplanCli(args: GoalplanCliArgs, env: NodeJS.ProcessEnv = {}): GoalplanCliResult {
  try {
    return runGoalplanCliInner(args, env);
  } catch (err) {
    if (err instanceof DurableStateDisabledError) return { output: `loop: ${err.message}`, code: 1 };
    throw err;
  }
}

/** `finish` and `status`: where the loop stands. Neither writes, and neither touches the host goal. */
function runPosition(args: GoalplanCliArgs, env: NodeJS.ProcessEnv): GoalplanCliResult {
  const session = (args.session ?? "").trim();
  if (!session) return { output: `loop ${args.verb}: --session <id> is required outside a Codex session`, code: 1 };
  if (!isCanonicalSessionId(session)) return { output: `loop ${args.verb}: session id is not canonical`, code: 1 };
  const cwd = resolve(args.cwd);
  if (args.verb === "status") return recoveryCard({ cwd, cwdFlag: args.cwdFlag, sessionId: session, env, invokedFrom: process.cwd() });
  const completion = evaluateCompletion(cwd, session);
  if (completion.ok) {
    return { output: `LOOP DONE session=${session} slug=${completion.slug} phases=${completion.phases} criteria=${completion.criteria}`, code: 0 };
  }
  const status = withCwd("cxc loop status", args.cwdFlag);
  return {
    output: [
      `LOOP NOT DONE session=${session}`,
      ...completion.reasons.map((reason) => `  - ${reason.replace(/\s+/g, " ")}`),
      `next: ${env.CODEX_THREAD_ID === undefined ? withFlag(status, `--session ${session}`) : status}`,
    ].join("\n"),
    code: 1,
  };
}

/**
 * Why this session may not bind a new plan now, or null. Rebinding in the middle of work
 * would leave the open cycle and the old plan's criteria behind without a trace.
 */
function rebindRefusal(cwd: string, session: string, supersede: string | undefined): string | null {
  const { state, unreadable } = readStateStrict(cwd, session);
  if (unreadable) return "session state is unreadable; restore it";
  if (state.dcloseRecovery) return "a D close is unfinished; run the same D command again";
  // An Interview comes before its first plan, so it may bind one.
  const interviewing = state.phase === "I" && !state.slug;
  if (state.phase !== "IDLE" && !interviewing) {
    return `${openCycle(state.phase)} before binding another plan`;
  }
  const unfinished = state.slug !== "" && !evaluateCompletion(cwd, session).ok;
  if (supersede !== undefined) return unfinished ? null : "no unfinished goalplan is bound to this session; omit --supersede";
  return unfinished
    ? `the bound goalplan '${state.slug}' is not finished; continue it, or give it up with --supersede "<reason>"`
    : null;
}

function runGoalplanCliInner(args: GoalplanCliArgs, env: NodeJS.ProcessEnv): GoalplanCliResult {
  if (args.verb === "help") return { output: renderGoalplanHelp(), code: 0 };
  if (args.verb === "init") {
    const objective = (args.objective ?? "").trim();
    if (objective.length === 0) {
      return { output: "loop init: --objective \"<text>\" is required", code: 1 };
    }
    if (args.surfaceGiven) {
      return {
        output: "loop init: --surface is not applied at init; bind the plan with --session and register each surfaced criterion with cxc loop add-criterion --session <id> --criterion <text> --surface <logic|web|tui|desktop>\nNothing was written.",
        code: 1,
      };
    }
    const slug = deriveSlug(objective);
    const existing = readGoalplan(args.cwd, slug);
    if (existing) {
      return { output: `loop init: a plan already exists at slug '${slug}' (use show/validate). The slug comes from the objective's first 48 characters, so start a new objective differently.\nNothing was written.`, code: 1 };
    }
    const schema = schemaRefusal(Math.floor(args.schemaVersion ?? 1));
    if (schema) return { output: `loop init: --schema-version ${args.schemaVersion} is refused: ${schema}. Omit the flag.\nNothing was written.`, code: 1 };
    // #133: a BOUND plan promises a closable cycle. Refuse here when the source
    // identity cannot be resolved, rather than letting P->A->B->C succeed and then
    // stranding the session at C with no way to produce a testReceiptPath.
    // Guarded on --session: `loop init` without one writes the local artifact and
    // binds nothing, so it keeps its current behaviour. Same condition the slug
    // binding below uses.
    if (args.supersede !== undefined && !args.session) {
      return { output: "loop init: --supersede needs the session whose plan it replaces\nNothing was written.", code: 1 };
    }
    if (typeof args.session === "string" && args.session.length > 0) {
      const refusal = rebindRefusal(args.cwd, args.session, args.supersede);
      if (refusal) return { output: `loop init: ${refusal}\nNothing was written.`, code: 1 };
      const gate = checkBoundSourceIdentity(args.cwd, args.session);
      if (!gate.ok) {
        return { output: `loop init: ${gate.reason}\nNothing was written.`, code: 1 };
      }
    }
    let superseded = "";
    if (args.supersede !== undefined && args.session) {
      // First of all writes: a failure here leaves no new plan behind.
      const old = readState(args.cwd, args.session).slug;
      try {
        appendGoalplanLedger(args.cwd, old, {
          ts: new Date().toISOString(), slug: old, event: "plan_superseded", detail: `replaced by ${slug}: ${args.supersede}`,
        });
      } catch (err) {
        return { output: `loop init: could not record the reason in the ledger of '${old}': ${err instanceof Error ? err.message : String(err)}\nNothing was written.`, code: 1 };
      }
      superseded = `\nsuperseded: ${old}`;
    }
    const plan = buildGoalplan({
      objective,
      criteria: args.criteria.map((scenario) => ({ scenario })),
      schemaVersion: args.schemaVersion,
    });
    try {
      writeGoalplan(args.cwd, plan, { exclusive: true });
    } catch (err) {
      if (err instanceof GoalplanExistsError) {
        return { output: `loop init: a plan already exists at slug '${slug}' (use show/validate)`, code: 1 };
      }
      throw err;
    }
    appendGoalplanLedger(args.cwd, slug, {
      ts: new Date().toISOString(),
      slug,
      event: "created",
      detail: `init objective="${objective}" criteria=${args.criteria.length}`,
    });
    // 030.3: bind the slug to a session so the goalplan is resolved
    // strictly by state.slug (no directory-scan heuristic).
    if (typeof args.session === "string" && args.session.length > 0) {
      const state = readState(args.cwd, args.session);
      writeState(args.cwd, { ...state, slug });
    }
    return { output: renderMutationReceipt(readGoalplan(args.cwd, slug) ?? plan, "init", args.session ?? "unbound", args.session, args.cwdFlag) + superseded, code: 0 };
  }

  if (args.verb === "ready") {
    const session = (args.session ?? "").trim();
    // Checked BEFORE resolveSlug(): a non-canonical id would be sanitized into a
    // DIFFERENT session's state file, and this read-only verb would then print a plan
    // the caller never named. Fail before anything about that plan reaches the output.
    if (session.length > 0 && !isCanonicalSessionId(session)) {
      return { output: "loop ready: session id is not canonical", code: 1 };
    }
  }

  if (args.verb === "steer") return runSteer(args);
  if (args.verb === "ask" || args.verb === "decide" || args.verb === "link-criterion") return runDecision(args);
  if (args.verb === "cycle-work-phase") return runCycleWorkPhase(args);
  if (args.verb === "pr-record") {
    const result = runPrRecord(args.cwd, (args.session ?? "").trim(), args.pr ?? "");
    return { output: result.output, code: result.code };
  }

  if (args.verb === "add-criterion" || args.verb === "add-work-phase") return runAddOp(args);

  if (args.verb === "add-task" || args.verb === "complete-task" || args.verb === "meet-criterion") {
    return runLifecycle(args);
  }

  if (args.verb === "finish" || args.verb === "status") return runPosition(args, env);

  const slug = resolveSlug(args);
  if (!slug) {
    return {
      output: `loop ${args.verb}: --slug "<text>", --objective "<text>", or --session <id> (with a bound plan) is required`,
      code: 1,
    };
  }
  const plan = readGoalplan(args.cwd, slug);
  if (!plan) {
    // Issue #29: "no plan found" used to hide truncated writes and schema rejects.
    const read = readGoalplanDetailed(args.cwd, slug);
    return { output: describeReadFailure(read, args.verb, slug, args.cwdFlag), code: 1 };
  }

  if (args.verb === "show") {
    return { output: renderPlan(plan, goalplanWriteLockStatus(args.cwd, plan.slug)), code: 0 };
  }

  if (args.verb === "ready") return runReady(args, plan);

  // validate (E8 quality gate)
  // A read-only context, so `loop validate` can report on a schemaVersion 2 plan
  // instead of refusing every one of them for a missing context. Nothing here
  // mutates state; cxc loop finish is the consumer that decides completion.
  if (args.session) {
    try { resolveSessionSource(args.cwd, args.session); }
    catch (err) { return { code: 1, output: `loop validate: SOURCE-ROOT: ${err instanceof Error ? err.message : String(err)}` }; }
  } else if (plan.finalGate?.sourceIdentity?.sourceRoot) {
    return { code: 1, output: "loop validate: SOURCE-ROOT: pass --session <id> to validate a bound source worktree." };
  }
  const v = validateGoalplan(plan, validationContext(args.cwd, args.session));
  if (v.ok) {
    return { output: `[codexclaw loop validate: ${slug}] OK — complete + all met criteria carry evidence`, code: 0 };
  }
  return {
    output: [`[codexclaw loop validate: ${slug}] FAIL`, ...v.reasons.map((r) => `  - ${r}`)].join("\n"),
    code: 1,
  };
}
