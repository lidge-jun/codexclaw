/**
 * crlf-inputs.test.ts - CRLF tolerance across pabcd-state's parse sites (wp08).
 *
 * The apply_patch cases are the load-bearing ones: a CRLF payload used to leave a
 * \r on every line, which broke the FILE-directive match and corrupted the linted
 * content. The ledger cases are a completeness sweep over the readers of section 3.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileEditShapes, readEditShapeRows, STATE_DIR } from "../src/edit-shape.ts";
import { addedLines, lintApplyPatch } from "../src/comment-lint.ts";
import { readFrictionEntries } from "../src/friction.ts";
import { readRenderObsRows } from "../src/render-observations.ts";
import { readDivergenceCandidates } from "../src/divergence.ts";
import { readObjectiveMetrics } from "../src/metrics.ts";
import { readQaEvents } from "../src/interview-ledger.ts";
import { readInterviewEvents, INTERVIEWS_SUBDIR } from "../src/state.ts";

const LF_PATCH = [
  "*** Begin Patch",
  "*** Update File: src/alpha.ts",
  "@@",
  " context line",
  "-const x = 1;",
  "+const x = 2;",
  "*** Update File: src/beta.ts",
  "@@",
  "-logger.info(a)",
  "+logger.info(b)",
  "*** End Patch",
].join("\n");

const CRLF_PATCH = LF_PATCH.replace(/\n/g, "\r\n");

// --- apply_patch payloads (the wrong-answer cases) ---------------------------

test("a CRLF patch payload yields the same FILE directives as LF", () => {
  const lf = fileEditShapes(LF_PATCH);
  const crlf = fileEditShapes(CRLF_PATCH);
  assert.deepEqual(crlf, lf, "CRLF must not change the parsed shapes");
  assert.deepEqual(lf.map((s) => s.file), ["src/alpha.ts", "src/beta.ts"]);
  for (const shape of crlf) {
    assert.equal(shape.file.includes("\r"), false, "no CR may survive in a file name");
  }
});

test("a CRLF patch must not report phantom findings from a trailing CR", () => {
  const lfLines = addedLines(LF_PATCH);
  const crlfLines = addedLines(CRLF_PATCH);
  assert.deepEqual(crlfLines, lfLines);
  for (const line of crlfLines) {
    assert.equal(line.endsWith("\r"), false, "a linted line must not carry a CR");
  }
});

test("a CRLF patch lints to the same verdict as its LF twin", () => {
  const offending = [
    "*** Begin Patch",
    "*** Update File: src/alpha.ts",
    "@@",
    "+  process.exit(1);",
    "*** End Patch",
  ].join("\n");
  const lf = lintApplyPatch(offending);
  const crlf = lintApplyPatch(offending.replace(/\n/g, "\r\n"));
  assert.equal(crlf.ok, lf.ok);
  if (!crlf.ok && !lf.ok) {
    assert.equal(crlf.reason, lf.reason, "the reported reason must not carry a CR");
    assert.equal(crlf.reason.includes("\r"), false);
  }
  assert.equal(lintApplyPatch(CRLF_PATCH).ok, true, "a clean CRLF patch stays clean");
});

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
    name: "edit-shapes.jsonl",
    file: "edit-shapes.jsonl",
    rows: [
      JSON.stringify({ ts: "2026-08-21T00:00:00Z", key: "k1", file: "a.ts", advised: false }),
      JSON.stringify({ ts: "2026-08-21T00:00:01Z", key: "k2", file: "b.ts", advised: true }),
    ],
    read: (cwd) => readEditShapeRows(cwd),
  },
  {
    name: "friction.jsonl",
    file: "friction.jsonl",
    rows: [
      JSON.stringify({ ts: "2026-08-21T00:00:00Z", key: "k1", tool: "exec", normalized: "n", count: 2 }),
      JSON.stringify({ ts: "2026-08-21T00:00:01Z", key: "k2", tool: "exec", normalized: "n", count: 5 }),
    ],
    read: (cwd) => readFrictionEntries(cwd),
  },
  {
    name: "render-observations.jsonl",
    file: "render-observations.jsonl",
    rows: [
      JSON.stringify({ ts: "2026-08-21T00:00:00Z", kind: "observation", detail: "d1", sessionId: "s" }),
      JSON.stringify({ ts: "2026-08-21T00:00:01Z", kind: "artifact-modified", detail: "d2", sessionId: "s" }),
    ],
    read: (cwd) => readRenderObsRows(cwd),
  },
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
