/** Durable interview questions and answers typed through cxc scan record. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deriveEventId, readQaEvents, recordTypedQa } from "../src/interview-ledger.ts";

const asked = [
  { questionId: "q_scope", text: "How wide should the rescan be?" },
  { questionId: "q_chat", text: "Remove or keep chat-search?" },
];

test("questions and answers become one event each, and repeating them adds nothing", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-iledger-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const answers = [{ questionId: "q_scope", text: "adaptive 1-N" }];
  assert.equal(recordTypedQa(cwd, "s", asked, answers).ok, true);
  const first = readQaEvents(cwd, "s");
  assert.deepEqual(first.map((e) => [e.event, e.questionId, e.question ?? e.answers]), [
    ["question_asked", "q_scope", "How wide should the rescan be?"],
    ["question_asked", "q_chat", "Remove or keep chat-search?"],
    ["answer_recorded", "q_scope", ["adaptive 1-N"]],
  ]);
  assert.equal(recordTypedQa(cwd, "s", asked, answers).ok, true);
  assert.deepEqual(readQaEvents(cwd, "s"), first);
});

test("a malformed ledger line is skipped, never thrown", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-iledger-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  recordTypedQa(cwd, "s", asked, []);
  appendFileSync(join(cwd, ".codexclaw", "interviews", "s.jsonl"), '{ not json\n[]\n5\nnull\n{"event":"answer_recorded"}\n');
  assert.equal(readQaEvents(cwd, "s").length, 2);
});

test("deriveEventId is stable + distinct per kind", () => {
  assert.equal(deriveEventId("t1", "q", "question_asked"), "t1:q:question_asked");
  assert.notEqual(deriveEventId("t1", "q", "question_asked"), deriveEventId("t1", "q", "answer_recorded"));
});
