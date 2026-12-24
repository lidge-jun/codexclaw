/**
 * scan-cli.ts — `cxc scan record` (260724 WP1, A-round H4).
 *
 * WHY: RESCAN_REINJECT_DIRECTIVE (hook.ts) has always instructed the model to
 * "record the scan round (cxc scan evidence)" — but no such subcommand ever
 * existed, `appendInterviewEvent` had zero production callers, and nothing
 * incremented `tracker.scanRounds`, so the I->P readiness soft-gate
 * (interview.ts evaluateInterviewGate) was only passable via `override:true`.
 * This module is the missing writer. It performs BOTH halves of the recording
 * contract (the gate reads the tracker cache, the ledger is the durable proof):
 *
 *   1. Append a `scan_completed` InterviewEvent to the per-session interview
 *      ledger (`.codexclaw/interviews/<id>.jsonl`), roundId derived via
 *      computeNextScanRound (monotonic, scanRounds+1).
 *   2. writeState: init the empty tracker when `state.interview` is null, then
 *      increment `scanRounds` AND set `lastScanRoundId = roundId` so the two
 *      counters never drift (A2-round B2).
 *
 * 260802 WP3 — the dimension writer. `captureInterviewAnswers` finally records
 * answers (WP2), but nothing READ them: `readQaEvents` had no production
 * consumer, so `tracker.dimensions` stayed unwritten, `selectMinds` tied every
 * dimension at "low" and fell back to canonical order, and each interview
 * question was generated with no accumulated context. `--derive` closes that
 * loop by folding captured answers into `known[]` and unanswered questions into
 * `unknown[]`. See devlog/_plan/260802_interview_answer_capture/020_*.md.
 *
 * Usage: scan record [--session <id>] [--contradictions N] [--high N]
 *          [--asked <questionId>=<text>] [--answer <questionId>=<text>]
 *          [--derive] [--map <questionId>=<dimension>]
 *          [--dim <dimension>=<level>] [--known <dimension>=<fact>]
 *          [--unknown <dimension>=<gap>] [--confidence <dimension>=<0..1>]
 */
import { appendInterviewEvent, readState, writeState, type State } from "./state.ts";
import {
  DIMENSIONS,
  DIMENSION_LEVELS,
  MAX_TRACKER_ARRAY,
  defaultInterview,
  type Dimension,
  type DimensionLevel,
  type DimensionScore,
  type InterviewTracker,
} from "./interview.ts";
import { readQaEvents, recordTypedQa, type TypedQa } from "./interview-ledger.ts";
import { computeNextScanRound } from "./rescan-coordinator.ts";

export interface ScanCliArgs {
  action: "record" | "help";
  sessionId: string;
  contradictionCount: number;
  highContradictionCount: number;
  cwd: string;
  /** Questions put to the user and replies received, typed by the main session. */
  asked?: TypedQa[];
  answers?: TypedQa[];
  /** Fold captured ledger answers into the tracker (WP3). */
  derive?: boolean;
  /** questionId -> dimension attribution for --derive. */
  map?: Record<string, Dimension>;
  /** Explicit level assertions; these win over derivation. */
  dims?: Partial<Record<Dimension, DimensionLevel>>;
  known?: Array<{ dimension: Dimension; text: string }>;
  unknown?: Array<{ dimension: Dimension; text: string }>;
  confidence?: Partial<Record<Dimension, number>>;
}

function isDimension(v: string): v is Dimension {
  return (DIMENSIONS as readonly string[]).includes(v);
}

function isLevel(v: string): v is DimensionLevel {
  return (DIMENSION_LEVELS as readonly string[]).includes(v);
}

/**
 * Split on the FIRST `=` only, so a fact may itself contain `=` or `:`
 * ("uses http://x?a=b"). Returns undefined when there is no separator.
 */
function splitPair(raw: string): { key: string; value: string } | undefined {
  const at = raw.indexOf("=");
  if (at <= 0) return undefined;
  return { key: raw.slice(0, at), value: raw.slice(at + 1) };
}

export function parseScanCliArgs(
  argv: string[],
  cwd: string,
): ScanCliArgs | { error: string } {
  const [action, ...rest] = argv;
  // #47: --help was an unknown action, and --cwd was rejected outright even though
  // orchestrate accepts it — which stranded a live session whose answer ledger lived
  // in a different tree from the process cwd.
  if (action === "help" || action === "--help" || action === "-h") {
    return {
      action: "help",
      sessionId: "",
      contradictionCount: 0,
      highContradictionCount: 0,
      cwd,
    };
  }
  if (action !== "record") {
    return { error: `unknown scan action '${action ?? ""}'; run cxc scan --help` };
  }
  let sessionId = "";
  let contradictionCount = 0;
  let highContradictionCount = 0;
  let derive = false;
  const asked: TypedQa[] = [];
  const answers: TypedQa[] = [];
  // Object.create(null): a question id like `toString` or `hasOwnProperty` would
  // otherwise resolve to an inherited function on a plain literal, defeating the
  // `if (!dim) continue` skip and crashing the derivation.
  const map: Record<string, Dimension> = Object.create(null) as Record<string, Dimension>;
  const dims: Partial<Record<Dimension, DimensionLevel>> = {};
  const known: Array<{ dimension: Dimension; text: string }> = [];
  const unknown: Array<{ dimension: Dimension; text: string }> = [];
  const confidence: Partial<Record<Dimension, number>> = {};
  let resolvedCwd = cwd;
  for (let i = 0; i < rest.length; i += 1) {
    const arg = rest[i];
    if (arg === "--session") {
      sessionId = rest[i + 1] ?? "";
      i += 1;
    } else if (arg === "--cwd") {
      // #47: orchestrate documents and accepts --cwd; scan rejected it, which
      // stranded a session whose answer ledger was in a different tree.
      resolvedCwd = rest[i + 1] ?? cwd;
      i += 1;
    } else if (arg === "--contradictions") {
      contradictionCount = Number.parseInt(rest[i + 1] ?? "", 10);
      i += 1;
    } else if (arg === "--high") {
      highContradictionCount = Number.parseInt(rest[i + 1] ?? "", 10);
      i += 1;
    } else if (arg === "--asked" || arg === "--answer") {
      const pair = splitPair(rest[i + 1] ?? "");
      if (!pair) return { error: `scan record: ${arg} expects <questionId>=<text>` };
      if (pair.value.trim().length === 0) return { error: `scan record: ${arg} text must not be empty` };
      (arg === "--asked" ? asked : answers).push({ questionId: pair.key, text: pair.value });
      i += 1;
    } else if (arg === "--derive") {
      derive = true;
    } else if (arg === "--map") {
      const pair = splitPair(rest[i + 1] ?? "");
      if (!pair) return { error: "scan record: --map expects <questionId>=<dimension>" };
      if (!isDimension(pair.value)) return { error: `scan record: unknown dimension '${pair.value}' (expected ${DIMENSIONS.join("|")})` };
      map[pair.key] = pair.value;
      i += 1;
    } else if (arg === "--dim") {
      const pair = splitPair(rest[i + 1] ?? "");
      if (!pair) return { error: "scan record: --dim expects <dimension>=<level>" };
      if (!isDimension(pair.key)) return { error: `scan record: unknown dimension '${pair.key}' (expected ${DIMENSIONS.join("|")})` };
      if (!isLevel(pair.value)) return { error: `scan record: invalid level '${pair.value}' (expected ${DIMENSION_LEVELS.join("|")})` };
      if (pair.value === "max") {
        // `max` satisfies readiness without any ledger backing, so a writer flag
        // that granted it would be the override with no attestation and no trail.
        //
        // Until 260825 this message named the override as the ONLY way onward,
        // because it was: the gate demanded `max` and nothing could write it. Now
        // the honest path exists, so name that first — an agent reaching for this
        // flag usually wants a ready interview, not a bypass.
        return {
          error:
            "scan record: --dim cannot set 'max'. To make a dimension count for I->P, ask a " +
            "question, record the answer, and attribute it: " +
            "`cxc scan record --asked <questionId>=<question> --answer <questionId>=<reply> --derive --map <questionId>=<dimension>`. " +
            "The gate re-reads the interview ledger, so a level with no answered question " +
            "behind it does not open P. If the interview genuinely is NOT complete, bypass it " +
            "deliberately: write {\"from\":\"I\",\"to\":\"P\",\"did\":\"<reason>\",\"override\":true} to a " +
            "file and run `cxc orchestrate P --attest-file <path>` (the file flag " +
            "is required on Windows) so the bypass is attested and recorded.",
        };
      }
      dims[pair.key] = pair.value;
      i += 1;
    } else if (arg === "--known" || arg === "--unknown") {
      const pair = splitPair(rest[i + 1] ?? "");
      if (!pair) return { error: `scan record: ${arg} expects <dimension>=<text>` };
      if (!isDimension(pair.key)) return { error: `scan record: unknown dimension '${pair.key}' (expected ${DIMENSIONS.join("|")})` };
      if (pair.value.length === 0) return { error: `scan record: ${arg} text must not be empty` };
      (arg === "--known" ? known : unknown).push({ dimension: pair.key, text: pair.value });
      i += 1;
    } else if (arg === "--confidence") {
      const pair = splitPair(rest[i + 1] ?? "");
      if (!pair) return { error: "scan record: --confidence expects <dimension>=<0..1>" };
      if (!isDimension(pair.key)) return { error: `scan record: unknown dimension '${pair.key}' (expected ${DIMENSIONS.join("|")})` };
      // Number() rather than parseFloat: "0.5abc" must be rejected, not silently
      // truncated to 0.5.
      const num = pair.value.trim().length === 0 ? Number.NaN : Number(pair.value);
      if (!Number.isFinite(num) || num < 0 || num > 1) return { error: `scan record: --confidence must be within [0,1], got '${pair.value}'` };
      confidence[pair.key] = num;
      i += 1;
    } else {
      return { error: `unknown argument '${arg}'` };
    }
  }
  if (!sessionId) return { error: "scan record: --session <id> is required outside a Codex session (mutating command, no latest-session fallback)" };
  if (!Number.isFinite(contradictionCount) || contradictionCount < 0) {
    return { error: "scan record: --contradictions must be a non-negative integer" };
  }
  if (!Number.isFinite(highContradictionCount) || highContradictionCount < 0) {
    return { error: "scan record: --high must be a non-negative integer" };
  }
  // Optional fields are omitted when unused, so a plain `scan record` parses to
  // exactly the shape it always did (the pre-existing equality test relies on it).
  return {
    action: "record",
    sessionId,
    contradictionCount,
    highContradictionCount,
    cwd: resolvedCwd,
    ...(asked.length > 0 ? { asked } : {}),
    ...(answers.length > 0 ? { answers } : {}),
    ...(derive ? { derive } : {}),
    ...(Object.keys(map).length > 0 ? { map } : {}),
    ...(Object.keys(dims).length > 0 ? { dims } : {}),
    ...(known.length > 0 ? { known } : {}),
    ...(unknown.length > 0 ? { unknown } : {}),
    ...(Object.keys(confidence).length > 0 ? { confidence } : {}),
  };
}

/** Append without duplicating; the caller's write path applies the array cap. */
function pushUnique(list: string[], text: string): string[] {
  return list.includes(text) ? list : [...list, text];
}

/**
 * Keep the FIRST MAX_TRACKER_ARRAY entries rather than the last. `writeState`'s
 * normalizeInterview caps with drop-oldest, which for interview knowns inverts
 * the value ordering: the earliest answers are the goal and the constraints,
 * while late entries are clarifications. Capping here keep-first also makes
 * re-deriving idempotent — under drop-oldest, `pushUnique` re-appends whatever
 * the cap already evicted, so repeated no-op derives rotate the window forever
 * and the tracker never reaches a fixed point.
 */
function capKeepFirst(list: string[]): string[] {
  return list.length <= MAX_TRACKER_ARRAY ? list : list.slice(0, MAX_TRACKER_ARRAY);
}

/**
 * Fold the captured QA ledger into per-dimension known/unknown sets. An answered
 * question becomes a known fact; a question asked but never answered becomes an
 * open gap. Attribution comes from `--map`; unmapped questions are skipped
 * rather than guessed, since a wrong dimension is worse than a missing one.
 */
function deriveFromLedger(
  cwd: string,
  sessionId: string,
  map: Record<string, Dimension>,
  dimensions: Record<Dimension, DimensionScore>,
): Record<Dimension, DimensionScore> {
  const events = readQaEvents(cwd, sessionId);
  if (events.length === 0) return dimensions;
  const questions = new Map<string, string>();
  const answers = new Map<string, string[]>();
  for (const ev of events) {
    if (ev.event === "question_asked" && ev.question) questions.set(ev.questionId, ev.question);
    if (ev.event === "answer_recorded" && Array.isArray(ev.answers)) {
      // Merge across turns: the same question id answered twice must keep both
      // answers, not last-write-wins.
      const prior = answers.get(ev.questionId) ?? [];
      answers.set(ev.questionId, ev.answers.reduce(pushUnique, prior));
    }
  }
  const next = { ...dimensions };
  for (const [questionId, questionText] of questions) {
    const dim = Object.prototype.hasOwnProperty.call(map, questionId) ? map[questionId] : undefined;
    if (!dim) continue; // unmapped: never guess an attribution
    const score = next[dim];
    const answered = answers.get(questionId);
    if (answered && answered.length > 0) {
      // An answered question retires its own gap: a resolved question must not
      // stay listed as unknown, or deriveLevel pins the dimension at mid forever.
      next[dim] = {
        ...score,
        known: capKeepFirst(answered.reduce(pushUnique, score.known)),
        unknown: score.unknown.filter((gap) => gap !== questionText),
      };
    } else {
      next[dim] = { ...score, unknown: capKeepFirst(pushUnique(score.unknown, questionText)) };
    }
  }
  return next;
}

/**
 * Coverage-derived level, ceiling "high".
 *
 * "max" is unreachable from here AND from `--dim`, which rejects it. No writer
 * produces it; it survives as the level that satisfies readiness without ledger
 * backing — a deliberate hand-assertion, not something a heuristic hands out.
 *
 * "high" says only that this dimension holds facts and lists no open gap. It does
 * NOT say the facts came from an interview: `--known goal=x` reaches "high" too.
 * The I->P gate checks provenance separately, in `dimensionsBackedByAnswers`.
 */
function deriveLevel(score: DimensionScore): DimensionLevel {
  // "low" means nothing is known about this dimension at all. An asked-but-
  // unanswered question is not nothing: naming the gap is itself progress, so a
  // dimension with only open gaps sits at "mid" rather than falling back to
  // "low". Facts plus remaining gaps is also "mid"; only facts with no open gap
  // reaches "high".
  if (score.known.length === 0 && score.unknown.length === 0) return "low";
  if (score.unknown.length > 0) return "mid";
  return "high";
}

export function runScanCli(args: ScanCliArgs): { output: string; code: number } {
  if (args.action === "help") {
    return {
      output: [
        "cxc scan — record an interview rescan round and fold answers into the tracker",
        "",
        "Usage:",
        "  cxc scan record [--session <id>] [--cwd <path>] [--contradictions N] [--high N]",
        "                  [--asked <questionId>=<question>]... [--answer <questionId>=<reply>]...",
        "                  [--derive] [--map <questionId>=<dimension>]...",
        "                  [--dim <dimension>=<level>]... [--known <dimension>=<text>]...",
        "                  [--unknown <dimension>=<text>]... [--confidence <dimension>=<0..1>]...",
        "  cxc scan --help",
        "",
        "Notes:",
        "  Omit --session inside Codex; a plain terminal must pass it, with no latest-session fallback.",
        "  --asked records a question you put to the user, --answer the reply; pick a short id. An answer",
        "  needs its question, recorded in the same or an earlier call. Record what the user really said.",
        "  --cwd matters when the answer ledger lives outside the process cwd:",
        "  answers are read from <durable root>/interviews/<session>.jsonl (<cwd>/.codexclaw in repo mode).",
        "  --derive folds recorded answers in; --map attributes a questionId to a dimension.",
        "  --derive is what makes a dimension count for I->P readiness: the gate re-reads the",
        "  ledger and requires an asked+answered+mapped question per dimension. --known records",
        "  a fact but lends no provenance, and --dim cannot set 'max'.",
      ].join("\n"),
      code: 0,
    };
  }
  try {
    const typed = recordTypedQa(args.cwd, args.sessionId, args.asked ?? [], args.answers ?? []);
    if (!typed.ok) return { output: `scan record: ${typed.error}. Nothing was written.`, code: 1 };
    const state: State = readState(args.cwd, args.sessionId);
    const tracker: InterviewTracker = state.interview ?? defaultInterview(0);
    const roundId = computeNextScanRound(tracker);
    appendInterviewEvent(args.cwd, {
      ts: new Date().toISOString(),
      sessionId: args.sessionId,
      event: "scan_completed",
      roundId,
      contradictionCount: args.contradictionCount,
      highContradictionCount: args.highContradictionCount,
      // Carry the attributions this round used. Without them the ledger records
      // that questions were answered but not which dimension each one settled,
      // and readiness cannot tell a derived level from a typed one.
      ...(args.derive && Object.keys(args.map ?? {}).length > 0 ? { map: { ...args.map } } : {}),
    });
    let dimensions = tracker.dimensions;
    let derivedCount = 0;
    // Only dimensions this invocation actually modified get their level
    // recomputed. Recomputing ALL of them would silently revert a prior
    // `--dim` assertion on the next unrelated `scan record`, because `--dim`
    // writes `level` without writing any known/unknown to justify it.
    const touched = new Set<Dimension>();
    if (args.derive) {
      const before = dimensions;
      dimensions = deriveFromLedger(args.cwd, args.sessionId, args.map ?? {}, dimensions);
      for (const d of DIMENSIONS) {
        const moved =
          dimensions[d].known.length !== before[d].known.length ||
          dimensions[d].unknown.length !== before[d].unknown.length;
        if (!moved) continue;
        derivedCount += 1;
        touched.add(d);
      }
    }
    for (const entry of args.known ?? []) {
      const score = dimensions[entry.dimension];
      dimensions = { ...dimensions, [entry.dimension]: { ...score, known: capKeepFirst(pushUnique(score.known, entry.text)) } };
      touched.add(entry.dimension);
    }
    for (const entry of args.unknown ?? []) {
      const score = dimensions[entry.dimension];
      dimensions = { ...dimensions, [entry.dimension]: { ...score, unknown: capKeepFirst(pushUnique(score.unknown, entry.text)) } };
      touched.add(entry.dimension);
    }
    // Recompute the touched levels from coverage AFTER the manual entries land,
    // so `--known` alone cannot leave a dimension claiming "low" (nothing known)
    // while holding a fact. Explicit `--dim` still wins below, and untouched
    // dimensions keep whatever level a previous invocation asserted.
    for (const d of touched) {
      const derivedLvl = deriveLevel(dimensions[d]);
      if (dimensions[d].level !== derivedLvl && dimensions[d].level !== "max") {
        dimensions = { ...dimensions, [d]: { ...dimensions[d], level: derivedLvl } };
      }
    }
    for (const [dim, value] of Object.entries(args.confidence ?? {})) {
      const d = dim as Dimension;
      dimensions = { ...dimensions, [d]: { ...dimensions[d], confidence: value as number } };
    }
    // Explicit level assertions land last so they win over derivation.
    for (const [dim, level] of Object.entries(args.dims ?? {})) {
      const d = dim as Dimension;
      dimensions = { ...dimensions, [d]: { ...dimensions[d], level: level as DimensionLevel } };
    }
    const nextTracker: InterviewTracker = {
      ...tracker,
      dimensions,
      scanRounds: roundId,
      lastScanRoundId: roundId,
    };
    writeState(args.cwd, { ...state, interview: nextTracker });
    // A `--derive` with no `--map` skips every question and silently writes an
    // empty tracker -- the original blank-slate bug wearing a passing exit code.
    // Say so out loud rather than reporting success.
    const mapped = Object.keys(args.map ?? {}).length;
    let derived = "";
    if (args.derive) {
      derived = `, derived=${derivedCount} dimension(s) from the answer ledger`;
      if (derivedCount === 0) {
        derived +=
          mapped === 0
            ? " — WARNING: no --map given, so every question was skipped and the tracker stays empty."
            : " — WARNING: nothing matched; check that --map ids match the ledger's questionIds.";
      }
    }
    return {
      output: `scan record: round ${roundId} recorded for session ${args.sessionId} (contradictions=${args.contradictionCount}, high=${args.highContradictionCount}${derived})`
        // Assumption records cite these ids.
        + typed.answerEventIds.map((eventId) => `\nanswer: ${eventId}`).join(""),
      code: 0,
    };
  } catch (err) {
    return {
      output: `scan record failed: ${err instanceof Error ? err.message : String(err)}`,
      code: 1,
    };
  }
}
