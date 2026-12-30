/** db.test.ts — bridge state substrate: schema, invariants, persistence. */
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { openBridgeDb } from "../src/db.ts";
import { TOOL_PROGRESS_MODES } from "../src/tool-progress.ts";

function tempCwd(): string {
  return mkdtempSync(join(tmpdir(), "bridge-db-test-"));
}

function database(t: TestContext) {
  const cwd = tempCwd();
  const db = openBridgeDb(cwd);
  t.after(() => {
    db.close();
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  return { db, cwd };
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

test("schema v1 creates and reopen persists state", () => {
  const cwd = tempCwd();
  try {
    const db = openBridgeDb(cwd);
    db.setChannelToken("telegram", "tok-123");
    db.close();

    const reopened = openBridgeDb(cwd);
    assert.equal(reopened.getChannel("telegram")?.token, "tok-123");
    reopened.close();
  } finally {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

test("agents default tool progress to new and round-trip every allowlisted mode", () => {
  const cwd = tempCwd();
  try {
    const db = openBridgeDb(cwd);
    const agent = db.createAgent("tool-progress", "telegram", "tok");
    assert.equal(agent.tool_progress, "new");
    for (const mode of TOOL_PROGRESS_MODES) {
      const updated = db.updateAgent(agent.id, { tool_progress: mode });
      assert.equal(updated?.tool_progress, mode);
      assert.equal(db.getAgent(agent.id)?.tool_progress, mode);
    }
    db.close();
  } finally {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

test("bridge.db file mode is 600", (t) => {
  if (process.platform === "win32") return t.skip("Unix mode bits are unavailable on Windows");
  const { cwd } = database(t);
  const mode = statSync(join(cwd, ".codexclaw", "bridge.db")).mode & 0o777;
  assert.equal(mode, 0o600);
});

test("single-active channel invariant", (t) => {
  const { db } = database(t);
  db.setChannelToken("telegram", "t");
  db.setChannelToken("discord", "d");

  db.setActiveChannel("telegram");
  assert.equal(db.getActiveChannel()?.kind, "telegram");

  db.setActiveChannel("discord");
  assert.equal(db.getActiveChannel()?.kind, "discord");
  assert.equal(db.getChannel("telegram")?.active, 0);

  db.setActiveChannel(null);
  assert.equal(db.getActiveChannel(), null);
});

test("activating a channel without a saved token throws and rolls back", (t) => {
  const { db } = database(t);
  db.setChannelToken("telegram", "t");
  db.setActiveChannel("telegram");
  assert.throws(() => db.setActiveChannel("discord"), /no token saved/);
  // rollback keeps the previous active channel
  assert.equal(db.getActiveChannel()?.kind, "telegram");
});

test("allowlist add/check/list/remove", (t) => {
  const { db } = database(t);
  assert.equal(db.isAllowed("telegram", "111"), false);
  db.addAllowlist("telegram", "111", "jun");
  assert.equal(db.isAllowed("telegram", "111"), true);
  assert.equal(db.isAllowed("discord", "111"), false);
  // idempotent upsert refreshes label
  db.addAllowlist("telegram", "111", "jun-2");
  const rows = db.listAllowlist("telegram");
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.label, "jun-2");
  db.removeAllowlist("telegram", "111");
  assert.equal(db.isAllowed("telegram", "111"), false);
});

test("binding get-or-create is idempotent per (kind, chatId)", (t) => {
  const { db } = database(t);
  const first = db.getOrCreateBinding("telegram", "42", "/tmp/w");
  const again = db.getOrCreateBinding("telegram", "42", "/tmp/other");
  assert.equal(first.id, again.id);
  assert.equal(again.workdir, "/tmp/w");

  const other = db.getOrCreateBinding("discord", "42", "/tmp/w");
  assert.notEqual(other.id, first.id);

  db.setBindingThread(first.id, "thread-abc");
  assert.equal(db.getBinding(first.id)?.thread_id, "thread-abc");
  db.clearBindingThread(first.id);
  assert.equal(db.getBinding(first.id)?.thread_id, null);

  db.setBindingStatus(first.id, "running");
  assert.equal(db.getBinding(first.id)?.status, "running");
  assert.equal(db.listBindings().length, 2);
});

test("binding get-or-create isolates plain chat and forum topics", (t) => {
  const { db } = database(t);
  const plain = db.getOrCreateBinding("telegram", "42", "/tmp/plain");
  const topic1 = db.getOrCreateBinding("telegram", "42", "/tmp/topic1", "1");
  const topic2 = db.getOrCreateBinding("telegram", "42", "/tmp/topic2", "2");

  assert.notEqual(plain.id, topic1.id);
  assert.notEqual(topic1.id, topic2.id);
  assert.equal(db.getOrCreateBinding("telegram", "42", "/tmp/other").id, plain.id);
  assert.equal(db.getOrCreateBinding("telegram", "42", "/tmp/other", "1").id, topic1.id);
  assert.equal(plain.topic_id, null);
  assert.equal(topic1.topic_id, "1");
  assert.equal(topic2.topic_id, "2");
});

test("agent bindings isolate topics for the same agent and chat", (t) => {
  const { db } = database(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  const plain = db.getOrCreateAgentBinding(agent.id, "telegram", "42", "/tmp/plain");
  const topic = db.getOrCreateAgentBinding(agent.id, "telegram", "42", "/tmp/topic", "9");

  assert.notEqual(plain.id, topic.id);
  assert.equal(db.getOrCreateAgentBinding(agent.id, "telegram", "42", "/tmp/other").id, plain.id);
  assert.equal(db.getOrCreateAgentBinding(agent.id, "telegram", "42", "/tmp/other", "9").id, topic.id);
});

test("listBindingsForChat returns all topic rows for the current chat and agent newest first", (t) => {
  const { db, cwd } = database(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  const plain = db.getOrCreateAgentBinding(agent.id, "telegram", "42", "/tmp/plain");
  const topic1 = db.getOrCreateAgentBinding(agent.id, "telegram", "42", "/tmp/topic1", "1");
  const topic2 = db.getOrCreateAgentBinding(agent.id, "telegram", "42", "/tmp/topic2", "2");
  db.getOrCreateAgentBinding(agent.id, "telegram", "43", "/tmp/other", "1");
  db.getOrCreateBinding("telegram", "42", "/tmp/legacy", "1");

  const raw = new DatabaseSync(join(cwd, ".codexclaw", "bridge.db"));
  raw.prepare("UPDATE bindings SET updated_at = ? WHERE id = ?").run("2026-07-07T00:00:00.000Z", plain.id);
  raw.prepare("UPDATE bindings SET updated_at = ? WHERE id = ?").run("2026-07-07T00:02:00.000Z", topic1.id);
  raw.prepare("UPDATE bindings SET updated_at = ? WHERE id = ?").run("2026-07-07T00:01:00.000Z", topic2.id);
  raw.close();

  assert.deepEqual(db.listBindingsForChat("telegram", "42", agent.id).map((row) => row.id), [
    topic1.id,
    topic2.id,
    plain.id,
  ]);
  assert.deepEqual(db.listBindingsForChat("telegram", "42", null).map((row) => row.agent_id), [null]);
});

test("job lifecycle: create, patch, list ordering + preview caps", (t) => {
  const { db } = database(t);
  const binding = db.getOrCreateBinding("telegram", "7", "/tmp/w");
  const jobId = db.createJob(binding.id, "x".repeat(900));
  assert.equal(db.getJob(jobId)?.prompt_preview.length, 500);
  assert.equal(db.getJob(jobId)?.state, "queued");

  db.updateJob(jobId, { state: "running", started_at: "2026-07-03T00:00:00Z", thread_id: "th-1" });
  assert.equal(db.getJob(jobId)?.state, "running");

  db.updateJob(jobId, { state: "done", result_preview: "y".repeat(900), ended_at: "2026-07-03T00:01:00Z" });
  const done = db.getJob(jobId);
  assert.equal(done?.state, "done");
  assert.equal(done?.result_preview?.length, 500);

  const second = db.createJob(binding.id, "next");
  const jobs = db.listJobs(binding.id, 10);
  assert.equal(jobs[0]?.id, second);
  assert.equal(jobs[1]?.id, jobId);
});

test("job retention pruning keeps newest history and the v11 index exists", (t) => {
  const { db, cwd } = database(t);
  const binding = db.getOrCreateBinding("telegram", "prune", cwd);
  const ids = [db.createJob(binding.id, "one"), db.createJob(binding.id, "two"), db.createJob(binding.id, "three")];
  assert.equal(db.pruneJobs(binding.id, 2), 1);
  assert.deepEqual(db.listJobs(binding.id, 10).map((job) => job.id), [ids[2], ids[1]]);
});

test("startup reconciles crash-stale running jobs so retention cannot grow past them", () => {
  const cwd = tempCwd();
  try {
    let db = openBridgeDb(cwd);
    const binding = db.getOrCreateBinding("telegram", "crash", cwd);
    const stale = db.createJob(binding.id, "interrupted");
    db.updateJob(stale, { state: "running", started_at: "2026-01-01T00:00:00.000Z" });
    db.close();

    db = openBridgeDb(cwd);
    const reconciled = db.getJob(stale);
    assert.equal(reconciled?.state, "error");
    assert.match(reconciled?.error ?? "", /restarted/);
    assert.ok(reconciled?.ended_at);
    for (let i = 0; i < 4; i++) db.createJob(binding.id, `new-${i}`);
    db.pruneJobs(binding.id, 2);
    assert.equal(db.getJob(stale), null);
    assert.equal(db.listJobs(binding.id, 10).length, 2);
    db.close();
  } finally {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

test("setBindingWorkdir repoints the exec cwd for one binding only", (t) => {
  const { db } = database(t);
  const a = db.getOrCreateBinding("telegram", "1", "/tmp/a");
  const b = db.getOrCreateBinding("telegram", "2", "/tmp/b");
  db.setBindingWorkdir(a.id, "/tmp/elsewhere");
  assert.equal(db.getBinding(a.id)?.workdir, "/tmp/elsewhere");
  assert.equal(db.getBinding(b.id)?.workdir, "/tmp/b");
});

test("resetBindingSession clears only the remembered Codex thread", (t) => {
  const { db } = database(t);
  const binding = db.getOrCreateBinding("telegram", "1", "/tmp/a");
  db.setBindingThread(binding.id, "thread-abc");
  db.setBindingStatus(binding.id, "running");

  db.resetBindingSession(binding.id);

  const reset = db.getBinding(binding.id);
  assert.equal(reset?.thread_id, null);
  assert.equal(reset?.workdir, "/tmp/a");
  assert.equal(reset?.status, "running");
});

test("deleteBindingCascade removes jobs + binding, leaves others intact", (t) => {
  const { db } = database(t);
  const doomed = db.getOrCreateBinding("telegram", "10", "/tmp/w");
  const kept = db.getOrCreateBinding("telegram", "11", "/tmp/w");
  db.createJob(doomed.id, "bye");
  const keptJob = db.createJob(kept.id, "stay");

  db.deleteBindingCascade(doomed.id);

  assert.equal(db.getBinding(doomed.id), null);
  assert.equal(db.listJobs(doomed.id, 10).length, 0);
  assert.equal(db.getBinding(kept.id)?.id, kept.id);
  assert.equal(db.listJobs(kept.id, 10)[0]?.id, keptJob);
});

test("agent pairing codes store only hashes and consume once before expiry", (t) => {
  const { db, cwd } = database(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  const other = db.createAgent("telegram-2", "telegram", "tok2");
  const code = "raw-code-secret";
  const hash = sha256Hex(code);
  t.mock.timers.enable({ apis: ["Date"], now: 10_000 });
  const expiresAt = db.createAgentPairingCode(agent.id, hash, 60);
  assert.equal(expiresAt, 70_000);

  const raw = new DatabaseSync(join(cwd, ".codexclaw", "bridge.db"));
  const stored = raw.prepare("SELECT code_hash, expires_at, consumed_at FROM agent_pairing_codes").get() as {
    code_hash: string;
    expires_at: number;
    consumed_at: number | null;
  };
  raw.close();
  assert.equal(stored.expires_at, expiresAt);
  assert.equal(stored.code_hash, hash);
  assert.notEqual(stored.code_hash, code);
  assert.equal(stored.consumed_at, null);

  assert.equal(db.consumeAgentPairingCode(other.id, hash), false);
  assert.equal(db.consumeAgentPairingCode(agent.id, hash), true);
  assert.equal(db.consumeAgentPairingCode(agent.id, hash), false);
});

test("expired pairing codes are rejected naturally by the consume CAS", (t) => {
  const { db } = database(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  const hash = sha256Hex("expired-code");
  db.createAgentPairingCode(agent.id, hash, -1);
  assert.equal(db.consumeAgentPairingCode(agent.id, hash), false);
});

test("sweepExpiredPairingCodes drops consumed and expired rows, keeps live ones", (t) => {
  const { db, cwd } = database(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.createAgentPairingCode(agent.id, sha256Hex("expired"), -1);
  db.createAgentPairingCode(agent.id, sha256Hex("consumed"), 60);
  db.createAgentPairingCode(agent.id, sha256Hex("live"), 60);
  assert.equal(db.consumeAgentPairingCode(agent.id, sha256Hex("consumed")), true);

  assert.equal(db.sweepExpiredPairingCodes(), 2);

  const raw = new DatabaseSync(join(cwd, ".codexclaw", "bridge.db"));
  const rows = raw.prepare("SELECT code_hash FROM agent_pairing_codes").all() as Array<{ code_hash: string }>;
  raw.close();
  assert.deepEqual(rows.map((row) => row.code_hash), [sha256Hex("live")]);
});

test("deleteAgent removes owned pairing codes", (t) => {
  const { db, cwd } = database(t);
  const doomed = db.createAgent("telegram-1", "telegram", "tok");
  const kept = db.createAgent("telegram-2", "telegram", "tok2");
  db.createAgentPairingCode(doomed.id, sha256Hex("doomed"), 60);
  db.createAgentPairingCode(kept.id, sha256Hex("kept"), 60);

  db.deleteAgent(doomed.id);

  const raw = new DatabaseSync(join(cwd, ".codexclaw", "bridge.db"));
  const rows = raw.prepare("SELECT agent_id FROM agent_pairing_codes ORDER BY agent_id").all() as Array<{ agent_id: number }>;
  raw.close();
  assert.deepEqual(rows.map((row) => row.agent_id), [kept.id]);
});
