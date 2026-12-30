import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BridgeDb, openBridgeDb } from "../src/db.ts";

/** Hand-build a REAL v1 shape — a genuine v1 file always has all four
 *  SCHEMA_V1 tables (they are created in one exec), and v4 rebuilds bindings,
 *  so a channels-only fixture is not a valid v1 database. */
test("migrates a legacy v1 database to current without losing rows", () => {
  const cwd = mkdtempSync(join(tmpdir(), "bridge-migrate-test-"));
  try {
    mkdirSync(join(cwd, ".codexclaw"), { recursive: true });
    const file = join(cwd, ".codexclaw", "bridge.db");
    const raw = new DatabaseSync(file);
    raw.exec(`
      CREATE TABLE channels (
        kind TEXT PRIMARY KEY,
        token TEXT NOT NULL DEFAULT '',
        active INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE allowlist (
        channel_kind TEXT NOT NULL,
        chat_id TEXT NOT NULL,
        label TEXT NOT NULL DEFAULT '',
        added_at TEXT NOT NULL,
        PRIMARY KEY (channel_kind, chat_id)
      );
      CREATE TABLE bindings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        channel_kind TEXT NOT NULL,
        chat_id TEXT NOT NULL,
        thread_id TEXT,
        workdir TEXT NOT NULL,
        model TEXT NOT NULL DEFAULT 'default',
        status TEXT NOT NULL DEFAULT 'idle',
        updated_at TEXT NOT NULL,
        UNIQUE (channel_kind, chat_id)
      );
      CREATE TABLE jobs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        binding_id INTEGER NOT NULL,
        prompt_preview TEXT NOT NULL,
        result_preview TEXT,
        state TEXT NOT NULL DEFAULT 'queued',
        thread_id TEXT,
        error TEXT,
        started_at TEXT,
        ended_at TEXT,
        created_at TEXT NOT NULL
      );
      INSERT INTO channels (kind, token, active, updated_at)
      VALUES ('telegram', 'legacy-tok', 1, '2026-01-01T00:00:00Z');
      PRAGMA user_version = 1;
    `);
    raw.close();

    const db = openBridgeDb(cwd);
    // v1 row survived
    assert.equal(db.getChannel("telegram")?.token, "legacy-tok");
    // v2 column usable
    assert.equal(db.isHandshakeOpen("telegram"), false);
    db.openHandshake("telegram", 60);
    assert.equal(db.isHandshakeOpen("telegram"), true);
    // v3 column usable
    assert.equal(db.getPollOffset("telegram"), 0);
    db.setPollOffset("telegram", 4242);
    assert.equal(db.getPollOffset("telegram"), 4242);
    db.close();

    const reopened = openBridgeDb(cwd);
    assert.equal(reopened.getPollOffset("telegram"), 4242);
    reopened.close();
  } finally {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

test("handshake window expires by wall clock", () => {
  const cwd = mkdtempSync(join(tmpdir(), "bridge-hs-test-"));
  try {
    const db = openBridgeDb(cwd);
    db.setChannelToken("telegram", "t");
    db.openHandshake("telegram", -1); // already expired
    assert.equal(db.isHandshakeOpen("telegram"), false);
    db.openHandshake("telegram", 60);
    assert.equal(db.isHandshakeOpen("telegram"), true);
    db.closeHandshake("telegram");
    assert.equal(db.isHandshakeOpen("telegram"), false);
    db.close();
  } finally {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

test("v6: binding effort/topic_id + agent full_access/webhook_url defaults and setters", () => {
  const cwd = mkdtempSync(join(tmpdir(), "bridge-v6-test-"));
  try {
    const db = openBridgeDb(cwd);
    const binding = db.getOrCreateBinding("telegram", "42", cwd);
    assert.equal(binding.effort, "default");
    assert.equal(binding.topic_id, null);
    db.setBindingModel(binding.id, "gpt-5.5");
    db.setBindingEffort(binding.id, "xhigh");
    const after = db.getOrCreateBinding("telegram", "42", cwd);
    assert.equal(after.model, "gpt-5.5");
    assert.equal(after.effort, "xhigh");

    const agent = db.createAgent("tg-x", "telegram", "tok");
    assert.equal(agent.full_access, 1);
    assert.equal(agent.webhook_url, "");
    const patched = db.updateAgent(agent.id, { full_access: 0, webhook_url: "https://x.example/hook" });
    assert.equal(patched?.full_access, 0);
    assert.equal(patched?.webhook_url, "https://x.example/hook");
    db.close();
  } finally {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

test("v8: agents.thread_mode defaults to 'thread' and accepts 'plain'", () => {
  const cwd = mkdtempSync(join(tmpdir(), "bridge-v8-test-"));
  try {
    const db = openBridgeDb(cwd);
    const agent = db.createAgent("tg-mode", "telegram", "tok");
    assert.equal(agent.thread_mode, "thread", "default thread_mode should be 'thread'");

    const patched = db.updateAgent(agent.id, { thread_mode: "plain" });
    assert.equal(patched?.thread_mode, "plain");

    const reverted = db.updateAgent(agent.id, { thread_mode: "thread" });
    assert.equal(reverted?.thread_mode, "thread");

    // CHECK constraint rejects invalid values
    assert.throws(() => {
      db.updateAgent(agent.id, { thread_mode: "bogus" as any });
    }, /CHECK/i);
    db.close();
  } finally {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

test("v11: upgrades a v9 agent once, preserves rows, and enforces the mode constraint", () => {
  const cwd = mkdtempSync(join(tmpdir(), "bridge-v10-test-"));
  const file = join(cwd, "bridge.db");
  try {
    const raw = new DatabaseSync(file);
    raw.exec(`
      CREATE TABLE agents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        kind TEXT NOT NULL CHECK (kind IN ('telegram','discord')),
        token TEXT NOT NULL DEFAULT '',
        enabled INTEGER NOT NULL DEFAULT 0,
        model TEXT NOT NULL DEFAULT 'default',
        effort TEXT NOT NULL DEFAULT 'default',
        auto_send INTEGER NOT NULL DEFAULT 1,
        mention_only INTEGER NOT NULL DEFAULT 1,
        heartbeat_minutes INTEGER NOT NULL DEFAULT 0,
        heartbeat_prompt TEXT NOT NULL DEFAULT '',
        poll_offset INTEGER NOT NULL DEFAULT 0,
        trigger_prefix TEXT NOT NULL DEFAULT '',
        full_access INTEGER NOT NULL DEFAULT 1,
        webhook_url TEXT NOT NULL DEFAULT '',
        handshake_open_until TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        thread_mode TEXT NOT NULL DEFAULT 'thread'
      );
      INSERT INTO agents (name, kind, token, created_at, updated_at)
        VALUES ('existing', 'telegram', 'tok', 'old', 'old');
      PRAGMA user_version = 9;
    `);
    raw.close();

    const db = new BridgeDb(file);
    assert.equal(db.getAgentByName("existing")?.tool_progress, "new");
    db.close();

    const check = new DatabaseSync(file);
    assert.equal((check.prepare("PRAGMA user_version").get() as { user_version: number }).user_version, 11);
    assert.throws(
      () => check.prepare("UPDATE agents SET tool_progress = 'bogus' WHERE name = 'existing'").run(),
      /CHECK/i,
    );
    check.close();

    const reopened = new BridgeDb(file);
    assert.equal(reopened.getAgentByName("existing")?.tool_progress, "new");
    reopened.close();
  } finally {
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

function tmpFile(t: TestContext): string {
  const dir = mkdtempSync(join(tmpdir(), "cxc-agents-"));
  t.after(() => rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  return join(dir, "bridge.db");
}

/** Build a REAL v3-shaped file (v1 schema + v2/v3 alters + fixture rows). */
function buildV3Fixture(file: string): void {
  const db = new DatabaseSync(file);
  db.exec(`
CREATE TABLE channels (
  kind TEXT PRIMARY KEY CHECK (kind IN ('telegram','discord')),
  token TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);
CREATE TABLE allowlist (
  channel_kind TEXT NOT NULL,
  chat_id TEXT NOT NULL,
  label TEXT NOT NULL DEFAULT '',
  added_at TEXT NOT NULL,
  PRIMARY KEY (channel_kind, chat_id)
);
CREATE TABLE bindings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel_kind TEXT NOT NULL,
  chat_id TEXT NOT NULL,
  thread_id TEXT,
  workdir TEXT NOT NULL,
  model TEXT NOT NULL DEFAULT 'default',
  status TEXT NOT NULL DEFAULT 'idle',
  updated_at TEXT NOT NULL,
  UNIQUE (channel_kind, chat_id)
);
CREATE TABLE jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  binding_id INTEGER NOT NULL,
  prompt_preview TEXT NOT NULL,
  result_preview TEXT,
  state TEXT NOT NULL DEFAULT 'queued',
  thread_id TEXT,
  error TEXT,
  started_at TEXT,
  ended_at TEXT,
  created_at TEXT NOT NULL
);
ALTER TABLE channels ADD COLUMN handshake_open_until TEXT;
ALTER TABLE channels ADD COLUMN poll_offset INTEGER NOT NULL DEFAULT 0;
INSERT INTO channels (kind, token, active, updated_at, poll_offset) VALUES ('telegram', 'tg-token-123', 1, '2026-07-01T00:00:00Z', 42);
INSERT INTO allowlist (channel_kind, chat_id, label, added_at) VALUES ('telegram', '8231', 'jun', '2026-07-01T00:00:00Z');
INSERT INTO bindings (id, channel_kind, chat_id, thread_id, workdir, updated_at) VALUES (7, 'telegram', '8231', 'thread-abc', '/tmp/w', '2026-07-01T00:00:00Z');
INSERT INTO jobs (binding_id, prompt_preview, state, created_at) VALUES (7, 'hello', 'done', '2026-07-01T00:00:00Z');
PRAGMA user_version = 3;
`);
  db.close();
}

test("fresh agent defaults after migration", (t) => {
  const db = new BridgeDb(tmpFile(t));
  assert.deepEqual(db.listAgents(), []);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  assert.equal(agent.name, "telegram-1");
  assert.equal(agent.effort, "default");
  assert.equal(agent.auto_send, 1);
  assert.equal(agent.mention_only, 1);
  assert.equal(agent.heartbeat_minutes, 0);
  db.close();
});

test("v3 -> v4 migration: seed agent from token-bearing channel, copy allowlist, backfill bindings, jobs intact", (t) => {
  const file = tmpFile(t);
  buildV3Fixture(file);
  const db = new BridgeDb(file); // triggers ONLY v4
  const agents = db.listAgents();
  assert.equal(agents.length, 1);
  const a = agents[0];
  assert.equal(a.name, "telegram-1");
  assert.equal(a.kind, "telegram");
  assert.equal(a.token, "tg-token-123");
  assert.equal(a.enabled, 1);
  assert.equal(a.poll_offset, 42);
  // allowlist copied (legacy row untouched)
  assert.equal(db.isAgentAllowed(a.id, "8231"), true);
  assert.equal(db.isAllowed("telegram", "8231"), true);
  // binding backfilled with preserved id, jobs still join
  const binding = db.getBinding(7);
  assert.ok(binding);
  assert.equal(binding?.agent_id, a.id);
  assert.equal(binding?.thread_id, "thread-abc");
  assert.equal(db.listJobs(7).length, 1);
  db.close();
});

test("negative (audit fix #7): two same-kind agents bind the SAME chat without colliding; same agent stays idempotent", (t) => {
  const db = new BridgeDb(tmpFile(t));
  const a1 = db.createAgent("telegram-1", "telegram", "t1");
  const a2 = db.createAgent("telegram-2", "telegram", "t2");
  const b1 = db.getOrCreateAgentBinding(a1.id, "telegram", "999", "/tmp/w");
  const b2 = db.getOrCreateAgentBinding(a2.id, "telegram", "999", "/tmp/w");
  assert.notEqual(b1.id, b2.id); // legacy UNIQUE(channel_kind, chat_id) would have rejected this
  const b1again = db.getOrCreateAgentBinding(a1.id, "telegram", "999", "/tmp/w");
  assert.equal(b1again.id, b1.id);
  // legacy flow rows (agent_id NULL) still deduped by the partial index semantics
  const legacy = db.getOrCreateBinding("telegram", "999", "/tmp/w");
  const legacyAgain = db.getOrCreateBinding("telegram", "999", "/tmp/w");
  assert.equal(legacy.id, legacyAgain.id);
  db.close();
});

test("updateAgent: column-allowlisted patch; effort CHECK enforced at DDL", (t) => {
  const db = new BridgeDb(tmpFile(t));
  const a = db.createAgent("discord-1", "discord", "d1");
  const updated = db.updateAgent(a.id, { model: "gpt-5.5", effort: "high", mention_only: 0, heartbeat_minutes: 30, heartbeat_prompt: "check inbox" });
  assert.equal(updated?.model, "gpt-5.5");
  assert.equal(updated?.effort, "high");
  assert.equal(updated?.mention_only, 0);
  assert.equal(updated?.heartbeat_minutes, 30);
  assert.throws(() => db.updateAgent(a.id, { effort: "turbo" })); // DDL CHECK backstop
  assert.throws(() => db.createAgent("discord-1", "discord", "x")); // UNIQUE name
  db.close();
});

test("deleteAgent: refuses while enabled; cascade removes allowlist+bindings+jobs, legacy rows survive", (t) => {
  const file = tmpFile(t);
  buildV3Fixture(file);
  const db = new BridgeDb(file);
  const a = db.listAgents()[0];
  assert.throws(() => db.deleteAgent(a.id), /disable it first/);
  db.setAgentEnabled(a.id, false);
  db.addAgentAllowlist(a.id, "extra-chat");
  db.deleteAgent(a.id);
  assert.equal(db.getAgent(a.id), null);
  assert.equal(db.isAgentAllowed(a.id, "8231"), false);
  assert.equal(db.getBinding(7), null); // agent-owned binding gone
  assert.equal(db.listJobs(7).length, 0); // its jobs gone
  assert.equal(db.isAllowed("telegram", "8231"), true); // LEGACY allowlist untouched
  db.close();
});

test("per-agent handshake window opens, reports, closes", (t) => {
  const db = new BridgeDb(tmpFile(t));
  const a = db.createAgent("telegram-1", "telegram", "t");
  assert.equal(db.isAgentHandshakeOpen(a.id), false);
  db.openAgentHandshake(a.id, 60);
  assert.equal(db.isAgentHandshakeOpen(a.id), true);
  db.closeAgentHandshake(a.id);
  assert.equal(db.isAgentHandshakeOpen(a.id), false);
  db.close();
});

test("downgrade shape: v4 bindings still serves v3-style queries (explicit-column INSERT, SELECT *)", (t) => {
  const file = tmpFile(t);
  buildV3Fixture(file);
  const db = new BridgeDb(file);
  // v3-code shape: lookup-first + explicit columns without agent_id
  const row = db.getOrCreateBinding("telegram", "new-chat", "/tmp/w2");
  assert.equal(row.agent_id, null);
  assert.equal(row.workdir, "/tmp/w2");
  db.setBindingThread(row.id, "t-1");
  assert.equal(db.getBinding(row.id)?.thread_id, "t-1");
  db.close();
});
