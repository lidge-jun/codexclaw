/**
 * crlf-inputs.test.ts - CRLF tolerance across pabcd-state's parse sites (wp08).
 *
 * A ledger that was rewritten with CRLF must read exactly like its LF original.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readDivergenceCandidates } from "../src/divergence.ts";
import { readObjectiveMetrics } from "../src/metrics.ts";
import { readQaEvents } from "../src/interview-ledger.ts";
import { readInterviewEvents, INTERVIEWS_SUBDIR, STATE_DIR } from "../src/state.ts";

// --- ledger readers: a CRLF-rewritten ledger reads identically ---------------

interface LedgerCase {
  name: string;
  file: string;
  rows: string[];
  read: (cwd: string) => unknown[];
}

const SESSION = "crlf-session";

const LEDGER_CASES: LedgerCase[] = [
  {
    name: "divergence/candidates.jsonl",
    file: "divergence/candidates.jsonl",
    rows: [
      JSON.stringify({
        ts: "2026-08-21T00:00:00Z", sessionId: SESSION, id: "d1", kind: "strong-1",
        title: "t1", rationale: "r1", sourceUrls: [], status: "proposed",
      }),
      JSON.stringify({
        ts: "2026-08-21T00:00:01Z", sessionId: SESSION, id: "d2", kind: "alternative",
        title: "t2", rationale: "r2", sourceUrls: ["https://example.test"], status: "kept",
      }),
    ],
    read: (cwd) => readDivergenceCandidates(cwd),
  },
  {
    name: "metrics.jsonl",
    file: "metrics.jsonl",
    rows: [
      JSON.stringify({
        ts: "2026-08-21T00:00:00Z", sessionId: SESSION, workPhaseId: "wp0", metricName: "m",
        value: 1, baseline: 1, best: 1, source: "operator-entered",
      }),
      JSON.stringify({
        ts: "2026-08-21T00:00:01Z", sessionId: SESSION, workPhaseId: "wp0", metricName: "m",
        value: 2, baseline: 1, best: 2, source: "evaluate.sh",
      }),
    ],
    read: (cwd) => readObjectiveMetrics(cwd),
  },
  {
    name: "interviews/<session>.jsonl (Q/A reader)",
    file: INTERVIEWS_SUBDIR + "/" + SESSION + ".jsonl",
    rows: [
      JSON.stringify({ ts: "2026-08-21T00:00:00Z", sessionId: SESSION, event: "question_asked", eventId: "t1:q1:asked" }),
      JSON.stringify({ ts: "2026-08-21T00:00:01Z", sessionId: SESSION, event: "answer_recorded", eventId: "t1:q1:answered" }),
    ],
    read: (cwd) => readQaEvents(cwd, SESSION),
  },
  {
    name: "interviews/<session>.jsonl (scan reader)",
    file: INTERVIEWS_SUBDIR + "/" + SESSION + ".jsonl",
    rows: [
      JSON.stringify({ ts: "2026-08-21T00:00:00Z", sessionId: SESSION, event: "scan_started", roundId: 1, contradictionCount: 0 }),
      JSON.stringify({ ts: "2026-08-21T00:00:01Z", sessionId: SESSION, event: "scan_completed", roundId: 1, contradictionCount: 2 }),
    ],
    read: (cwd) => readInterviewEvents(cwd, SESSION),
  },
];

function ledgerFileName(cwd: string, name: string): string {
  return join(cwd, STATE_DIR, name);
}

function writeLedger(cwd: string, name: string, body: string): void {
  const path = ledgerFileName(cwd, name);
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, body, "utf8");
}

for (const c of LEDGER_CASES) {
  test("a CRLF-rewritten ledger reads identically: " + c.name, () => {
    const lfCwd = mkdtempSync(join(tmpdir(), "codexclaw-crlf-lf-"));
    const crlfCwd = mkdtempSync(join(tmpdir(), "codexclaw-crlf-cr-"));
    try {
      const body = c.rows.join("\n") + "\n";
      writeLedger(lfCwd, c.file, body);
      writeLedger(crlfCwd, c.file, body.replace(/\n/g, "\r\n"));

      const lf = c.read(lfCwd);
      const crlf = c.read(crlfCwd);
      assert.equal(lf.length, c.rows.length, "LF baseline must read every row");
      assert.deepEqual(crlf, lf, "a CRLF ledger must read identically");
    } finally {
      rmSync(lfCwd, { recursive: true, force: true });
      rmSync(crlfCwd, { recursive: true, force: true });
    }
  });
}
