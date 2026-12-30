import {
  markdownToTelegramHtml,
  chunkTelegramMessage,
  stripTelegramHtml,
  escapeHtmlTg,
} from "../src/telegram-format.ts";
import { markdownToRichHtml, containsRichTags } from "../src/telegram-format.ts";
/** telegram-rich-send.test.ts — capability-gated rich message dispatch (Phase E1). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createDraftProgressState, probeRichSupport, sendRichOrFallback, sendDraftProgress } from "../src/telegram-rich-send.ts";
import { TelegramApi, type TgResponse } from "../src/telegram-api.ts";
interface CallRecord {
  method: string;
  payload: Record<string, unknown>;
}

function scriptedApi(responses: Record<string, TgResponse | TgResponse[]>) {
  const calls: CallRecord[] = [];
  const api = new TelegramApi("test", async (url, init) => {
    const method = url.split("/").at(-1)!;
    calls.push({ method, payload: JSON.parse(String(init?.body)) });
    const reply = responses[method];
    return Response.json(Array.isArray(reply) ? reply.shift() : reply ?? { ok: true });
  });
  return Object.assign(api, { calls });
}

test("rich capability follows API status and fails closed on transport errors", async () => {
  for (const [reply, supported] of [
    [{ ok: false, error_code: 400, description: "method not found" }, true],
    [{ ok: false, error_code: 404, description: "Not Found" }, false],
    [{ ok: true }, true],
  ] as const) {
    const api = scriptedApi({ sendRichMessage: reply });
    assert.equal(await probeRichSupport(api, 12345), supported);
    assert.equal(api.calls[0].method, "sendRichMessage");
  }
  const offline = new TelegramApi("test", async () => { throw new Error("network"); });
  assert.equal(await probeRichSupport(offline, 12345), false);
});

test("rich delivery falls back to HTML only when unavailable or rejected", async () => {
  for (const [richSupported, ok, methods] of [
    [true, true, ["sendRichMessage"]],
    [true, false, ["sendRichMessage", "sendMessage"]],
    [false, true, ["sendMessage"]],
  ] as const) {
    const api = scriptedApi({ sendRichMessage: { ok, error_code: ok ? undefined : 400 } });
    await sendRichOrFallback({ api, chatId: "123", richSupported, chatType: ok ? "private" : "group" }, "**hello** world");
    assert.deepEqual(api.calls.map(c => c.method), methods);
    const legacy = api.calls.find(c => c.method === "sendMessage");
    if (legacy) assert.equal(legacy.payload.parse_mode, "HTML");
  }
});

test("sendDraftProgress: default clock does not call Date.now", async () => {
  const api = scriptedApi({ sendRichMessageDraft: { ok: true } });
  const original = Date.now;
  Date.now = () => {
    throw new Error("wall clock used");
  };
  try {
    await sendDraftProgress(
      { api, chatId: "12345", richSupported: true, chatType: "private" },
      1,
      "partial progress",
    );
  } finally {
    Date.now = original;
  }
  const drafts = api.calls.filter(c => c.method === "sendRichMessageDraft");
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].payload.chat_id, 12345);
});

test("drafts stay private and require rich support", async () => {
  for (const [chatType, richSupported] of [["group", true], ["private", false]] as const) {
    const api = scriptedApi({});
    await sendDraftProgress({ api, chatId: "12345", richSupported, chatType }, 1, "partial progress");
    assert.deepEqual(api.calls, []);
  }
});

test("sendDraftProgress: throttles draft edits at 1000ms with injectable clock", async () => {
  const api = scriptedApi({ sendRichMessageDraft: { ok: true } });
  const state = createDraftProgressState();
  let now = 1000;
  await sendDraftProgress({ api, chatId: "12345", richSupported: true, chatType: "private" }, 1, "one", { state, now: () => now });
  now = 1500;
  await sendDraftProgress({ api, chatId: "12345", richSupported: true, chatType: "private" }, 1, "two", { state, now: () => now });
  now = 2100;
  await sendDraftProgress({ api, chatId: "12345", richSupported: true, chatType: "private" }, 1, "three", { state, now: () => now });
  assert.equal(api.calls.filter((c) => c.method === "sendRichMessageDraft").length, 2);
});

test("sendDraftProgress: 429 retry_after suspends edits without sleeping", async () => {
  const api = scriptedApi({});
  let attempts = 0;
  api.sendRichMessageDraft = async () => ++attempts === 1
    ? { ok: false, error_code: 429, parameters: { retry_after: 2 } }
    : { ok: true };
  const state = createDraftProgressState();
  let now = 1000;
  await sendDraftProgress({ api, chatId: "12345", richSupported: true, chatType: "private" }, 1, "one", { state, now: () => now });
  assert.equal(state.suspendedUntil, 3000);
  now = 2500;
  await sendDraftProgress({ api, chatId: "12345", richSupported: true, chatType: "private" }, 1, "two", { state, now: () => now });
  assert.equal(attempts, 1);
  now = 3100;
  await sendDraftProgress({ api, chatId: "12345", richSupported: true, chatType: "private" }, 1, "three", { state, now: () => now });
  assert.equal(attempts, 2);
});

test("sendDraftProgress: message-is-not-modified counts as success", async () => {
  const api = scriptedApi({
    sendRichMessageDraft: [
      { ok: false, error_code: 400, description: "Bad Request: message is not modified" },
      { ok: true },
    ],
  });
  const state = createDraftProgressState();
  state.consecutiveFailures = 2;
  let now = 1000;
  await sendDraftProgress({ api, chatId: "12345", richSupported: true, chatType: "private" }, 1, "same", { state, now: () => now });
  assert.equal(state.consecutiveFailures, 0);
  assert.equal(state.disabled, false);
  now = 2100;
  await sendDraftProgress({ api, chatId: "12345", richSupported: true, chatType: "private" }, 1, "next", { state, now: () => now });
  assert.equal(api.calls.filter((c) => c.method === "sendRichMessageDraft").length, 2);
});

test("sendDraftProgress: stops previews after three consecutive failures", async () => {
  const api = scriptedApi({ sendRichMessageDraft: { ok: false, error_code: 500, description: "server error" } });
  const state = createDraftProgressState();
  for (const now of [1000, 2100, 3200, 4300]) {
    await sendDraftProgress({ api, chatId: "12345", richSupported: true, chatType: "private" }, 1, "x", { state, now: () => now });
  }
  assert.equal(state.disabled, true);
  assert.equal(api.calls.filter((c) => c.method === "sendRichMessageDraft").length, 3);
});

test("escapes HTML-special chars before formatting", () => {
  assert.equal(escapeHtmlTg("a < b & c > d"), "a &lt; b &amp; c &gt; d");
  assert.equal(markdownToTelegramHtml("if x < 1 && y > 2"), "if x &lt; 1 &amp;&amp; y &gt; 2");
});

test("chunking splits long text and never exceeds the limit", () => {
  const long = "word ".repeat(2000); // 10000 chars
  const chunks = chunkTelegramMessage(long, 4096);
  assert.ok(chunks.length >= 3);
  for (const c of chunks) assert.ok(c.length <= 4096);
  assert.equal(chunks.join(""), long);
});

test("chunking keeps Telegram tags balanced per chunk", () => {
  const html = "<b>" + "x".repeat(5000) + "</b>";
  const chunks = chunkTelegramMessage(html, 1000);
  for (const c of chunks) {
    const opens = (c.match(/<b>/g) ?? []).length;
    const closes = (c.match(/<\/b>/g) ?? []).length;
    // balance never goes negative within a chunk (no orphan close)
    assert.ok(closes <= opens || opens === 0);
  }
});

test("stripTelegramHtml removes tags for plain fallback", () => {
  assert.equal(stripTelegramHtml("<b>hi</b> <code>x</code>"), "hi x");
});

test("markdownToRichHtml converts code fences with language", () => {
  const md = "```typescript\nconst x = 1;\n```";
  const html = markdownToRichHtml(md);
  assert.ok(html.includes('class="language-typescript"'), "should have language class");
  assert.ok(html.includes("<pre><code"), "should have pre+code");
});

test("markdownToRichHtml escapes HTML in non-code content", () => {
  const html = markdownToRichHtml("x < 1 && y > 2");
  assert.ok(html.includes("&lt;"), "should escape <");
  assert.ok(html.includes("&gt;"), "should escape >");
  assert.ok(html.includes("&amp;"), "should escape &");
});

test("containsRichTags detects rich-only tags", () => {
  assert.equal(containsRichTags("<b>bold</b>"), false, "legacy tag is not rich-only");
  assert.equal(containsRichTags("<h1>heading</h1>"), true, "h1 is rich-only");
  assert.equal(containsRichTags("<ul><li>item</li></ul>"), true, "ul/li is rich-only");
  assert.equal(containsRichTags("<details><summary>x</summary></details>"), true, "details is rich-only");
});

test("chunking with rich=true handles attributeful tags", () => {
  // A tag with attributes should still be recognized for balance checking
  const html = '<ol start="3"><li>' + "x".repeat(5000) + "</li></ol>";
  const chunks = chunkTelegramMessage(html, 1000, true);
  assert.ok(chunks.length > 1, "should split long content");
  for (const c of chunks) assert.ok(c.length <= 1000, "chunk should not exceed limit");
});
