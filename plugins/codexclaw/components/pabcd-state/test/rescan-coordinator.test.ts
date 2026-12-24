import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultInterview } from "../src/interview.ts";
import { computeNextScanRound } from "../src/rescan-coordinator.ts";

test("computeNextScanRound: scanRounds+1, ignores roundId/lastScanRoundId, missing->1", () => {
  const t = defaultInterview(0);
  assert.equal(computeNextScanRound(t), 1); // scanRounds 0 -> 1
  t.scanRounds = 3;
  t.roundId = 99;
  t.lastScanRoundId = 50;
  assert.equal(computeNextScanRound(t), 4); // derived from scanRounds only
  assert.equal(computeNextScanRound(null), 1);
  // malformed scanRounds -> treated as 0
  const bad = defaultInterview(0);
  (bad as unknown as { scanRounds: unknown }).scanRounds = "x";
  assert.equal(computeNextScanRound(bad), 1);
});
