import {
  formatForTelegram,
  sendFormattedDiscordOutput,
  segmentOutput,
  shouldSendAsFile,
} from "../src/output-formatter.ts";
import {
  buildActionRow, buildEffortSelect, buildToolProgressSelect, buildModeButtons, buildModelSelect, capDiscordEmbed,
} from "../src/discord-components.ts";
import { matchCommand, registerGlobalCommands } from "../src/discord-commands.ts";
/** discord-interactions.test.ts - interaction callback routing. */
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { realpathSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { handleInteraction, type Interaction, type InteractionContext } from "../src/discord-interactions.ts";
import { openBridgeDb, type BridgeDb } from "../src/db.ts";
import { DiscordApi } from "../src/discord-api.ts";
import type { AgentService, IncomingRequest, IncomingResult } from "../src/agent-service.ts";

function tempDb(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "discord-interactions-test-"));
  const db = openBridgeDb(cwd);
  t.after(() => {
    db.close();
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  return { db, cwd };
}

function stubAgent(impl: (req: IncomingRequest) => Promise<IncomingResult>): AgentService {
  return { handleIncoming: impl, cancelTurn: () => false, shutdown() {} } as unknown as AgentService;
}

function approvalAgent(status: "resolved" | "not_found" | "unauthorized", seen: unknown[]): AgentService {
  return {
    handleIncoming: async () => ({ ok: true, text: "unused" }),
    cancelTurn: () => false,
    resolveApproval: (input: unknown) => {
      seen.push(input);
      return status;
    },
    shutdown() {},
  } as unknown as AgentService;
}

function makeApi() {
  const callbacks: unknown[] = [];
  const edits: unknown[] = [];
  const sends: unknown[] = [];
  const api = {
    createInteractionResponse: async (_id: string, _token: string, response: unknown) => {
      callbacks.push(response);
      return { ok: true, status: 200 };
    },
    editOriginalInteractionResponse: async (_appId: string, _token: string, data: unknown) => {
      edits.push(data);
      return { ok: true, status: 200, data: { id: "m" } };
    },
    sendMessage: async (_channelId: string, content: string) => {
      sends.push({ content });
      return { ok: true, status: 200, data: { id: "fresh" } };
    },
    sendFile: async (_channelId: string, content: string, files: unknown[]) => {
      sends.push({ content, files });
      return { ok: true, status: 200, data: { id: "fresh-file" } };
    },
    editMessage: async () => ({ ok: true, status: 200, data: { id: "progress" } }),
  } as unknown as DiscordApi;
  return { api, callbacks, edits, sends };
}

function makeCtx(db: BridgeDb, cwd: string, agentService?: AgentService): InteractionContext & { edits: unknown[]; callbacks: unknown[]; sends: unknown[] } {
  const { api, callbacks, edits, sends } = makeApi();
  return {
    db,
    agentService: agentService ?? stubAgent(async () => ({ ok: true, text: "unused" })),
    api,
    applicationId: "app-1",
    workdir: cwd,
    callbacks,
    edits,
    sends,
  };
}

test("PING responds with pong type 1", async (t) => {
  const { db, cwd } = tempDb(t);
  const ctx = makeCtx(db, cwd);
  await handleInteraction({ id: "ping", token: "tok", type: 1, channel_id: "" }, ctx);
  assert.deepEqual(ctx.callbacks, [{ type: 1 }]);
  assert.deepEqual(ctx.edits, []);
});

test("failed defer prevents command execution", async (t) => {
  const { db, cwd } = tempDb(t);
  let called = false;
  const ctx = makeCtx(db, cwd, stubAgent(async () => {
    called = true;
    return { ok: true, text: "should not run" };
  }));
  ctx.api.createInteractionResponse = async () => ({ ok: false, status: 401, error: "defer rejected" });
  await assert.rejects(
    handleInteraction({
      id: "defer-fail",
      token: "token",
      type: 2,
      channel_id: "chan-1",
      data: { name: "ask", options: [{ name: "prompt", type: 3, value: "hello" }] },
    }, ctx),
    /defer rejected/,
  );
  assert.equal(called, false);
});

test("component error edit failure is logged once without recursion", async (t) => {
  const { db, cwd } = tempDb(t);
  const logs: string[] = [];
  const ctx = makeCtx(db, cwd);
  let edits = 0;
  ctx.log = (line) => logs.push(line);
  ctx.api.editOriginalInteractionResponse = async () => {
    edits += 1;
    return { ok: false, status: 500, error: "edit rejected" };
  };
  await handleInteraction({
    id: "component-edit-fail",
    token: "token",
    type: 3,
    channel_id: "chan-1",
    data: { custom_id: "unknown" },
  }, ctx);
  assert.equal(edits, 2);
  assert.match(logs.join("\n"), /error edit failed: edit rejected/);
});

test("APPLICATION_COMMAND defers before running the matched command", async (t) => {
  const { db, cwd } = tempDb(t);
  const seen: IncomingRequest[] = [];
  const ctx = makeCtx(db, cwd, stubAgent(async (req) => {
    seen.push(req);
    return { ok: true, text: "answer" };
  }));
  const interaction: Interaction = {
    id: "i1",
    token: "tok1",
    type: 2,
    channel_id: "chan-1",
    data: { name: "ask", options: [{ name: "prompt", type: 3, value: "hello" }] },
  };
  await handleInteraction(interaction, ctx);
  assert.deepEqual(ctx.callbacks, [{ type: 5 }]);
  assert.equal(seen[0].text, "hello");
  assert.equal(seen[0].chatId, "chan-1");
  assert.match(JSON.stringify(ctx.edits[0]), /Working/);
  assert.deepEqual(ctx.sends, [{ content: "answer" }]);
  assert.match(JSON.stringify(ctx.edits[1]), /Final answer sent as a fresh message/);
});

test("MESSAGE_COMPONENT model_select updates a named agent after deferring", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("discord-1", "discord", "T");
  const ctx = makeCtx(db, cwd);
  ctx.agentId = agent.id;
  await handleInteraction({
    id: "i2",
    token: "tok2",
    type: 3,
    channel_id: "chan-1",
    data: { custom_id: "model_select", values: ["gpt-5.5"] },
  }, ctx);
  assert.deepEqual(ctx.callbacks, [{ type: 5 }]);
  const binding = db.getOrCreateAgentBinding(agent.id, "discord", "chan-1", cwd);
  assert.equal(db.getAgent(agent.id)?.model, "default");
  assert.equal(binding.model, "gpt-5.5");
  assert.match(JSON.stringify(ctx.edits[0]), /Model set to gpt-5.5/);
});

test("MESSAGE_COMPONENT retry replays the latest prompt preview", async (t) => {
  const { db, cwd } = tempDb(t);
  const binding = db.getOrCreateBinding("discord", "chan-1", cwd);
  db.createJob(binding.id, "last prompt");
  const seen: IncomingRequest[] = [];
  const events: unknown[] = [];
  const finishes: unknown[] = [];
  const ctx = makeCtx(db, cwd, stubAgent(async (req) => {
    seen.push(req);
    req.onEvent?.({ kind: "status", label: "retrying" });
    return { ok: true, text: "retry result" };
  }));
  ctx.createInteractionProgress = () => ({
    start: async () => {},
    onEvent: (event) => events.push(event),
    finish: async (result) => { finishes.push(result); },
  });
  await handleInteraction({
    id: "i3",
    token: "tok3",
    type: 3,
    channel_id: "chan-1",
    data: { custom_id: "retry" },
  }, ctx);
  assert.equal(seen[0].text, "last prompt");
  assert.deepEqual(events, [{ kind: "status", label: "retrying" }]);
  assert.deepEqual(finishes, [{ ok: true, error: undefined }]);
  assert.deepEqual(ctx.sends, [{ content: "retry result" }]);
});

test("unknown APPLICATION_COMMAND edits the deferred reply with an error", async (t) => {
  const { db, cwd } = tempDb(t);
  const ctx = makeCtx(db, cwd);
  await handleInteraction({
    id: "i4",
    token: "tok4",
    type: 2,
    channel_id: "chan-1",
    data: { name: "wat" },
  }, ctx);
  assert.deepEqual(ctx.callbacks, [{ type: 5 }]);
  assert.match(JSON.stringify(ctx.edits[0]), /Unknown bridge command/);
});

test("MESSAGE_COMPONENT approval buttons resolve through AgentService", async (t) => {
  const { db, cwd } = tempDb(t);
  const seen: unknown[] = [];
  const ctx = makeCtx(db, cwd, approvalAgent("resolved", seen));
  ctx.agentId = 12;
  await handleInteraction({
    id: "i5",
    token: "tok5",
    type: 3,
    channel_id: "chan-1",
    data: { custom_id: "approval:ap_1:allow-once" },
  }, ctx);
  assert.deepEqual(ctx.callbacks, [{ type: 5 }]);
  assert.deepEqual(seen, [{ id: "ap_1", decision: "allow-once", chatId: "chan-1", agentId: 12 }]);
  assert.match(JSON.stringify(ctx.edits[0]), /Approval allow-once/);
});

test("MESSAGE_COMPONENT mode_select updates the current agent thread mode", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("discord-1", "discord", "T");
  const ctx = makeCtx(db, cwd);
  ctx.agentId = agent.id;
  await handleInteraction({
    id: "i-mode",
    token: "tok-mode",
    type: 3,
    channel_id: "chan-1",
    data: { custom_id: "mode_select:plain" },
  }, ctx);
  assert.deepEqual(ctx.callbacks, [{ type: 5 }]);
  assert.equal(db.getAgent(agent.id)?.thread_mode, "plain");
  assert.match(JSON.stringify(ctx.edits[0]), /Mode set to plain/);
});

test("MESSAGE_COMPONENT tool_progress_select validates and updates the current named agent", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("discord-progress", "discord", "T");
  const ctx = makeCtx(db, cwd);
  ctx.agentId = agent.id;
  for (const mode of ["off", "new", "all", "verbose"]) {
    await handleInteraction({
      id: `i-progress-${mode}`,
      token: "tok-progress",
      type: 3,
      channel_id: "chan-1",
      data: { custom_id: "tool_progress_select", values: [mode] },
    }, ctx);
    assert.equal(db.getAgent(agent.id)?.tool_progress, mode);
  }
  await handleInteraction({
    id: "i-progress-invalid",
    token: "tok-progress",
    type: 3,
    channel_id: "chan-1",
    data: { custom_id: "tool_progress_select", values: ["sometimes"] },
  }, ctx);
  assert.equal(db.getAgent(agent.id)?.tool_progress, "verbose");
  assert.match(JSON.stringify(ctx.edits.at(-1)), /Unknown tool progress/);
});

test("MESSAGE_COMPONENT unauthorized approval returns an ack without resolving", async (t) => {
  const { db, cwd } = tempDb(t);
  const seen: unknown[] = [];
  const ctx = makeCtx(db, cwd, approvalAgent("unauthorized", seen));
  await handleInteraction({
    id: "i6",
    token: "tok6",
    type: 3,
    channel_id: "other-chan",
    data: { custom_id: "approval:ap_2:deny" },
  }, ctx);
  assert.equal(seen.length, 1);
  assert.match(JSON.stringify(ctx.edits[0]), /another chat/);
});

interface ApiCall {
  path: string;
  method: string;
  body: unknown;
}

function response(body: unknown = { id: "ok" }): Response {
  return {
    ok: true,
    status: 200,
    headers: { get: () => null },
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(""),
  } as unknown as Response;
}

function interaction(name: string, options: Array<{ name: string; value: string }> = []): Interaction {
  return {
    id: `i-${name}`,
    token: `tok-${name}`,
    type: 2,
    channel_id: "chan-1",
    data: {
      name,
      options: options.map((option) => ({ name: option.name, type: 3, value: option.value })),
    },
  };
}

test("registerGlobalCommands PUTs application command JSON", async () => {
  const calls: ApiCall[] = [];
  const api = new DiscordApi("T", async (url, init) => {
    calls.push({
      path: url.replace(/^https:\/\/discord\.com\/api\/v10/, ""),
      method: init?.method ?? "GET",
      body: init?.body ? JSON.parse(String(init.body)) : null,
    });
    return response([]);
  });
  await registerGlobalCommands(api, "app-1");
  assert.equal(calls[0].method, "PUT");
  assert.equal(calls[0].path, "/applications/app-1/commands");
  const body = calls[0].body as Array<{
    name: string;
    options?: Array<{ name: string; required?: boolean; choices?: Array<{ value: string }> }>;
  }>;
  assert.deepEqual(body.map(c => c.name), [
    "ask", "review", "status", "sessions", "jobs", "agent", "model", "new", "stop",
    "effort", "mode", "toolprogress", "cwd", "help",
  ]);
  assert.equal(matchCommand("missing"), null);
  assert.ok(body.some((command) => command.name === "ask" && command.options?.[0]?.name === "prompt"));
  assert.ok(body.some((command) => command.name === "mode" && command.options?.[0]?.name === "value"));
  assert.ok(body.some((command) => command.name === "effort" && command.options?.[0]?.choices?.some((choice: { value: string }) => choice.value === "reset")));
  const progress = body.find((command) => command.name === "toolprogress");
  assert.deepEqual(progress?.options?.[0]?.choices?.map((choice) => choice.value), ["off", "new", "all", "verbose"]);
});

test("/toolprogress queries with a picker and explicitly persists every mode", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("discord-progress", "discord", "T");
  const ctx = makeCtx(db, cwd);
  ctx.agentId = agent.id;
  await matchCommand("toolprogress")!.handler(interaction("toolprogress"), ctx);
  assert.match(JSON.stringify(ctx.edits.at(-1)), /tool_progress_select/);
  for (const value of ["off", "new", "all", "verbose"]) {
    await matchCommand("toolprogress")!.handler(interaction("toolprogress", [{ name: "value", value }]), ctx);
    assert.equal(db.getAgent(agent.id)?.tool_progress, value);
  }
});

test("/review wires runner events and failed durable delivery overrides the terminal outcome", async (t) => {
  const { db, cwd } = tempDb(t);
  let incoming: IncomingRequest | undefined;
  const finished: Array<{ ok: boolean; error?: string }> = [];
  const ctx = makeCtx(db, cwd, stubAgent(async (req) => {
    incoming = req;
    req.onEvent?.({ kind: "status", label: "reviewing" });
    return { ok: true, text: "review result" };
  }));
  ctx.createInteractionProgress = () => ({
    start: async () => {},
    onEvent: () => {},
    finish: async (result) => { finished.push(result); },
  });
  ctx.api.sendMessage = async () => ({ ok: false, status: 500, error: "delivery failed" });
  await matchCommand("review")!.handler(interaction("review", [{ name: "target", value: "change" }]), ctx);
  assert.match(incoming?.text ?? "", /Review this and report findings first/);
  assert.equal(typeof incoming?.onEvent, "function");
  assert.deepEqual(finished, [{ ok: false, error: "delivery failed" }]);
});

test("interaction turn finishes progress when the runner rejects", async (t) => {
  const { db, cwd } = tempDb(t);
  const finished: Array<{ ok: boolean; error?: string }> = [];
  const ctx = makeCtx(db, cwd, stubAgent(async () => { throw new Error("runner exploded"); }));
  ctx.createInteractionProgress = () => ({
    start: async () => {},
    onEvent: () => {},
    finish: async (result) => { finished.push(result); },
  });
  await matchCommand("ask")!.handler(interaction("ask", [{ name: "prompt", value: "go" }]), ctx);
  assert.deepEqual(finished, [{ ok: false, error: "runner exploded" }]);
});

test("/cwd updates an existing directory and clears the binding thread", async (t) => {
  const { db, cwd } = tempDb(t);
  const target = mkdtempSync(join(tmpdir(), "discord-cwd-target-"));
  t.after(() => rmSync(target, { recursive: true, force: true, maxRetries: 5 }));
  const binding = db.getOrCreateBinding("discord", "chan-1", cwd);
  db.setBindingThread(binding.id, "thread-old");
  const ctx = makeCtx(db, cwd);
  await matchCommand("cwd")!.handler(interaction("cwd", [{ name: "path", value: target }]), ctx);
  const updated = db.getOrCreateBinding("discord", "chan-1", cwd);
  assert.equal(updated.workdir, realpathSync(target));
  assert.equal(updated.thread_id, null);
  assert.match(JSON.stringify(ctx.edits[0]), /Workdir set/);
});

test("/effort stores valid effort on the interaction binding", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("discord-1", "discord", "T");
  const ctx = makeCtx(db, cwd);
  ctx.agentId = agent.id;
  await matchCommand("effort")!.handler(interaction("effort", [{ name: "value", value: "xhigh" }]), ctx);
  const binding = db.getOrCreateAgentBinding(agent.id, "discord", "chan-1", cwd);
  assert.equal(db.getAgent(agent.id)?.effort, "default");
  assert.equal(binding.effort, "xhigh");
  assert.match(JSON.stringify(ctx.edits[0]), /Effort set to xhigh/);
});

test("/effort reset routes through the gateway reserved subarg", async (t) => {
  const { db, cwd } = tempDb(t);
  const agent = db.createAgent("discord-1", "discord", "T");
  db.updateAgent(agent.id, { effort: "high" });
  const binding = db.getOrCreateAgentBinding(agent.id, "discord", "chan-1", cwd);
  db.setBindingEffort(binding.id, "xhigh");
  const ctx = makeCtx(db, cwd);
  ctx.agentId = agent.id;
  await matchCommand("effort")!.handler(interaction("effort", [{ name: "value", value: "reset" }]), ctx);

  assert.equal(db.getBinding(binding.id)?.effort, "default");
  assert.match(JSON.stringify(ctx.edits[0]), /Effort reset to high/);
});

test("/model list uses a capped Discord embed instead of the picker path", async (t) => {
  const { db, cwd } = tempDb(t);
  const ctx = makeCtx(db, cwd);
  await matchCommand("model")!.handler(interaction("model", [{ name: "value", value: "list" }]), ctx);
  const edit = ctx.edits[0] as { embeds?: Array<{ title?: string; fields?: unknown[] }> };

  assert.equal(edit.embeds?.[0]?.title, "Available Models");
  assert.ok((edit.embeds?.[0]?.fields?.length ?? 0) <= 25);
});

test("buildActionRow renders up to five style-typed buttons", () => {
  const row = buildActionRow([
    { label: "A", style: 1, customId: "a" },
    { label: "B", style: 2, customId: "b" },
    { label: "C", style: 3, customId: "c" },
    { label: "D", style: 4, customId: "d" },
    { label: "E", style: 2, customId: "e" },
    { label: "F", style: 2, customId: "f" },
  ]);
  assert.equal(row.type, 1);
  assert.equal(row.components.length, 5);
  assert.deepEqual(row.components.map((component) => component.custom_id), ["a", "b", "c", "d", "e"]);
});

test("buildModelSelect keeps the current model selectable even when catalog omits it", () => {
  const row = buildModelSelect([{ id: "default", label: "Default" }], "gpt-custom");
  const select = row.components[0];
  assert.equal(select.type, 3);
  assert.equal(select.custom_id, "model_select");
  assert.ok(select.options.some((option) => option.value === "gpt-custom" && option.default === true));
});

test("buildEffortSelect uses the effort custom id", () => {
  const row = buildEffortSelect(["default", "high"], "high");
  const select = row.components[0];
  assert.equal(select.custom_id, "effort_select");
  assert.ok(select.options.some((option) => option.value === "high" && option.default === true));
});

test("buildToolProgressSelect exposes four modes and marks the current one", () => {
  const row = buildToolProgressSelect(["off", "new", "all", "verbose"], "all");
  const select = row.components[0];
  assert.equal(select.type, 3);
  if (select.type === 3) {
    assert.equal(select.custom_id, "tool_progress_select");
    assert.equal(select.options.length, 4);
    assert.equal(select.options.find((option) => option.value === "all")?.default, true);
  }
});

test("mode buttons encode both thread modes", () => {
  const row = buildModeButtons("plain");
  assert.deepEqual(row.components.map((component) => component.custom_id), ["mode_select:thread", "mode_select:plain"]);
});

test("capDiscordEmbed collapses field overflow into a +N more field", () => {
  const embed = capDiscordEmbed({
    title: "Oversized",
    fields: Array.from({ length: 30 }, (_, i) => ({
      name: `Field ${i}`,
      value: "ok",
    })),
  });

  assert.equal(embed.fields?.length, 25);
  assert.equal(embed.fields?.[24]?.name, "+6 more");
});

test("capDiscordEmbed truncates field values and total embed text budget", () => {
  const embed = capDiscordEmbed({
    title: "Budget",
    description: "d".repeat(4096),
    fields: [
      { name: "A", value: "x".repeat(2000) },
      { name: "B", value: "y".repeat(2000) },
    ],
  });

  assert.equal(embed.fields?.[0]?.value.length, 1024);
  assert.ok(embed.fields[0].value.endsWith("..."));
  const total =
    (embed.title?.length ?? 0) +
    (embed.description?.length ?? 0) +
    (embed.fields ?? []).reduce((sum, field) => sum + field.name.length + field.value.length, 0);
  assert.ok(total <= 6000);
});

test("segmentOutput separates text and fenced code", () => {
  const segments = segmentOutput("hello\n\n```ts\nconst x = 1;\n```\nbye");
  assert.deepEqual(segments, [
    { type: "text", content: "hello" },
    { type: "code", content: "const x = 1;\n", language: "ts" },
    { type: "text", content: "bye" },
  ]);
});

test("shouldSendAsFile is true for long output and diff/patch segments", () => {
  assert.equal(shouldSendAsFile({ type: "text", content: "x\n".repeat(101) }), true);
  assert.equal(shouldSendAsFile({ type: "diff", content: "diff --git a/a b/a" }), true);
  assert.equal(shouldSendAsFile({ type: "code", language: "patch", content: "--- a\n+++ b" }), true);
  assert.equal(shouldSendAsFile({ type: "text", content: "short" }), false);
});

test("formatForTelegram moves diff output into upload files", () => {
  const formatted = formatForTelegram(segmentOutput("```diff\n--- a\n+++ b\n@@\n-a\n+b\n```"));
  assert.equal(formatted.files.length, 1);
  assert.equal(formatted.files[0].name, "codex-output-1.patch");
  assert.match(formatted.richHtml, /Attached/);
});

test("sendFormattedDiscordOutput returns a checked aggregate and continues after a failed chunk", async () => {
  let calls = 0;
  const api = {
    sendMessage: async () => {
      calls += 1;
      return calls === 1
        ? { ok: false, status: 500, error: "first failed" }
        : { ok: true, status: 200, data: { id: String(calls) } };
    },
  } as unknown as DiscordApi;
  const result = await sendFormattedDiscordOutput(api, "channel", `${"a".repeat(1990)}\n${"b".repeat(1990)}`);
  assert.deepEqual(result, { ok: false, error: "first failed" });
  assert.equal(calls, 2);

  calls = 0;
  const successApi = {
    sendMessage: async () => {
      calls += 1;
      return { ok: true, status: 200, data: { id: String(calls) } };
    },
  } as unknown as DiscordApi;
  assert.deepEqual(await sendFormattedDiscordOutput(successApi, "channel", "ok"), { ok: true });
});
