import { ensureCodexclawDir, ensureDurableDir } from "./codexclaw-dir.js";
import { DurableStateDisabledError, durableDir, ensurePrivacyExcludes } from "./state-root.js";
import { existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync, linkSync, rmSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { isAbsolute, join, resolve } from "node:path";
import { renameWithRetry } from "./atomic-write.js";
import {                        reconstructInterview, normalizeInterview, isInterviewReady } from "./interview.js";

import { reconstructPlanEntry,                } from "./plan-delta.js";
import { splitLines } from "./text-lines.js";



export const WORK_CLASS_RE = /^C[0-5]$/;
// Work phases run the IPABCD cycle; IDLE is the closed/rest state a cycle returns to.
export const WORK_PHASES                   = ["I", "P", "A", "B", "C", "D"];
export const ALL_PHASES                   = ["IDLE", ...WORK_PHASES];







/**
 * 050 wp5 §48: what a D-close recorded about itself before it started writing.
 * A retry replays the SAME decision instead of recomputing one from a plan file that
 * cannot say whether the earlier commit landed.
 */








































































































export const STATE_DIR = ".codexclaw";
export const SESSIONS_SUBDIR = "sessions";
export const LEDGER_FILE = "ledger.jsonl";
/** 131/D2': per-session interview scan-evidence ledger (durable source of record). */
export const INTERVIEWS_SUBDIR = "interviews";

export function sanitizeKey(value        )         {
  const sanitized = (value ?? "").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
  return sanitized.length > 0 ? sanitized : "missing";
}

/**
 * Reject values that state-path sanitization would rewrite, so state is never
 * published under a different or colliding key.
 */
export function isCanonicalSessionId(value        )          {
  return value.length > 0 && sanitizeKey(value) === value;
}

/**
 * SOURCE-DELTA-01 (050): rebuild a persisted SourceIdentity, or null when the shape
 * is not one we wrote. A half-parsed identity is worse than none — it would compare
 * unequal against everything and refuse every B>C.
 */
function reconstructSourceIdentity(raw         )                        {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw                           ;
  if (o.kind !== "resolved" && o.kind !== "unavailable") return null;
  if (typeof o.commitSha !== "string") return null;
  if (typeof o.capturedAt !== "string") return null;
  // Strict, because a half-parsed identity is actively harmful: coercing dirty:"yes"
  // to false produced a "clean" snapshot that compared equal to a clean tree and
  // refused a B>C that had every right to pass.
  if (typeof o.dirty !== "boolean") return null;
  if (o.treeHash !== undefined && typeof o.treeHash !== "string") return null;
  if (o.dirty === true && typeof o.treeHash !== "string") return null;
  const id                 = {
    kind: o.kind,
    commitSha: o.commitSha,
    dirty: o.dirty,
    capturedAt: o.capturedAt,
  };
  if (typeof o.treeHash === "string") id.treeHash = o.treeHash;
  if (o.sourceRoot !== undefined) {
    if (typeof o.sourceRoot !== "string" || !isAbsolute(o.sourceRoot)) return null;
    id.sourceRoot = o.sourceRoot;
  }
  return id;
}

export function defaultState(sessionId        , slug = "")        {
  return {
    phase: "IDLE",
    sessionId,
    slug,
    updatedAt: new Date().toISOString(),
    flags: { interview: false, auditPassed: false, checkPassed: false },
    supersededBy: null,
    interview: null,
    phaseEntrySource: null,
    planUnit: null,
    checkEpoch: null,
    dcloseRecovery: null,
  };
}

function sessionsDir(cwd        )         {
  return join(cwd, STATE_DIR, SESSIONS_SUBDIR);
}

export function statePath(cwd        , sessionId        )         {
  return join(sessionsDir(cwd), `${sanitizeKey(sessionId)}.json`);
}

/**
 * #48: session files live at `<cwd>/.codexclaw/sessions/<id>.json`, so the SAME
 * `--session` id resolves to different state depending on where the process was
 * started. A Codex thread whose cwd is one tree while its work is in another then
 * interviews one FSM and orchestrates the other, and `status` reports IDLE for a
 * cycle that is genuinely in flight elsewhere.
 *
 * Changing the storage location would break every existing session, so instead we
 * make the split VISIBLE: look for the same id in the nearest plausible sibling
 * roots and report what was found. Detection only — nothing is read from or
 * written to the other tree.
 */
export function findForeignSessionCopies(
  cwd        ,
  sessionId        ,
  candidates          ,
)           {
  const mine = resolve(statePath(cwd, sessionId));
  const seen = new Set        ([mine]);
  const found           = [];
  for (const root of candidates) {
    if (typeof root !== "string" || root.length === 0) continue;
    let candidate        ;
    try {
      candidate = resolve(statePath(root, sessionId));
    } catch {
      continue;
    }
    if (seen.has(candidate)) continue;
    seen.add(candidate);
    if (existsSync(candidate)) found.push(candidate);
  }
  return found;
}

/**
 * Create a missing IDLE state without resetting an existing one.
 *
 * The complete default is written beside the final path before an exclusive hard
 * link publishes it. `linkSync` is atomic at the destination: concurrent
 * commands race safely, and an existing valid OR corrupt file is never
 * normalized or overwritten here. Later FSM mutations continue to own recovery
 * through readState/writeState.
 */
export function ensureState(
  cwd        ,
  sessionId        ,
  link                                              = linkSync,
)          {
  if (!isCanonicalSessionId(sessionId)) {
    throw new TypeError("sessionId must be a canonical state key");
  }
  const dir = sessionsDir(cwd);
  ensureCodexclawDir(cwd);
  // 261020: local/external/none keep the checkout's .codexclaw and codexclaw.json out of git.
  ensurePrivacyExcludes(cwd);
  mkdirSync(dir, { recursive: true });
  const finalPath = statePath(cwd, sessionId);
  const tmp = `${finalPath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    writeFileSync(tmp, JSON.stringify(defaultState(sessionId), null, 2), { flag: "wx" });
    try {
      link(tmp, finalPath);
      return true;
    } catch (err) {
      const code = err && typeof err === "object" && "code" in err ? String(err.code) : "";
      if (code === "EEXIST") return false;
      // Hard links need NTFS and a single volume. FAT32/exFAT sticks (and some
      // mounted shares) answer EPERM/ENOTSUP/EXDEV instead, and a throw here
      // would stop the first command of a session (defect #13).
      if (code === "EPERM" || code === "ENOTSUP" || code === "EXDEV") {
        try {
          // "wx" gives the same exclusive-create semantics without hard links.
          writeFileSync(finalPath, JSON.stringify(defaultState(sessionId), null, 2), { flag: "wx" });
          return true;
        } catch (fallbackErr) {
          const fallbackCode =
            fallbackErr && typeof fallbackErr === "object" && "code" in fallbackErr
              ? String(fallbackErr.code)
              : "";
          if (fallbackCode === "EEXIST") return false;
          throw fallbackErr;
        }
      }
      throw err;
    }
  } finally {
    rmSync(tmp, { force: true });
  }
}

export function readState(cwd        , sessionId        )        {
  return readStateStrict(cwd, sessionId).state;
}

/**
 * readState with the failure reason preserved.
 *
 * `readState` maps EVERY failure — absent file, unreadable file, corrupt JSON — onto a
 * clean default. For advisory fields that is the right, non-throwing behavior and it is
 * relied on everywhere. But a clean default also means "no unresolved verdicts", so a
 * security gate that reads it cannot tell "nothing to report" from "cannot tell".
 * Callers that must fail closed use this and treat `unreadable` as denial.
 */
/**
 * 050 wp5 §50/§51: rebuild the recovery marker with the same strictness as every other
 * persisted field. An absent or malformed `nextWorkPhaseId` is preserved as `legacy`
 * rather than promoted to an explicit null: `null` is an authoritative "this close had
 * no successor", and laundering damage into it would let a corrupt marker skip a real
 * successor.
 */
function reconstructDcloseRecovery(raw         , sessionId        )                              {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const marker = raw                           ;
  if (marker.sessionId !== sessionId) return null;
  if (typeof marker.checkEpoch !== "string" || marker.checkEpoch.length === 0) return null;
  if (typeof marker.closedWorkPhaseId !== "string" || marker.closedWorkPhaseId.length === 0) return null;
  // §50: an ABSENT key is a pre-§48 marker and must not be folded into an explicit
  // null. Measured: reading it as null nulls the cursor on a plan whose commit already
  // landed, and reading it as "no decision" does the same, and the target status cannot
  // tell the two histories apart. So it is preserved as legacy and refused later.
  const recorded = Object.hasOwn(marker, "nextWorkPhaseId") ? marker.nextWorkPhaseId : undefined;
  if (recorded === undefined) {
    return {
      sessionId,
      checkEpoch: marker.checkEpoch,
      closedWorkPhaseId: marker.closedWorkPhaseId,
      nextWorkPhaseId: null,
      legacy: true,
    };
  }
  // §51: a present-but-malformed value must NOT become an explicit null. `null` is an
  // authoritative "this close had no successor", so promoting a number, an object, or an
  // empty string to it would let a corrupt marker skip a real successor. Mark it the same
  // way as a pre-field marker: unreadable intent, hand it to a human.
  if (recorded !== null && (typeof recorded !== "string" || recorded.length === 0)) {
    return {
      sessionId,
      checkEpoch: marker.checkEpoch,
      closedWorkPhaseId: marker.closedWorkPhaseId,
      nextWorkPhaseId: null,
      legacy: true,
    };
  }
  return {
    sessionId,
    checkEpoch: marker.checkEpoch,
    closedWorkPhaseId: marker.closedWorkPhaseId,
    // Every other shape was routed to `legacy` above, so this is a non-empty string or
    // an explicit null. The guard narrows the value rather than asserting it.
    nextWorkPhaseId: typeof recorded === "string" ? recorded : null,
  };
}

export function matchesDcloseRecovery(
  state       ,
  closePhaseId        ,
)                                                            {
  const marker = state.dcloseRecovery;
  return marker !== null
    && marker.sessionId === state.sessionId
    && marker.checkEpoch === state.checkEpoch
    && marker.closedWorkPhaseId === closePhaseId;
}

function reconstructWorkClass(phase       , raw         )                                                          {
  if (phase === "IDLE") return raw !== undefined ? { workClass: null } : {};
  if (typeof raw === "string" && WORK_CLASS_RE.test(raw)) return { workClass: raw              };
  return {};
}

export function readStateStrict(cwd        , sessionId        )                                        {
  try {
    const p = statePath(cwd, sessionId);
    // No existsSync preflight: it collapses ENOTDIR/EACCES/dangling-parent into
    // "false", which would report a real storage failure as a clean absence — the
    // exact fail-open this function exists to prevent. Read, then classify the errno.
    let raw        ;
    try {
      raw = readFileSync(p, "utf8");
    } catch (err) {
      const code = (err                         )?.code;
      // ENOENT is a genuine "this session never wrote state" and stays clean.
      return { state: defaultState(sessionId), unreadable: code !== "ENOENT" };
    }
    const parsed = JSON.parse(raw)                         ;
    if (!parsed || typeof parsed.phase !== "string" || !ALL_PHASES.includes(parsed.phase         )) {
      return { state: defaultState(sessionId), unreadable: true };
    }
    const base = defaultState(sessionId, typeof parsed.slug === "string" ? parsed.slug : "");
    // strict reconstruction: only known fields survive (omo-style discipline, no unknown-key passthrough)
    const dcloseRecovery = reconstructDcloseRecovery(parsed.dcloseRecovery, sessionId);
    const keepDcloseEpoch = parsed.phase === "IDLE" && dcloseRecovery !== null;
    const rebuilt        = {
      phase: parsed.phase         ,
      sessionId,
      slug: base.slug,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : base.updatedAt,
      flags: {
        // HIGH-1: derive from the tracker (single source of truth); a persisted
        // true flag cannot override a non-ready tracker.
        interview: isInterviewReady(reconstructInterview(parsed.interview)),
        auditPassed: parsed.flags?.auditPassed === true,
        checkPassed: parsed.flags?.checkPassed === true,
      },
      supersededBy: typeof parsed.supersededBy === "string" ? parsed.supersededBy : null,
      interview: reconstructInterview(parsed.interview),
      ...(parsed.phase !== "IDLE" && typeof parsed.reviewBase === "string" && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(parsed.reviewBase)
        ? { reviewBase: parsed.reviewBase } : {}),
      phaseEntrySource: parsed.phase === "B" ? reconstructSourceIdentity(parsed.phaseEntrySource) : null,
      // #315: present only while a plan entry is held, so a state that never reached B
      // keeps its exact persisted shape.
      ...((parsed.phase === "B" || parsed.phase === "C") && reconstructPlanEntry(parsed.phaseEntryPlan)
        ? { phaseEntryPlan: reconstructPlanEntry(parsed.phaseEntryPlan) } : {}),
      ...(typeof parsed.boundSourceRoot === "string" && isAbsolute(parsed.boundSourceRoot) ? { boundSourceRoot: parsed.boundSourceRoot } : {}),
      ...((parsed.phase === "A" || parsed.phase === "B" || parsed.phase === "C")
        && typeof parsed.cycleWorkPhaseId === "string" && parsed.cycleWorkPhaseId.length > 0
        ? { cycleWorkPhaseId: parsed.cycleWorkPhaseId } : {}),
      ...reconstructWorkClass(parsed.phase         , parsed.workClass),
      // 060: only A can hold the plan unit, set at P>A and consumed at A>B.
      planUnit: parsed.phase === "A" && typeof parsed.planUnit === "string" && parsed.planUnit.length > 0 ? parsed.planUnit : null,
      // 075: only C can hold a check binding — minted at B>C, consumed at C>D.
      // 050 wp5: a D-close marker keeps its check epoch alive into IDLE. The marker is
      // written before the plan commit and cleared after both ledgers are paid, so a
      // retry must still be able to match the epoch the first attempt ran under.
      checkEpoch:
        (parsed.phase === "C" || keepDcloseEpoch)
          && typeof parsed.checkEpoch === "string"
          && parsed.checkEpoch.length > 0
          ? parsed.checkEpoch
          : null,
      dcloseRecovery,
    };
    return { state: rebuilt, unreadable: false };
  } catch {
    // Unreadable bytes: the caller decides whether that is benign.
    return { state: defaultState(sessionId), unreadable: true };
  }
}

export function writeState(cwd        , next       )       {
  const dir = sessionsDir(cwd);
  ensureCodexclawDir(cwd);
  mkdirSync(dir, { recursive: true });
  const finalPath = statePath(cwd, next.sessionId);
  const tmp = `${finalPath}.${process.pid}.${Date.now()}.tmp`;
  try {
    // T2: cap tracker arrays on the write side so oversized in-memory trackers
    // never reach the hot session JSON.
    const normalized = {
      ...next,
      ...(next.phase === "IDLE" && next.workClass !== undefined ? { workClass: null } : {}),
      interview: normalizeInterview(next.interview),
      updatedAt: new Date().toISOString(),
    };
    writeFileSync(tmp, JSON.stringify(normalized, null, 2));
    renameWithRetry(tmp, finalPath);
  } catch (err) {
    try {
      rmSync(tmp, { force: true });
    } catch {
      // best-effort cleanup of orphan tmp; ignore
    }
    throw err;
  }
}

export function appendLedger(cwd        , entry             )       {
  // The transition ledger is DURABLE (state-root.ts). Mode none skips it rather than
  // failing the transition that is being recorded.
  let dir        ;
  try {
    dir = ensureDurableDir(cwd);
  } catch (err) {
    if (err instanceof DurableStateDisabledError) return;
    throw err;
  }
  mkdirSync(dir, { recursive: true });
  appendFileSync(join(dir, LEDGER_FILE), `${JSON.stringify(entry)}\n`);
}

/** Every row of a ledger; a missing file has none, and a damaged row throws. */
export function readJsonlObjects(path        )                                 {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line)                           );
}

/** The durable transition ledger path for cwd (state-root.ts). */
export function ledgerPath(cwd        )         {
  return join(durableDir(cwd), LEDGER_FILE);
}

/** 131/D2': a recorded interview scan event (durable scan-evidence). */


/**
 * The complete set of scan-event kinds. The per-session interview ledger
 * (`.codexclaw/interviews/<id>.jsonl`) is SHARED with Q/A capture events
 * (`question_asked`/`answer_recorded`, written by interview-ledger.ts), so the scan
 * reader must filter to these kinds — a blind parse would misread Q/A rows as scan
 * evidence (L20 / G3).
 */
export const SCAN_EVENT_KINDS                      = new Set                    ([
  "scan_started",
  "scan_completed",
  "rescan_completed",
]);
























function interviewsDir(cwd        )         {
  return join(durableDir(cwd), INTERVIEWS_SUBDIR);
}

function interviewLedgerPath(cwd        , sessionId        )         {
  return join(interviewsDir(cwd), `${sanitizeKey(sessionId)}.jsonl`);
}

/**
 * 131/D2': append a scan event to the per-session interview ledger. This is the durable
 * source of record for "a contradiction scan ran"; the tracker's scanRounds is a cache.
 */
export function appendInterviewEvent(cwd        , entry                )       {
  const dir = interviewsDir(cwd);
  try {
    ensureDurableDir(cwd);
  } catch (err) {
    if (err instanceof DurableStateDisabledError) return;
    throw err;
  }
  mkdirSync(dir, { recursive: true });
  appendFileSync(interviewLedgerPath(cwd, entry.sessionId), `${JSON.stringify(entry)}\n`);
}

/**
 * 131/D2': read recorded interview SCAN events (best-effort; missing file -> []).
 *
 * The ledger file is shared with Q/A capture events (interview-ledger.ts), so this
 * filters to rows whose `event` is a scan kind AND that carry the structural scan
 * fields (mirrors readQaEvents() robustness). Q/A rows and malformed lines are skipped
 * rather than misread as scan evidence (L20 / G3).
 */
export function readInterviewEvents(cwd        , sessionId        )                   {
  let raw        ;
  try {
    raw = readFileSync(interviewLedgerPath(cwd, sessionId), "utf8");
  } catch {
    return [];
  }
  const out                   = [];
  for (const line of splitLines(raw)) {
    const t = line.trim();
    if (t.length === 0) continue;
    try {
      const o = JSON.parse(t)           ;
      if (
        typeof o === "object" && o !== null && !Array.isArray(o) &&
        SCAN_EVENT_KINDS.has((o                       ).event          ) &&
        typeof (o                         ).roundId === "number" &&
        typeof (o                                    ).contradictionCount === "number"
      ) {
        out.push(o                  );
      }
    } catch {
      // skip malformed line
    }
  }
  return out;
}
