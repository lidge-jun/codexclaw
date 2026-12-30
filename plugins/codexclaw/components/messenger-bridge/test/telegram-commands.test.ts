import {
  buildEffortPicker,
  buildModelPicker,
  modelToken,
  buildToolProgressPicker,
  decodeCallback,
  encodeCallback,
  handleCallback,
} from "../src/telegram-interactive.ts";
import type { TgCallbackQuery } from "../src/telegram-api.ts";
/** telegram-commands.test.ts — Telegram command registry and bridge command handlers. */
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AgentService, IncomingRequest, IncomingResult } from "../src/agent-service.ts";
import type { ApprovalRequest } from "../src/approval-relay.ts";
import { openBridgeDb, type BridgeDb } from "../src/db.ts";
import {
  findCommandDef,
  parseCommand,
  type CommandContext,
} from "../src/telegram-commands.ts";
import type { TelegramApi, TgMessage } from "../src/telegram-api.ts";

function tempDb(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "tg-commands-test-"));
  const db = openBridgeDb(cwd);
  t.after(() => {
    db.close();
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  return { db, cwd };
}

function stubAgentService(impl?: (req: IncomingRequest) => Promise<IncomingResult>): AgentService {
  return {
    handleIncoming: impl ?? (async () => ({ ok: true, text: "unused" })),
    cancelTurn: () => false,
    registerApprovalCleanup: () => true,
    shutdown() {},
  } as unknown as AgentService;
}

function fakeApi(): TelegramApi {
  return {
    deleteForumTopic: async () => ({ ok: true, result: true }),
  } as unknown as TelegramApi;
}

function baseCtx(db: BridgeDb, cwd: string, overrides: Partial<CommandContext> = {}): CommandContext {
  const msg: TgMessage = { message_id: 1, text: "", chat: { id: 100, type: "private" } };
  return {
    chatId: "100",
    args: "",
    db,
    agentService: stubAgentService(),
    binding: null,
    agentId: null,
    workdir: cwd,
    api: fakeApi(),
    msg,
    pendingDeletes: new Map(),
    deleteTtlMs: 60_000,
    isAllowedChat: () => true,
    isHandshakeOpen: () => false,
    admitChat: () => {},
    removeChat: () => {},
    setPaused: () => {},
    log: () => {},
    ...overrides,
  };
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

test("parseCommand handles args, bot suffixes, and non-command text", () => {
  assert.deepEqual(parseCommand("/model gpt-5.5"), { command: "model", args: "gpt-5.5" });
  assert.deepEqual(parseCommand("/status@cxcbot"), { command: "status", args: "" });
  assert.equal(parseCommand("hello /status"), null);
});

test("/start deep-link admits a chat without an open window", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.createAgentPairingCode(agent.id, sha256Hex("pair-code"), 60);
  let admitted = "";
  const logs: string[] = [];

  const result = await findCommandDef("start")!.handler(baseCtx(db, cwd, {
    agentId: agent.id,
    args: "pair-code extra",
    isAllowedChat: () => false,
    isHandshakeOpen: () => false,
    admitChat: (chatId) => {
      admitted = chatId;
      db.addAgentAllowlist(agent.id, chatId);
    },
    log: (line) => logs.push(line),
  }));

  assert.equal(admitted, "100");
  assert.equal(db.isAgentAllowed(agent.id, "100"), true);
  assert.match(result?.text ?? "", /connected/);
  assert.deepEqual(logs, ["[tg] deep-link paired chat 100"]);
});

test("/new clears the binding thread without changing the workdir", async (t) => {
  const { db, cwd } = tempDb(t);
  const binding = db.getOrCreateBinding("telegram", "100", cwd);
  db.setBindingThread(binding.id, "thread-1");

  const result = await findCommandDef("new")!.handler(baseCtx(db, cwd));
  assert.equal(db.getBinding(binding.id)?.thread_id, null);
  assert.equal(db.getBinding(binding.id)?.workdir, cwd);
  assert.match(result?.text ?? "", /fresh conversation/);
});

test("/effort validates the enum and updates the binding override", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "100", cwd);
  const bad = await findCommandDef("effort")!.handler(baseCtx(db, cwd, { agentId: agent.id, args: "turbo" }));
  assert.match(bad?.text ?? "", /effort must be one of/);

  const ok = await findCommandDef("effort")!.handler(baseCtx(db, cwd, { agentId: agent.id, args: "xhigh" }));
  assert.equal(db.getAgent(agent.id)?.effort, "default");
  assert.equal(db.getBinding(binding.id)?.effort, "xhigh");
  assert.equal(ok?.text, "Effort set to xhigh");
});

test("/cwd reset uses the command context workdir as the default", async (t) => {
  const { db, cwd } = tempDb(t);
  const other = mkdtempSync(join(tmpdir(), "tg-cwd-other-"));
  t.after(() => rmSync(other, { recursive: true, force: true, maxRetries: 5 }));
  const binding = db.getOrCreateBinding("telegram", "100", cwd);
  db.setBindingWorkdir(binding.id, other);
  const result = await findCommandDef("cwd")!.handler(baseCtx(db, cwd, { args: "reset" }));

  assert.equal(result?.text, `Workdir reset: ${realpathSync(cwd)} (session reset)`);
  assert.equal(db.getBinding(binding.id)?.workdir, realpathSync(cwd));
});

test("plain-mode forum commands operate on the chat-level binding while thread mode keeps topic binding", async (t) => {
  const { db, cwd } = tempDb(t);
  const plainAgent = db.createAgent("telegram-plain", "telegram", "tok-plain");
  db.updateAgent(plainAgent.id, { thread_mode: "plain", model: "agent-plain" });
  const plainChat = db.getOrCreateAgentBinding(plainAgent.id, "telegram", "100", cwd, null);
  const plainTopic = db.getOrCreateAgentBinding(plainAgent.id, "telegram", "100", cwd, "9");
  db.setBindingModel(plainChat.id, "chat-model");
  db.setBindingModel(plainTopic.id, "topic-model");
  const forumMsg: TgMessage = {
    message_id: 1,
    text: "/model reset",
    chat: { id: 100, type: "supergroup", is_forum: true },
    is_topic_message: true,
    message_thread_id: 9,
  };

  const plainResult = await findCommandDef("model")!.handler(baseCtx(db, cwd, {
    agentId: plainAgent.id,
    args: "reset",
    msg: forumMsg,
  }));

  assert.equal(plainResult?.text, "Model reset to agent-plain");
  assert.equal(db.getBinding(plainChat.id)?.model, "default");
  assert.equal(db.getBinding(plainTopic.id)?.model, "topic-model");

  const threadAgent = db.createAgent("telegram-thread", "telegram", "tok-thread");
  db.updateAgent(threadAgent.id, { thread_mode: "thread", model: "agent-thread" });
  const threadChat = db.getOrCreateAgentBinding(threadAgent.id, "telegram", "100", cwd, null);
  const threadTopic = db.getOrCreateAgentBinding(threadAgent.id, "telegram", "100", cwd, "9");
  db.setBindingModel(threadChat.id, "chat-thread-model");
  db.setBindingModel(threadTopic.id, "topic-thread-model");

  const threadResult = await findCommandDef("model")!.handler(baseCtx(db, cwd, {
    agentId: threadAgent.id,
    args: "reset",
    msg: forumMsg,
  }));

  assert.equal(threadResult?.text, "Model reset to agent-thread");
  assert.equal(db.getBinding(threadChat.id)?.model, "chat-thread-model");
  assert.equal(db.getBinding(threadTopic.id)?.model, "default");
});

test("bare /mode shows a Telegram picker with the current mode marked", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.updateAgent(agent.id, { thread_mode: "plain" });
  db.getOrCreateAgentBinding(agent.id, "telegram", "100", cwd);
  const result = await findCommandDef("mode")!.handler(baseCtx(db, cwd, { agentId: agent.id }));
  assert.match(result?.text ?? "", /Current mode: plain/);
  assert.equal(result?.keyboard?.[0]?.length, 2);
  assert.match(result?.keyboard?.[0]?.[1]?.text ?? "", /^\* Plain/);
  assert.match(result?.keyboard?.[0]?.[1]?.callback_data ?? "", /^o:\d+:plain$/);
});

test("/toolprogress uses the named-agent picker and persists explicit values", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-progress", "telegram", "tok");
  db.getOrCreateAgentBinding(agent.id, "telegram", "100", cwd);
  const query = await findCommandDef("toolprogress")!.handler(baseCtx(db, cwd, { agentId: agent.id }));
  assert.match(query?.text ?? "", /Current tool progress: new/);
  assert.equal(query?.keyboard?.flat().length, 4);
  assert.match(query?.keyboard?.flat()[1]?.callback_data ?? "", /^p:\d+:new$/);
  for (const mode of ["off", "new", "all", "verbose"]) {
    const result = await findCommandDef("toolprogress")!.handler(baseCtx(db, cwd, { agentId: agent.id, args: mode }));
    assert.equal(result?.text, `Tool progress set to ${mode}`);
    assert.equal(db.getAgent(agent.id)?.tool_progress, mode);
  }
  const invalid = await findCommandDef("toolprogress")!.handler(baseCtx(db, cwd, { agentId: agent.id, args: "sometimes" }));
  assert.match(invalid?.text ?? "", /must be one of/);
});

test("/retry sends Telegram approval cards through the command context", async (t) => {
  const { db, cwd } = tempDb(t);
  const msg: TgMessage = {
    message_id: 1,
    text: "/retry",
    chat: { id: 100, type: "supergroup", is_forum: true },
    is_topic_message: true,
    message_thread_id: 9,
  };
  const binding = db.getOrCreateBinding("telegram", "100", cwd, "9");
  db.createJob(binding.id, "please retry me");
  const approval: ApprovalRequest = {
    id: "ap_tg_retry",
    bindingId: binding.id,
    promptHash: "hash-tg",
    workdir: cwd,
    expiresAt: 123,
  };
  const sent: unknown[] = [];
  const cleaned: unknown[] = [];
  const cleanups: Array<() => void | Promise<void>> = [];
  const api = {
    deleteForumTopic: async () => ({ ok: true, result: true }),
    sendMessageWithKeyboard: async (params: unknown) => {
      sent.push(params);
      return { ok: true, result: { message_id: 77, chat: msg.chat } };
    },
    editMessageReplyMarkup: async (chatId: string, messageId: number) => {
      cleaned.push({ chatId, messageId });
      return { ok: true, result: { message_id: messageId, chat: msg.chat } };
    },
  } as unknown as TelegramApi;
  const service = {
    handleIncoming: async (req: IncomingRequest) => {
      assert.equal(req.text, "please retry me");
      await req.onApprovalRequest?.(approval);
      return { ok: false, error: "approval required" };
    },
    cancelTurn: () => false,
    registerApprovalCleanup: (_id: string, cleanup: () => void | Promise<void>) => {
      cleanups.push(cleanup);
      return true;
    },
    shutdown() {},
  } as unknown as AgentService;

  const result = await findCommandDef("retry")!.handler(
    baseCtx(db, cwd, { msg, agentService: service, api }),
  );

  assert.match(result?.text ?? "", /approval required/);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0], {
    chatId: "100",
    text: [
      "Approval required before Codex can run.",
      "id: ap_tg_retry",
      "prompt: hash-tg",
      `cwd: ${cwd}`,
      "fallback: /approve ap_tg_retry allow-once",
    ].join("\n"),
    messageThreadId: 9,
    inlineKeyboard: [
      [
        { text: "Allow once", callback_data: "a:ap_tg_retry:allow-once" },
        { text: "Allow always", callback_data: "a:ap_tg_retry:allow-always" },
      ],
      [{ text: "Deny", callback_data: "d:ap_tg_retry:deny" }],
    ],
  });
  assert.equal(cleanups.length, 1);
  await cleanups[0]();
  assert.deepEqual(cleaned, [{ chatId: "100", messageId: 77 }]);
});

interface Call {
  method: string;
  payload: unknown[];
}

function mockApi(): TelegramApi & { calls: Call[] } {
  const calls: Call[] = [];
  return {
    calls,
    answerCallbackQuery: async (...payload: unknown[]) => {
      calls.push({ method: "answerCallbackQuery", payload });
      return { ok: true, result: true };
    },
    sendMessage: async (...payload: unknown[]) => {
      calls.push({ method: "sendMessage", payload });
      return { ok: true, result: { message_id: 1, chat: { id: 1, type: "private" } } };
    },
    editMessageText: async (...payload: unknown[]) => {
      calls.push({ method: "editMessageText", payload });
      return { ok: true, result: { message_id: 1, chat: { id: 1, type: "private" } } };
    },
  } as unknown as TelegramApi & { calls: Call[] };
}

function callback(data: string): TgCallbackQuery {
  return {
    id: "cb-1",
    from: { id: 9 },
    data,
    message: { message_id: 10, chat: { id: 500, type: "private" } },
  };
}

function topicCallback(data: string, topicId: number): TgCallbackQuery {
  return {
    ...callback(data),
    message: {
      message_id: 10,
      chat: { id: 500, type: "supergroup", is_forum: true },
      is_topic_message: true,
      message_thread_id: topicId,
    },
  };
}

function allowAgent(agentId: number) {
  return { agentId, isAllowedChat: (chatId: string) => chatId === "500" };
}

test("encodeCallback/decodeCallback round-trip and enforce Telegram's 64-byte cap", () => {
  const encoded = encodeCallback({ type: "effort_select", payload: "12:xhigh" });
  assert.equal(encoded, "e:12:xhigh");
  assert.deepEqual(decodeCallback(encoded), { type: "effort_select", payload: "12:xhigh" });
  assert.throws(() => encodeCallback({ type: "model_select", payload: "x".repeat(70) }), /64 bytes/);
});

test("pickers emit compact callback_data", () => {
  const modelKeyboard = buildModelPicker([{ id: "gpt-5.5", label: "gpt-5.5" }], "gpt-5.5", 123);
  const effortKeyboard = buildEffortPicker("high", 123);
  const allButtons = [...modelKeyboard.flat(), ...effortKeyboard.flat()];
  assert.ok(allButtons.every((button) => Buffer.byteLength(button.callback_data ?? "", "utf8") <= 64));
  assert.equal(decodeCallback(modelKeyboard[0][0].callback_data ?? "")?.type, "model_select");
  assert.equal(decodeCallback(effortKeyboard[0][0].callback_data ?? "")?.type, "effort_select");
});

test("tool progress picker uses compact callbacks and updates all four modes", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-progress", "telegram", "tok");
  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "500", cwd);
  const picker = buildToolProgressPicker("new", binding.id);
  assert.equal(picker.flat().length, 4);
  assert.ok(picker.flat().every((button) => Buffer.byteLength(button.callback_data ?? "", "utf8") <= 64));
  for (const mode of ["off", "new", "all", "verbose"]) {
    const api = mockApi();
    await handleCallback(
      api,
      callback(encodeCallback({ type: "tool_progress_select", payload: `${binding.id}:${mode}` })),
      db,
      allowAgent(agent.id),
    );
    assert.equal(db.getAgent(agent.id)?.tool_progress, mode);
    assert.ok(api.calls.some((call) => call.method === "editMessageText"));
  }
});

test("handleCallback updates model and always answers the callback", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "500", cwd);
  const firstModel = "fixture/model-a";
  const api = mockApi();

  await handleCallback(api, callback(encodeCallback({ type: "model_select", payload: `${binding.id}:${modelToken(firstModel)}` })), db, allowAgent(agent.id), async () => [{id: "fixture/model-b"}, {id: firstModel}]);

  assert.equal(db.getAgent(agent.id)?.model, "default");
  assert.equal(db.getBinding(binding.id)?.model, firstModel);
  // Old positional callbacks expire rather than selecting a different live row.
  await handleCallback(api, callback(encodeCallback({type:"model_select",payload:`${binding.id}:0`})), db, allowAgent(agent.id), async()=>[{id:"wrong-model"}]);
  assert.equal(db.getBinding(binding.id)?.model, firstModel);
  const rendered = buildModelPicker([{id:firstModel},{id:"fixture/model-b"}],firstModel,binding.id);
  await handleCallback(api,callback(rendered[1][0].callback_data!),db,allowAgent(agent.id),async()=>[{id:"fixture/model-b"},{id:firstModel}]);
  assert.equal(db.getBinding(binding.id)?.model,"fixture/model-b");
  assert.ok(api.calls.some((call) => call.method === "sendMessage"));
  assert.ok(api.calls.some((call) => call.method === "answerCallbackQuery"));
});

test("handleCallback updates effort and answers unknown callbacks", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "500", cwd);
  const api = mockApi();

  await handleCallback(api, callback(encodeCallback({ type: "effort_select", payload: `${binding.id}:minimal` })), db, allowAgent(agent.id));
  await handleCallback(api, callback("unknown"), db, allowAgent(agent.id));

  assert.equal(db.getAgent(agent.id)?.effort, "default");
  assert.equal(db.getBinding(binding.id)?.effort, "minimal");
  const answers = api.calls.filter((call) => call.method === "answerCallbackQuery");
  assert.equal(answers.length, 2);
});

test("handleCallback routes approval buttons and leaves unpaired clicks unresolved", async (t) => {
  const { db } = tempDb(t);
  const api = mockApi();
  const approved = callback(encodeCallback({ type: "approve", payload: "ap_1:allow-always" }));
  let resolved: unknown[] | null = null;

  await handleCallback(api, approved, db, {
    agentId: null,
    isAllowedChat: (chatId) => chatId === "500",
    resolveApproval: (id, decision, chatId) => {
      resolved = [id, decision, chatId];
      return "resolved";
    },
  });

  assert.deepEqual(resolved, ["ap_1", "allow-always", "500"]);
  assert.equal(api.calls.at(-1)?.payload[1], "Approval allow-always");

  const deniedApi = mockApi();
  let called = false;
  await handleCallback(deniedApi, approved, db, {
    agentId: null,
    isAllowedChat: () => false,
    resolveApproval: () => {
      called = true;
      return "resolved";
    },
  });
  assert.equal(called, false);
  assert.equal(deniedApi.calls.at(-1)?.payload[1], "This chat is not paired");
});

test("handleCallback gates mode_select by binding chat and agent", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.addAgentAllowlist(agent.id, "500");
  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "500", cwd);
  const otherBinding = db.getOrCreateAgentBinding(agent.id, "telegram", "501", cwd);
  const deniedApi = mockApi();

  await handleCallback(
    deniedApi,
    callback(encodeCallback({ type: "mode_select", payload: `${otherBinding.id}:plain` })),
    db,
    allowAgent(agent.id),
  );
  assert.equal(db.getAgent(agent.id)?.thread_mode, "thread");
  assert.equal(deniedApi.calls.at(-1)?.payload[1], "This action belongs to another agent");

  const api = mockApi();
  await handleCallback(
    api,
    callback(encodeCallback({ type: "mode_select", payload: `${binding.id}:plain` })),
    db,
    allowAgent(agent.id),
  );
  assert.equal(db.getAgent(agent.id)?.thread_mode, "plain");
  assert.ok(api.calls.some((call) => call.method === "editMessageText"));
  assert.equal(api.calls.at(-1)?.payload[1], "Mode set");
});

test("handleCallback answers malformed mode_select payloads without mutating", async (t) => {
  const { db } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.addAgentAllowlist(agent.id, "500");
  const api = mockApi();

  await handleCallback(api, callback(encodeCallback({ type: "mode_select", payload: "not-a-binding" })), db, allowAgent(agent.id));

  assert.equal(db.getAgent(agent.id)?.thread_mode, "thread");
  assert.equal(api.calls.at(-1)?.payload[1], "Invalid mode selection");
});

test("settings callbacks are isolated to the binding's Telegram topic", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-topic", "telegram", "tok");
  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "500", cwd, "22");
  const denied = mockApi();
  await handleCallback(
    denied,
    topicCallback(encodeCallback({ type: "effort_select", payload: `${binding.id}:high` }), 11),
    db,
    allowAgent(agent.id),
  );
  assert.equal(db.getBinding(binding.id)?.effort, "default");
  assert.equal(denied.calls.at(-1)?.payload[1], "This action belongs to another topic");

  const accepted = mockApi();
  await handleCallback(
    accepted,
    topicCallback(encodeCallback({ type: "effort_select", payload: `${binding.id}:high` }), 22),
    db,
    allowAgent(agent.id),
  );
  assert.equal(db.getBinding(binding.id)?.effort, "high");
});
