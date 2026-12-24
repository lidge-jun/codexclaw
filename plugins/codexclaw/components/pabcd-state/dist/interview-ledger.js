import { ensureDurableDir } from "./codexclaw-dir.js";
import { DurableStateDisabledError, durableDir } from "./state-root.js";
/**
 * interview-ledger.ts — durable interview question/answer record (L12 / 120, WP4).
 *
 * The scan-evidence ledger (state.ts appendInterviewEvent) records that a
 * contradiction scan ran. THIS module records the other half of the interview
 * loop: the questions asked and the answers the user gave, typed by the main session
 * through `cxc scan record --asked/--answer`. Both share the per-session
 * `interviews/<id>.jsonl` file, distinguished by the `event` discriminator.
 *
 * Event ids are DERIVED, so repeating a command adds nothing. Readers are total:
 * malformed input is skipped, never thrown.
 */
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { STATE_DIR, INTERVIEWS_SUBDIR, sanitizeKey } from "./state.js";
import { splitLines } from "./text-lines.js";


















function isRecord(v         )                               {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Derive the idempotency key for an event (no hashing — readable + stable). */
export function deriveEventId(turnId        , questionId        , kind                 )         {
  return `${turnId}:${questionId}:${kind}`;
}

function ledgerPath(cwd        , sessionId        )         {
  return join(durableDir(cwd), INTERVIEWS_SUBDIR, `${sanitizeKey(sessionId)}.jsonl`);
}

/** Read all QA events for a session (best-effort; missing file or bad lines -> skipped). */
export function readQaEvents(cwd        , sessionId        )                     {
  let raw        ;
  try {
    raw = readFileSync(ledgerPath(cwd, sessionId), "utf8");
  } catch {
    return [];
  }
  const out                     = [];
  for (const line of splitLines(raw)) {
    const t = line.trim();
    if (!t) continue;
    try {
      const o = JSON.parse(t)           ;
      if (isRecord(o) && (o.event === "question_asked" || o.event === "answer_recorded") && typeof o.eventId === "string") {
        out.push(o                    );
      }
    } catch {
      // skip malformed line
    }
  }
  return out;
}

/**
 * 260825: which dimensions hold a question the user was actually asked AND
 * actually answered.
 *
 * This exists because `deriveLevel` cannot tell the difference between a
 * dimension settled by an interview and one an agent typed a fact into. Both
 * reach `high`; only the first is evidence. Measured before this was written:
 *
 *   cxc scan record --session s --known goal=x --known constraint=x \
 *                   --known success=x --known ontology=x
 *   -> all four dimensions "high", scanRounds 1, in one command
 *
 * The answer is provenance, and provenance lives in this append-only file
 * rather than on the tracker, which `writeState` rewrites wholesale and which a
 * hand edit can set to anything. A dimension counts only when the SAME file
 * carries all three: the question was asked, it was answered, and a
 * `scan_completed` round attributed that questionId to that dimension.
 *
 * Not tamper-proof: this is a JSONL file, and whoever can write session state
 * can append to it. It closes the accidental path — the one an agent takes
 * because it is cheaper than asking — and leaves forgery a deliberate act.
 */
export function dimensionsBackedByAnswers(cwd        , sessionId        )              {
  let raw        ;
  try {
    raw = readFileSync(ledgerPath(cwd, sessionId), "utf8");
  } catch {
    return new Set();
  }
  const asked = new Set        ();
  const answered = new Set        ();
  // questionId -> dimension, accumulated across every scan round in this session.
  const attribution = new Map                ();

  for (const line of splitLines(raw)) {
    const t = line.trim();
    if (!t) continue;
    let o         ;
    try {
      o = JSON.parse(t);
    } catch {
      continue;
    }
    if (!isRecord(o)) continue;

    if (o.event === "question_asked" && typeof o.questionId === "string") {
      asked.add(o.questionId);
      continue;
    }
    // An empty `answers` array is not an answer. The capture writer only emits
    // the row when the user responded, but a hand-appended row need not.
    if (o.event === "answer_recorded" && typeof o.questionId === "string") {
      if (Array.isArray(o.answers) && o.answers.some((a) => typeof a === "string" && a.trim().length > 0)) {
        answered.add(o.questionId);
      }
      continue;
    }
    if (o.event === "scan_completed" && isRecord(o.map)) {
      for (const [questionId, dimension] of Object.entries(o.map)) {
        if (typeof dimension === "string" && dimension.length > 0) attribution.set(questionId, dimension);
      }
    }
  }

  const backed = new Set        ();
  for (const [questionId, dimension] of attribution) {
    if (asked.has(questionId) && answered.has(questionId)) backed.add(dimension);
  }
  return backed;
}

/** True when an event with this id already exists (dedup guard). */
function alreadyRecorded(cwd        , sessionId        , eventId        )          {
  return readQaEvents(cwd, sessionId).some((e) => e.eventId === eventId);
}

function appendEvent(cwd        , entry                  )       {
  let root        ;
  try {
    root = ensureDurableDir(cwd);
  } catch (err) {
    if (err instanceof DurableStateDisabledError) return; // state mode none: nothing durable is written
    throw err;
  }
  const dir = join(root, INTERVIEWS_SUBDIR);
  mkdirSync(dir, { recursive: true });
  appendFileSync(ledgerPath(cwd, entry.sessionId), `${JSON.stringify(entry)}\n`);
}

/** A question, or an answer to one, as the main session types it. */


/** Derived from the text: repeating a command adds nothing, a corrected answer is a new row. */
const typedTurn = (text        )         => `cli-${createHash("sha256").update(text).digest("hex").slice(0, 12)}`;



/**
 * Record questions and answers typed by the main session (cxc scan record).
 * Throws in state mode none: a readiness record that is silently dropped would mislead.
 */
export function recordTypedQa(cwd        , sessionId        , asked           , answers           )                {
  ensureDurableDir(cwd);
  const known = new Set(readQaEvents(cwd, sessionId).filter((e) => e.event === "question_asked").map((e) => e.questionId));
  for (const q of asked) known.add(q.questionId);
  const orphan = answers.find((a) => !known.has(a.questionId));
  if (orphan) {
    return { ok: false, error: `--answer ${orphan.questionId}: no such question; add --asked ${orphan.questionId}=<question text>` };
  }
  const put = (event                 , qa         )         => {
    const turnId = typedTurn(qa.text);
    const eventId = deriveEventId(turnId, qa.questionId, event);
    if (!alreadyRecorded(cwd, sessionId, eventId)) {
      appendEvent(cwd, {
        ts: new Date().toISOString(), sessionId, turnId, event, questionId: qa.questionId, eventId,
        ...(event === "question_asked" ? { question: qa.text } : { answers: [qa.text] }),
      });
    }
    return eventId;
  };
  for (const q of asked) put("question_asked", q);
  return { ok: true, answerEventIds: answers.map((a) => put("answer_recorded", a)) };
}
