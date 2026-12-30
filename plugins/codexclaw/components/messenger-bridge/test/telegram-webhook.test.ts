/** telegram-webhook.test.ts — Telegram webhook ingress security, dedup, and enqueue. */
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { AgentService, IncomingRequest, IncomingResult } from "../src/agent-service.ts";
import { openBridgeDb, type BridgeDb } from "../src/db.ts";
import { TelegramApi } from "../src/telegram-api.ts";
import type { TelegramProgressDeps } from "../src/telegram-progress.ts";
import { createWebhookHandler, telegramWebhookSecretFromUrl } from "../src/telegram-webhook.ts";

interface FakeRes extends ServerResponse {
  status?: number;
  body?: string;
}

function tempDb(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "tg-webhook-test-"));
  const db = openBridgeDb(cwd);
  t.after(() => {
    db.close();
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  return { db, cwd };
}

function webhook(db: BridgeDb, workdir: string, agentId: number, api = fakeApi(),
  agentService = stubAgent(Promise.resolve({ ok: true, text: "unused" })),
  options: Pick<Parameters<typeof createWebhookHandler>[0], "richSupported" | "progressDeps" | "botUsername"> = {}) {
  return createWebhookHandler({ db, workdir, agentId, api, agentService, secretToken: "s3", ...options });
}

function fakeReq(path: string, body: unknown, headerSecret = "s3"): IncomingMessage {
  let sent = false;
  const req = new Readable({
    read() {
      if (sent) return;
      sent = true;
      this.push(JSON.stringify(body));
      this.push(null);
    },
  }) as IncomingMessage;
  req.url = path;
  req.headers = { "x-telegram-bot-api-secret-token": headerSecret };
  return req;
}

function fakeRes(): FakeRes {
  return {
    writeHead(status: number) {
      this.status = status;
      return this;
    },
    end(payload?: string | Buffer) {
      this.body = payload ? String(payload) : "";
      return this;
    },
  } as FakeRes;
}

function fakeApi(): TelegramApi & { sent: Array<{ method: string; payload: unknown }> } {
  const sent: Array<{ method: string; payload: unknown }> = [];
  return {
    sent,
    sendMessage: async (payload: unknown) => {
      sent.push({ method: "sendMessage", payload });
      return { ok: true, result: { message_id: 1, chat: { id: 1, type: "private" } } };
    },
    sendRichMessage: async (payload: unknown) => {
      sent.push({ method: "sendRichMessage", payload });
      return { ok: true, result: { message_id: 1, chat: { id: 1, type: "private" } } };
    },
    sendRichMessageDraft: async (payload: unknown) => {
      sent.push({ method: "sendRichMessageDraft", payload });
      return { ok: true, result: true };
    },
    sendChatAction: async (chatId: string, messageThreadId?: number) => {
      sent.push({ method: "sendChatAction", payload: { chatId, messageThreadId } });
      return { ok: true, result: true };
    },
    editMessageText: async (...payload: unknown[]) => {
      sent.push({ method: "editMessageText", payload });
      return { ok: true, result: { message_id: 1, chat: { id: 1, type: "private" } } };
    },
    deleteMessage: async (...payload: unknown[]) => {
      sent.push({ method: "deleteMessage", payload });
      return { ok: true, result: true };
    },
    sendDocument: async (payload: unknown) => {
      sent.push({ method: "sendDocument", payload });
      return { ok: true, result: { message_id: 1, chat: { id: 1, type: "private" } } };
    },
    sendMessageWithKeyboard: async (payload: unknown) => {
      sent.push({ method: "sendMessageWithKeyboard", payload });
      return { ok: true, result: { message_id: 1, chat: { id: 1, type: "private" } } };
    },
    editMessageReplyMarkup: async (...payload: unknown[]) => {
      sent.push({ method: "editMessageReplyMarkup", payload });
      return { ok: true, result: { message_id: 1, chat: { id: 1, type: "private" } } };
    },
    answerCallbackQuery: async () => ({ ok: true, result: true }),
    getChat: async (chatId: string) => {
      sent.push({ method: "getChat", payload: { chatId } });
      return { ok: true, result: { id: Number(chatId), type: "private" } };
    },
    pinChatMessage: async (payload: unknown) => {
      sent.push({ method: "pinChatMessage", payload });
      return { ok: true, result: true };
    },
    unpinChatMessage: async (...payload: unknown[]) => {
      sent.push({ method: "unpinChatMessage", payload });
      return { ok: true, result: true };
    },
    setWebhook: async () => ({ ok: true, result: true }),
  } as unknown as TelegramApi & { sent: Array<{ method: string; payload: unknown }> };
}

function deliveryCalls(api: ReturnType<typeof fakeApi>) {
  return api.sent.filter((entry) => !["getChat", "pinChatMessage", "unpinChatMessage"].includes(entry.method));
}

function stubAgent(result: Promise<IncomingResult>): AgentService & { enqueued: IncomingRequest[] } {
  const enqueued: IncomingRequest[] = [];
  return {
    enqueued,
    enqueueIncoming: (req: IncomingRequest) => {
      enqueued.push(req);
      return { bindingId: 1, jobId: 1, result };
    },
    handleIncoming: async (req: IncomingRequest) => {
      enqueued.push(req);
      return result;
    },
    cancelTurn: () => false,
    shutdown() {},
  } as unknown as AgentService & { enqueued: IncomingRequest[] };
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setImmediate(resolve));
}

function manualProgressClock() {
  let now = 10_000;
  let nextId = 1;
  const timers = new Map<number, { at: number; callback: () => void }>();
  const deps: TelegramProgressDeps = {
    now: () => now,
    setTimeout(callback, ms) {
      const id = nextId++;
      timers.set(id, { at: now + ms, callback });
      return id;
    },
    clearTimeout: (id) => { timers.delete(id as number); },
    setInterval: () => nextId++,
    clearInterval: () => {},
  };
  return {
    deps,
    async advance(ms: number) {
      now += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.at > now) continue;
        timers.delete(id);
        timer.callback();
        await settle();
      }
    },
  };
}

test("telegramWebhookSecretFromUrl extracts only Telegram webhook URLs", () => {
  assert.equal(telegramWebhookSecretFromUrl("https://x.test/webhook/telegram/secret"), "secret");
  assert.equal(telegramWebhookSecretFromUrl("https://x.test/nope/secret"), null);
  assert.equal(telegramWebhookSecretFromUrl("not a url"), null);
});

test("webhook rejects when either path or header secret is wrong", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  const handler = webhook(db, cwd, agent.id);

  const badPath = fakeRes();
  await handler(fakeReq("/webhook/telegram/wrong", { update_id: 1 }), badPath);
  assert.equal(badPath.status, 403);

  const badHeader = fakeRes();
  await handler(fakeReq("/webhook/telegram/s3", { update_id: 1 }, "wrong"), badHeader);
  assert.equal(badHeader.status, 403);
  assert.equal(db.getAgent(agent.id)?.poll_offset, 0);
});

test("webhook dedups by agent poll_offset and does not enqueue duplicates", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.setAgentPollOffset(agent.id, 10);
  db.addAgentAllowlist(agent.id, "500");
  const svc = stubAgent(Promise.resolve({ ok: true, text: "unused" }));
  const res = fakeRes();
  await webhook(db, cwd, agent.id, fakeApi(), svc)(fakeReq("/webhook/telegram/s3", {
    update_id: 9,
    message: { message_id: 9, text: "hello", chat: { id: 500, type: "private" } },
  }), res);

  assert.equal(res.status, 200);
  assert.match(res.body ?? "", /duplicate/);
  assert.equal(svc.enqueued.length, 0);
  assert.equal(db.getAgent(agent.id)?.poll_offset, 10);
});

test("webhook responds 200 after enqueue without waiting for turn completion", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.addAgentAllowlist(agent.id, "500");
  let resolveTurn = (_result: IncomingResult) => {};
  const turn = new Promise<IncomingResult>((resolve) => {
    resolveTurn = resolve;
  });
  const svc = stubAgent(turn);
  const api = fakeApi();
  const res = fakeRes();

  await webhook(db, cwd, agent.id, api, svc)(fakeReq("/webhook/telegram/s3", {
    update_id: 11,
    message: { message_id: 11, text: "hello", chat: { id: 500, type: "private" } },
  }), res);

  assert.equal(res.status, 200);
  assert.equal(db.getAgent(agent.id)?.poll_offset, 12);
  assert.equal(svc.enqueued.length, 1);
  assert.equal(svc.enqueued[0].text, "hello");
  assert.deepEqual(deliveryCalls(api), [{ method: "sendChatAction", payload: { chatId: "500", messageThreadId: undefined } }]);

  resolveTurn({ ok: true, text: "answer" });
  await new Promise((resolve) => setImmediate(resolve));
  const delivered = deliveryCalls(api);
  assert.equal(delivered[1].method, "sendRichMessage");
  assert.match(JSON.stringify(delivered[1].payload), /answer/);
  assert.ok(api.sent.some((entry) => entry.method === "unpinChatMessage"));
});

test("webhook dispatches /sessions through command definitions", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.addAgentAllowlist(agent.id, "500");
  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "500", cwd);
  db.setBindingThread(binding.id, "thread-abcdefghi");
  const api = fakeApi();
  const res = fakeRes();

  await webhook(db, cwd, agent.id, api)(fakeReq("/webhook/telegram/s3", {
    update_id: 12,
    message: { message_id: 12, text: "/sessions", chat: { id: 500, type: "private" } },
  }), res);

  assert.equal(res.status, 200);
  assert.equal(api.sent[0]?.method, "sendMessage");
  assert.match(JSON.stringify(api.sent[0]?.payload), /<b>Sessions<\/b>/);
  assert.match(JSON.stringify(api.sent[0]?.payload), /HTML/);
});

test("webhook /start deep-link admits a chat without an open window", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.createAgentPairingCode(agent.id, sha256Hex("pair-code"), 60);
  const api = fakeApi();
  const res = fakeRes();

  await webhook(db, cwd, agent.id, api)(fakeReq("/webhook/telegram/s3", {
    update_id: 20,
    message: { message_id: 20, text: "/start pair-code", chat: { id: 700, type: "private" } },
  }), res);
  await settle();

  assert.equal(res.status, 200);
  assert.equal(db.isAgentAllowed(agent.id, "700"), true);
  assert.match(JSON.stringify(api.sent), /connected/);
});

test("webhook /start rejects expired and already-consumed deep-link codes", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.createAgentPairingCode(agent.id, sha256Hex("expired"), -1);
  db.createAgentPairingCode(agent.id, sha256Hex("once"), 60);
  const handler = webhook(db, cwd, agent.id);

  const expired = fakeRes();
  await handler(fakeReq("/webhook/telegram/s3", {
    update_id: 21,
    message: { message_id: 21, text: "/start expired", chat: { id: 701, type: "private" } },
  }), expired);
  await settle();
  assert.equal(db.isAgentAllowed(agent.id, "701"), false);

  const first = fakeRes();
  await handler(fakeReq("/webhook/telegram/s3", {
    update_id: 22,
    message: { message_id: 22, text: "/start once", chat: { id: 702, type: "private" } },
  }), first);
  await settle();
  assert.equal(db.isAgentAllowed(agent.id, "702"), true);

  const second = fakeRes();
  await handler(fakeReq("/webhook/telegram/s3", {
    update_id: 23,
    message: { message_id: 23, text: "/start once", chat: { id: 703, type: "private" } },
  }), second);
  await settle();
  assert.equal(db.isAgentAllowed(agent.id, "703"), false);
});

test("webhook unpaired bare /start does not pre-create a binding", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  const res = fakeRes();

  await webhook(db, cwd, agent.id)(fakeReq("/webhook/telegram/s3", {
    update_id: 24,
    message: { message_id: 24, text: "/start", chat: { id: 704, type: "private" } },
  }), res);
  await settle();

  assert.equal(res.status, 200);
  assert.equal(db.isAgentAllowed(agent.id, "704"), false);
  assert.deepEqual(db.listBindingsForChat("telegram", "704", agent.id), []);
});

test("webhook private turns use draft progress and formatted final output", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.addAgentAllowlist(agent.id, "500");
  let resolveTurn = (_result: IncomingResult) => {};
  const turn = new Promise<IncomingResult>((resolve) => {
    resolveTurn = resolve;
  });
  const svc = stubAgent(turn);
  const api = fakeApi();
  const res = fakeRes();

  await webhook(db, cwd, agent.id, api, svc, { richSupported: true })(fakeReq("/webhook/telegram/s3", {
    update_id: 12,
    message: { message_id: 12, text: "hello", chat: { id: 500, type: "private" } },
  }), res);

  assert.equal(res.status, 200);
  svc.enqueued[0].onEvent?.({ kind: "tool_call", phase: "started", callId: "private-1", name: "check", input: "" });
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(deliveryCalls(api).map((entry) => entry.method), ["sendChatAction", "sendRichMessageDraft"]);

  resolveTurn({ ok: true, text: "answer" });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(deliveryCalls(api).at(-1)?.method, "sendRichMessage");
});

test("webhook private fallback survives delete failure and still sends the final answer", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.addAgentAllowlist(agent.id, "501");
  let resolveTurn = (_result: IncomingResult) => {};
  const turn = new Promise<IncomingResult>((resolve) => {
    resolveTurn = resolve;
  });
  const svc = stubAgent(turn);
  const api = fakeApi();
  api.deleteMessage = async () => { throw new Error("delete failed"); };
  const clock = manualProgressClock();

  await webhook(db, cwd, agent.id, api, svc, { richSupported: false, progressDeps: clock.deps })(fakeReq("/webhook/telegram/s3", {
    update_id: 30,
    message: { message_id: 30, text: "hello", chat: { id: 501, type: "private" } },
  }), fakeRes());
  await settle();

  assert.ok(api.sent.some((entry) => entry.method === "sendMessage" && JSON.stringify(entry.payload).includes("disableNotification")));
  svc.enqueued[0].onEvent?.({ kind: "status", label: "working" });
  await clock.advance(2_000);
  resolveTurn({ ok: true, text: "durable answer" });
  await settle();
  await settle();
  assert.ok(api.sent.some((entry) => entry.method === "sendMessage" && JSON.stringify(entry.payload).includes("durable answer")));
});

test("webhook /retry forwards events and uses the command message id for drafts", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.addAgentAllowlist(agent.id, "502");
  const binding = db.getOrCreateAgentBinding(agent.id, "telegram", "502", cwd);
  db.createJob(binding.id, "retry webhook");
  let resolveTurn = (_result: IncomingResult) => {};
  const turn = new Promise<IncomingResult>((resolve) => {
    resolveTurn = resolve;
  });
  const svc = stubAgent(turn);
  const api = fakeApi();

  await webhook(db, cwd, agent.id, api, svc, { richSupported: true })(fakeReq("/webhook/telegram/s3", {
    update_id: 31,
    message: { message_id: 81, text: "/retry", chat: { id: 502, type: "private" } },
  }), fakeRes());
  await settle();

  assert.equal(typeof svc.enqueued[0]?.onEvent, "function");
  svc.enqueued[0].onEvent?.({ kind: "tool_call", phase: "started", callId: "retry-1", name: "retry", input: "draft" });
  await settle();
  const draft = api.sent.find((entry) => entry.method === "sendRichMessageDraft");
  assert.match(JSON.stringify(draft?.payload), /"draftId":81/);
  resolveTurn({ ok: true, text: "retried" });
  await settle();
});

test("webhook forum topic progress is silent, edited in-topic, deleted before the separate final", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("telegram-1", "telegram", "tok");
  db.addAgentAllowlist(agent.id, "-500");
  let resolveTurn = (_result: IncomingResult) => {};
  const turn = new Promise<IncomingResult>((resolve) => {
    resolveTurn = resolve;
  });
  const svc = stubAgent(turn);
  const api = fakeApi();
  const res = fakeRes();
  const clock = manualProgressClock();

  await webhook(db, cwd, agent.id, api, svc, { botUsername: "cxcbot", progressDeps: clock.deps })(fakeReq("/webhook/telegram/s3", {
    update_id: 13,
    message: {
      message_id: 13,
      text: "@cxcbot work here",
      chat: { id: -500, type: "supergroup", is_forum: true },
      is_topic_message: true,
      message_thread_id: 44,
    },
  }), res);

  assert.equal(res.status, 200);
  assert.equal(svc.enqueued[0]?.topicId, "44");
  assert.equal(typeof svc.enqueued[0]?.onEvent, "function");
  assert.deepEqual(deliveryCalls(api)[0], { method: "sendChatAction", payload: { chatId: "-500", messageThreadId: 44 } });
  await settle();
  const status = api.sent.find((entry) => entry.method === "sendMessage");
  assert.deepEqual(status?.payload, {
    chatId: "-500",
    text: "🔄 Working…",
    messageThreadId: 44,
    disableNotification: true,
  });

  svc.enqueued[0].onEvent?.({ kind: "tool_call", phase: "started", callId: "topic-1", name: "read", input: "src/topic.ts" });
  await clock.advance(2_000);
  const edit = api.sent.find((entry) => entry.method === "editMessageText");
  assert.match(JSON.stringify(edit?.payload), /src\/topic\.ts/);

  resolveTurn({ ok: true, text: "answer" });
  await settle();
  await settle();
  const methods = deliveryCalls(api).map((entry) => entry.method);
  assert.ok(methods.indexOf("deleteMessage") < methods.lastIndexOf("sendRichMessage"));
});

test("sendMessage serializes disable_notification only when explicitly set", async () => {
  const bodies: Record<string, unknown>[] = [];
  const api = new TelegramApi("TOKEN", async (_url, init) => {
    bodies.push(JSON.parse(String(init?.body)));
    return { json: async () => ({ ok: true, result: true }) } as Response;
  });

  await api.sendMessage({ chatId: 1, text: "silent", disableNotification: true });
  await api.sendMessage({ chatId: 1, text: "normal" });

  assert.equal(bodies[0].disable_notification, true);
  assert.equal("disable_notification" in bodies[1], false);
});

test("setWebhook sends secret_token and allowed update types", async () => {
  const calls: Array<{ method: string; body: Record<string, unknown> }> = [];
  const api = new TelegramApi("TOKEN", async (url, init) => {
    calls.push({
      method: url.split("/").pop() ?? "",
      body: init?.body ? JSON.parse(String(init.body)) : {},
    });
    return { json: async () => ({ ok: true, result: true }) } as Response;
  });

  const res = await api.setWebhook("https://bridge.example/webhook/telegram/s3", "s3");
  assert.equal(res.ok, true);
  assert.equal(calls[0].method, "setWebhook");
  assert.deepEqual(calls[0].body, {
    url: "https://bridge.example/webhook/telegram/s3",
    secret_token: "s3",
    allowed_updates: ["message", "callback_query"],
  });
});

test("getChat, silent pin, and explicit-id unpin use exact request shapes", async () => {
  const calls: Array<{ method: string; body: Record<string, unknown> }> = [];
  const api = new TelegramApi("TOKEN", async (url, init) => {
    calls.push({ method: url.split("/").pop() ?? "", body: JSON.parse(String(init?.body)) });
    return { json: async () => ({ ok: true, result: true }) } as Response;
  });
  await api.getChat(5);
  await api.pinChatMessage({ chatId: 5, messageId: 9, disableNotification: true });
  await api.unpinChatMessage(5, 9);
  assert.deepEqual(calls, [
    { method: "getChat", body: { chat_id: 5 } },
    { method: "pinChatMessage", body: { chat_id: 5, message_id: 9, disable_notification: true } },
    { method: "unpinChatMessage", body: { chat_id: 5, message_id: 9 } },
  ]);
});

test("sendDocument uploads in-memory files as multipart", async () => {
  const calls: Array<{ method: string; headers: Record<string, string>; body: string }> = [];
  const api = new TelegramApi("TOKEN", async (url, init) => {
    calls.push({
      method: url.split("/").pop() ?? "",
      headers: init?.headers as Record<string, string>,
      body: new TextDecoder().decode(init?.body as Uint8Array),
    });
    return { json: async () => ({ ok: true, result: { message_id: 1, chat: { id: 1, type: "private" } } }) } as Response;
  });

  const res = await api.sendDocument({
    chatId: 500,
    document: { name: "codex-output.txt", content: "hello file" },
    caption: "output",
  });

  assert.equal(res.ok, true);
  assert.equal(calls[0].method, "sendDocument");
  assert.match(calls[0].headers["content-type"], /^multipart\/form-data; boundary=codexclaw-/);
  assert.match(calls[0].body, /name="chat_id"\r\n\r\n500/);
  assert.match(calls[0].body, /filename="codex-output\.txt"/);
  assert.match(calls[0].body, /hello file/);
});
