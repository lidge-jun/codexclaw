/**
 * rescan-coordinator.ts — the id of the next contradiction-scan round (L12.2 / 122).
 */


/**
 * MONOTONIC: derived from `scanRounds` only (+1), never from `roundId`/`lastScanRoundId`,
 * which count something else. A missing/malformed `scanRounds` reads as 0 -> next 1.
 */
export function computeNextScanRound(tracker                         )         {
  const n = tracker !== null && typeof tracker === "object" && typeof tracker.scanRounds === "number"
    && Number.isFinite(tracker.scanRounds) && tracker.scanRounds >= 0
    ? Math.floor(tracker.scanRounds)
    : 0;
  return n + 1;
}
