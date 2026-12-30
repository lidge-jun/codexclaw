import { decodeCallback } from "../src/telegram-interactive.ts";
/** agent-service.test.ts — db+queue+runner glue via the fake codex bin. */
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { openBridgeDb } from "../src/db.ts";
import { AgentService, buildReseedBlock } from "../src/agent-service.ts";
import { createApprovalStore, formatApprovalForDiscord, formatApprovalForTelegram } from "../src/approval-relay.ts";
import type { JobRow } from "../src/db.ts";
import { EventLog } from "../src/event-log.ts";
import { BridgeMetrics } from "../src/metrics.ts";

const here = dirname(fileURLToPath(import.meta.url));
const FAKE = join(here, "fixtures", "fake-codex.mjs");
chmodSync(FAKE, 0o755);

function serviceFixture(t: TestContext, mode = "ok", echo?: "CWD" | "ARGS") {
  const cwd = mkdtempSync(join(tmpdir(), "bridge-agent-test-"));
  const db = openBridgeDb(cwd);
  const vars: Record<string, string> = { FAKE_CODEX_MODE: mode };
  if (echo) vars["FAKE_CODEX_ECHO_" + echo] = "1";
  for (const [key, value] of Object.entries(vars)) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => {
      if (previous === undefined) delete process.env[key];
      else process.env[key] = previous;
    });
  }
  t.after(() => {
    db.close();
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  return { cwd, db };
}

test("handleIncoming: optional metrics and event log record the turn lifecycle", async (t) => {
  const { cwd, db } = serviceFixture(t);
  const metrics = new BridgeMetrics();
  const events = new EventLog({ path: join(cwd, "events.jsonl") });
  const svc = new AgentService({ db, codexBin: FAKE, metrics, events });
  const res = await svc.handleIncoming({
    kind: "telegram",
    chatId: "100",
    text: "hello?",
    workdir: cwd,
  });
  assert.equal(res.ok, true);
  assert.match(String(res.text), /reply to: hello\?/);

  const binding = db.getOrCreateBinding("telegram", "100", cwd);
  assert.equal(binding.thread_id, "thread-fresh-1");
  assert.equal(binding.status, "idle");
  const jobs = db.listJobs(binding.id, 10);
  assert.equal(jobs[0]?.state, "done");
  assert.ok((jobs[0]?.result_preview ?? "").length > 0);

  const snap = metrics.snapshot();
  assert.equal(snap.messagesReceived, 1);
  assert.equal(snap.turnsCompleted, 1);
  assert.equal(snap.errors, 0);
  assert.deepEqual(events.recent(3).map((e) => e.type), [
    "message_received",
    "turn_started",
    "turn_complete",
  ]);
  await events.close();
});

test("handleIncoming: failure records error state on the job", async (t) => {
  const { cwd, db } = serviceFixture(t, "fail");
  const metrics = new BridgeMetrics();
  const events = new EventLog({ path: join(cwd, "events.jsonl") });
  const svc = new AgentService({ db, codexBin: FAKE, metrics, events });
  const res = await svc.handleIncoming({
    kind: "telegram",
    chatId: "101",
    text: "x",
    workdir: cwd,
  });
  assert.equal(res.ok, false);
  assert.equal(res.error, "model refused");
  const binding = db.getOrCreateBinding("telegram", "101", cwd);
  const jobs = db.listJobs(binding.id, 10);
  assert.equal(jobs[0]?.state, "error");
  assert.equal(binding.status, "idle");
  assert.equal(metrics.snapshot().errors, 1);
  assert.equal(events.recent(1)[0]?.type, "error");
  await events.close();
});

test("handleIncoming: second message resumes the same binding thread", async (t) => {
  const { cwd, db } = serviceFixture(t);
  const svc = new AgentService({ db, codexBin: FAKE });
  await svc.handleIncoming({ kind: "telegram", chatId: "7", text: "one", workdir: cwd });
  const binding1 = db.getOrCreateBinding("telegram", "7", cwd);
  const firstThread = binding1.thread_id;
  assert.ok(firstThread);

  await svc.handleIncoming({ kind: "telegram", chatId: "7", text: "two", workdir: cwd });
  const binding2 = db.getBinding(binding1.id);
  // fake resume echoes the resumed session id back as thread id
  assert.equal(binding2?.thread_id, firstThread);
  const jobs = db.listJobs(binding1.id, 10);
  assert.equal(jobs.length, 2);
});

test("handleIncoming: topicId creates isolated bindings and job history", async (t) => {
  const { cwd, db } = serviceFixture(t);
  const svc = new AgentService({ db, codexBin: FAKE });
  await svc.handleIncoming({ kind: "telegram", chatId: "7", topicId: "1", text: "one", workdir: cwd });
  await svc.handleIncoming({ kind: "telegram", chatId: "7", topicId: "2", text: "two", workdir: cwd });

  const topic1 = db.getOrCreateBinding("telegram", "7", cwd, "1");
  const topic2 = db.getOrCreateBinding("telegram", "7", cwd, "2");
  assert.notEqual(topic1.id, topic2.id);
  assert.equal(db.listJobs(topic1.id, 10).length, 1);
  assert.equal(db.listJobs(topic2.id, 10).length, 1);
});

test("buildReseedBlock: summarizes recent jobs oldest-first with header", () => {
  const jobs: JobRow[] = [
    { prompt_preview: "q2", result_preview: "a2" } as JobRow,
    { prompt_preview: "q1", result_preview: "a1" } as JobRow,
  ];
  const block = buildReseedBlock(jobs);
  assert.match(block, /\[context re-seed\]/);
  // jobs come newest-first; block reverses to oldest-first
  assert.ok(block.indexOf("q1") < block.indexOf("q2"));
  assert.equal(buildReseedBlock([]), "");
});

test("binding workdir wins over the adapter workdir on the next turn", async (t) => {
  const { cwd, db } = serviceFixture(t, "ok", "CWD");
  const otherDir = mkdtempSync(join(tmpdir(), "bridge-agent-other-"));
  t.after(() => rmSync(otherDir, { recursive: true, force: true, maxRetries: 5 }));
  const svc = new AgentService({ db, codexBin: FAKE });
  const binding = db.getOrCreateBinding("telegram", "77", cwd);
  db.setBindingWorkdir(binding.id, otherDir);
  const res = await svc.handleIncoming({
    kind: "telegram",
    chatId: "77",
    text: "where am I?",
    workdir: cwd,
  });
  assert.equal(res.ok, true);
  // macOS tmpdir is a symlink (/var -> /private/var); compare realpaths.
  assert.equal(String(res.text), `cwd: ${realpathSync(otherDir)}`);
});

test("untouched binding still execs in the adapter workdir (regression)", async (t) => {
  const { cwd, db } = serviceFixture(t, "ok", "CWD");
  const svc = new AgentService({ db, codexBin: FAKE });
  const res = await svc.handleIncoming({
    kind: "telegram",
    chatId: "78",
    text: "home base",
    workdir: cwd,
  });
  assert.equal(res.ok, true);
  assert.equal(String(res.text), `cwd: ${realpathSync(cwd)}`);
});

test("binding model+effort override agent card, which overrides service defaults", async (t) => {
  const { cwd, db } = serviceFixture(t, "ok", "ARGS");
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  const svc = new AgentService({ db, codexBin: FAKE, model: "service-model" });

  const fromService = await svc.handleIncoming({
    kind: "telegram", chatId: "svc", text: "ping", workdir: cwd, agentId: agent.id,
  });
  assert.equal(fromService.ok, true);
  assert.match(String(fromService.text), /-m service-model/);
  assert.ok(!/model_reasoning_effort/.test(String(fromService.text)));

  db.updateAgent(agent.id, { model: "agent-model", effort: "high" });
  const fromAgent = await svc.handleIncoming({
    kind: "telegram", chatId: "agent", text: "ping", workdir: cwd, agentId: agent.id,
  });
  assert.equal(fromAgent.ok, true);
  const saved = db.getOrCreateAgentBinding(agent.id, "telegram", "agent", cwd);
  assert.equal(saved.agent_id, agent.id);
  assert.equal(saved.thread_id, "thread-fresh-1");
  assert.match(String(fromAgent.text), /-m agent-model/);
  assert.match(String(fromAgent.text), /-c model_reasoning_effort=high/);

  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "binding", cwd);
  db.setBindingModel(binding.id, "binding-model");
  db.setBindingEffort(binding.id, "xhigh");
  const fromBinding = await svc.handleIncoming({
    kind: "telegram", chatId: "binding", text: "ping", workdir: cwd, agentId: agent.id,
  });
  assert.equal(fromBinding.ok, true);
  assert.match(String(fromBinding.text), /-m binding-model/);
  assert.match(String(fromBinding.text), /-c model_reasoning_effort=xhigh/);
});

test("cancelTurn terminates the active child for one binding", async (t) => {
  const { cwd, db } = serviceFixture(t, "slow");
  const svc = new AgentService({ db, codexBin: FAKE, timeoutMs: 30_000 });
  const binding = db.getOrCreateBinding("telegram", "stop-me", cwd);
  let sawThread = () => {};
  const threadSeen = new Promise<void>((resolve) => {
    sawThread = resolve;
  });

  const pending = svc.handleIncoming({
    kind: "telegram",
    chatId: "stop-me",
    text: "please stop",
    workdir: cwd,
    onEvent: (event) => {
      if (event.kind === "thread") sawThread();
    },
  });
  await threadSeen;

  assert.equal(svc.cancelTurn(binding.id), true);
  const result = await pending;
  assert.equal(result.ok, false);
  assert.match(String(result.error), /codex exited|timed out|signal/i);
  assert.equal(svc.cancelTurn(binding.id), false);
  assert.equal(db.getBinding(binding.id)?.status, "idle");
});

test("shutdown rejects queued entries and AgentService marks each job error", async (t) => {
  const { cwd, db } = serviceFixture(t, "slow");
  const svc = new AgentService({ db, codexBin: FAKE, timeoutMs: 30_000 });
  let sawThread!: () => void;
  const started = new Promise<void>((resolve) => { sawThread = resolve; });
  const first = svc.handleIncoming({
    kind: "telegram", chatId: "shutdown", text: "active", workdir: cwd,
    onEvent: (event) => { if (event.kind === "thread") sawThread(); },
  });
  await started;
  const second = svc.handleIncoming({ kind: "telegram", chatId: "shutdown", text: "queued", workdir: cwd });
  svc.shutdown();
  const queued = await second;
  assert.equal(queued.ok, false);
  assert.match(queued.error ?? "", /queue is closed/);
  await first;
  const binding = db.getOrCreateBinding("telegram", "shutdown", cwd);
  const queuedJob = db.listJobs(binding.id, 10).find((job) => job.prompt_preview === "queued");
  assert.equal(queuedJob?.state, "error");
  assert.match(queuedJob?.error ?? "", /queue is closed/);
});

test("agent with default model+effort adds no -m/-c flags", async (t) => {
  const { cwd, db } = serviceFixture(t, "ok", "ARGS");
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  const svc = new AgentService({ db, codexBin: FAKE });
  const res = await svc.handleIncoming({
    kind: "telegram", chatId: "43", text: "ping", workdir: cwd, agentId: agent.id,
  });
  assert.equal(res.ok, true);
  assert.ok(!/-m /.test(String(res.text)));
  assert.ok(!/model_reasoning_effort/.test(String(res.text)));
});

test("full_access=0 gate allow-once runs one turn without flipping the agent", async (t) => {
  const { cwd, db } = serviceFixture(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.updateAgent(agent.id, { full_access: 0 });
  db.addAgentAllowlist(agent.id, "42");
  const approvals = createApprovalStore(600_000, { autoExpire: false, idFactory: () => "ap_once" });
  const svc = new AgentService({ db, codexBin: FAKE, approvalStore: approvals });
  const res = await svc.handleIncoming({
    kind: "telegram",
    chatId: "42",
    text: "needs approval",
    workdir: cwd,
    agentId: agent.id,
    onApprovalRequest: async (req) => {
      assert.equal(req.id, "ap_once");
      assert.equal(svc.resolveApproval({ id: req.id, decision: "allow-once", bindingId: req.bindingId, agentId: agent.id }), "resolved");
    },
  });

  assert.equal(res.ok, true);
  assert.equal(db.getAgent(agent.id)?.full_access, 0);
  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "42", cwd);
  assert.equal(db.listJobs(binding.id, 10)[0]?.state, "done");
});

test("full_access=0 gate allow-always flips the agent and records lifecycle", async (t) => {
  const { cwd, db } = serviceFixture(t);
  const events = new EventLog({ path: join(cwd, "events.jsonl") });
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.updateAgent(agent.id, { full_access: 0 });
  db.addAgentAllowlist(agent.id, "42");
  const approvals = createApprovalStore(600_000, { autoExpire: false, idFactory: () => "ap_always" });
  const svc = new AgentService({ db, codexBin: FAKE, approvalStore: approvals, events });
  const res = await svc.handleIncoming({
    kind: "telegram",
    chatId: "42",
    text: "needs approval forever",
    workdir: cwd,
    agentId: agent.id,
    onApprovalRequest: async (req) => {
      assert.equal(svc.resolveApproval({ id: req.id, decision: "allow-always", bindingId: req.bindingId, agentId: agent.id }), "resolved");
    },
  });

  assert.equal(res.ok, true);
  assert.equal(db.getAgent(agent.id)?.full_access, 1);
  assert.ok(events.recent(10).some((event) => event.type === "lifecycle"));
  await events.close();
});

test("full_access=0 gate deny and timeout fail closed without running", async (t) => {
  const { cwd, db } = serviceFixture(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.updateAgent(agent.id, { full_access: 0 });
  db.addAgentAllowlist(agent.id, "42");

  const denyStore = createApprovalStore(600_000, { autoExpire: false, idFactory: () => "ap_deny" });
  const denySvc = new AgentService({ db, codexBin: FAKE, approvalStore: denyStore });
  const denied = await denySvc.handleIncoming({
    kind: "telegram",
    chatId: "42",
    text: "deny me",
    workdir: cwd,
    agentId: agent.id,
    onApprovalRequest: async (req) => {
      assert.equal(denySvc.resolveApproval({ id: req.id, decision: "deny", bindingId: req.bindingId, agentId: agent.id }), "resolved");
    },
  });
  assert.equal(denied.ok, false);
  assert.match(String(denied.error), /denied/);

  let now = 1_000;
  const timeoutStore = createApprovalStore(500, {
    autoExpire: false,
    now: () => now,
    idFactory: () => "ap_timeout",
  });
  const timeoutSvc = new AgentService({ db, codexBin: FAKE, approvalStore: timeoutStore });
  let requested = false;
  const pending = timeoutSvc.handleIncoming({
    kind: "telegram",
    chatId: "42",
    text: "timeout me",
    workdir: cwd,
    agentId: agent.id,
    onApprovalRequest: async () => {
      requested = true;
    },
  });
  await waitForCondition(() => requested, "approval request");
  now = 1_501;
  assert.equal(timeoutSvc.cleanupApprovals(now).length, 1);
  const timedOut = await pending;
  assert.equal(timedOut.ok, false);
  assert.match(String(timedOut.error), /timed out/);

  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "42", cwd);
  assert.equal(db.getBinding(binding.id)?.thread_id, null);
});

test("resolveApproval rejects unauthorized binding attempts and leaves request pending", async (t) => {
  const { cwd, db } = serviceFixture(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.updateAgent(agent.id, { full_access: 0 });
  db.addAgentAllowlist(agent.id, "42");
  const approvals = createApprovalStore(600_000, { autoExpire: false, idFactory: () => "ap_auth" });
  const svc = new AgentService({ db, codexBin: FAKE, approvalStore: approvals });
  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "42", cwd);
  const other = db.getOrCreateAgentBinding(agent.id, "telegram", "43", cwd);
  approvals.request({ bindingId: binding.id, promptHash: "hash", workdir: cwd });

  assert.equal(svc.resolveApproval({ id: "ap_auth", decision: "allow-once", bindingId: other.id, agentId: agent.id }), "unauthorized");
  assert.equal(approvals.pending.has("ap_auth"), true);
  assert.equal(svc.resolveApproval({ id: "ap_auth", decision: "allow-once", bindingId: binding.id, agentId: agent.id }), "resolved");
});

test("resolveApproval rejects a callback from another Telegram topic", (t) => {
  const { cwd, db } = serviceFixture(t);
  const agent = db.createAgent("telegram-topic-approval", "telegram", "tok");
  db.addAgentAllowlist(agent.id, "42");
  const approvals = createApprovalStore(600_000, { autoExpire: false, idFactory: () => "ap_topic" });
  const svc = new AgentService({ db, approvalStore: approvals });
  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "42", cwd, "22");
  approvals.request({ bindingId: binding.id, promptHash: "hash", workdir: cwd });
  assert.equal(svc.resolveApproval({ id: "ap_topic", decision: "allow-once", chatId: "42", topicId: "11", agentId: agent.id }), "unauthorized");
  assert.equal(approvals.pending.has("ap_topic"), true);
  assert.equal(svc.resolveApproval({ id: "ap_topic", decision: "allow-once", chatId: "42", topicId: "22", agentId: agent.id }), "resolved");
});

test("listPendingApprovals filters by binding/agent and prunes expired requests", async (t) => {
  const { cwd, db } = serviceFixture(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  const otherAgent = db.createAgent("telegram-2", "telegram", "tok2");
  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "42", cwd);
  const otherBinding = db.getOrCreateAgentBinding(otherAgent.id, "telegram", "43", cwd);
  let now = 1_000;
  let nextId = 0;
  const approvals = createApprovalStore(100, {
    autoExpire: false,
    now: () => now,
    idFactory: () => `ap_${++nextId}`,
  });
  const svc = new AgentService({ db, codexBin: FAKE, approvalStore: approvals });
  approvals.request({ bindingId: binding.id, promptHash: "hash-a", workdir: cwd });
  approvals.request({ bindingId: otherBinding.id, promptHash: "hash-b", workdir: cwd });

  assert.deepEqual(svc.listPendingApprovals({ agentId: agent.id }).map((req) => req.id), ["ap_1"]);
  assert.deepEqual(svc.listPendingApprovals({ bindingId: otherBinding.id }).map((req) => req.id), ["ap_2"]);

  now = 1_101;
  assert.deepEqual(svc.listPendingApprovals(), []);
  assert.equal(approvals.pending.size, 0);
});

async function waitForCondition(predicate: () => boolean, label: string): Promise<void> {
  const deadline = Date.now() + 1000;
  while (Date.now() < deadline) {
    if (predicate()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.fail(`timed out waiting for ${label}`);
}

test("approval store resolves decisions and invokes cleanup callbacks", async () => {
  const store = createApprovalStore(1_000, { autoExpire: false, idFactory: () => "ap_1" });
  const req = store.request({ bindingId: 7, promptHash: "h123", workdir: "/tmp/w" });
  let cleaned = "";
  assert.equal(store.registerCleanup(req.id, (_request, outcome) => {
    cleaned = outcome.decision;
  }), true);
  const wait = store.wait(req.id);

  assert.equal(store.resolve(req.id, "allow-once")?.id, req.id);
  assert.deepEqual(await wait, { decision: "allow-once", timedOut: false });
  assert.equal(cleaned, "allow-once");
  assert.equal(store.pending.size, 0);
});

test("approval store cleanup expires requests fail-closed without sleeps", async () => {
  let now = 10_000;
  const store = createApprovalStore(500, {
    autoExpire: false,
    now: () => now,
    idFactory: () => "ap_expire",
  });
  const req = store.request({ bindingId: 9, promptHash: "h456", workdir: "/tmp/w" });
  const wait = store.wait(req.id);

  now = 10_499;
  assert.equal(store.cleanup(now).length, 0);
  now = 10_500;
  assert.deepEqual(store.cleanup(now).map((entry) => entry.id), [req.id]);
  assert.deepEqual(await wait, { decision: "deny", timedOut: true });
  assert.equal(store.pending.size, 0);
});

test("approval formatters expose allow-once, allow-always, and deny actions", () => {
  const req = { id: "ap_fmt", bindingId: 1, promptHash: "abc123", workdir: "/tmp/w", expiresAt: 123 };
  const tg = formatApprovalForTelegram(req);
  const actions = tg.keyboard.flat().map((button) => decodeCallback(button.callback_data ?? ""));
  assert.deepEqual(actions, [
    { type: "approve", payload: "ap_fmt:allow-once" },
    { type: "approve", payload: "ap_fmt:allow-always" },
    { type: "deny", payload: "ap_fmt:deny" },
  ]);

  const dc = formatApprovalForDiscord(req);
  assert.deepEqual(dc.components[0].components.map((button) => button.custom_id), [
    "approval:ap_fmt:allow-once",
    "approval:ap_fmt:allow-always",
    "approval:ap_fmt:deny",
  ]);
  const disabled = formatApprovalForDiscord(req, true);
  assert.ok(disabled.components[0].components.every((button) => button.disabled === true));
});

test("default approval ids do not repeat across fresh stores after a restart", () => {
  const a = createApprovalStore(1_000, { autoExpire: false });
  const b = createApprovalStore(1_000, { autoExpire: false });
  const first = a.request({ bindingId: 1, promptHash: "one", workdir: "/tmp" });
  const second = b.request({ bindingId: 1, promptHash: "two", workdir: "/tmp" });
  assert.notEqual(first.id, second.id);
  assert.equal(b.resolve(first.id, "allow-once"), null, "stale id cannot resolve a new request");
  assert.equal(b.resolve(second.id, "allow-once")?.promptHash, "two");
});
