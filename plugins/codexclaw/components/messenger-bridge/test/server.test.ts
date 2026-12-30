import { spawn } from "node:child_process";
import { once } from "node:events";
/** server.test.ts — bridge HTTP server: health, static, traversal guard, GUI API parity. */
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import type { Server } from "node:http";
import { type ChannelKind, openBridgeDb, type BridgeDb } from "../src/db.ts";
import { createBridgeServer, type BridgeControllerLike } from "../src/server.ts";
import { parseServeArgs } from "../src/cli.ts";

interface Harness {
  cwd: string;
  db: BridgeDb;
  server: Server;
  base: string;
}

async function startHarness(t: TestContext, withGui = true, controller?: BridgeControllerLike | ((db: BridgeDb) => BridgeControllerLike), readmePath?: string): Promise<Harness> {
  const cwd = mkdtempSync(join(tmpdir(), "bridge-server-test-"));
  const guiDir = join(cwd, "gui-dist");
  if (withGui) {
    mkdirSync(join(guiDir, "assets"), { recursive: true });
    writeFileSync(join(guiDir, "index.html"), "<html><body>codexclaw shell</body></html>");
    writeFileSync(join(guiDir, "assets", "app.js"), "console.log('app')");
  }
  const db = openBridgeDb(cwd);
  const server = createBridgeServer({ db, cwd, guiDir, version: "0.1.0-test",
    controller: typeof controller === "function" ? controller(db) : controller, readmePath });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      server.removeListener("error", reject);
      resolve();
    });
  });
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  // Falling back to 0 turns a failed bind into "fetch failed: bad port" several
  // assertions later, which reads like a routing bug. Say what actually happened.
  if (port === 0) {
    throw new Error(`bridge server did not bind an ephemeral port (address: ${JSON.stringify(address)})`);
  }
  t.after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    db.close();
    rmSync(cwd, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  });
  return { cwd, db, server, base: `http://127.0.0.1:${port}` };
}

function post(base: string, path: string, body: unknown) {
  return fetch(`${base}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-codexclaw-local": "1" },
    body: JSON.stringify(body),
  });
}

test("GET /api/health returns ok + activeChannel", async (t) => {
  const h = await startHarness(t);
  const res = await fetch(`${h.base}/api/health`);
  assert.equal(res.status, 200);
  const body = (await res.json()) as { ok: boolean; version: string; activeChannel: string | null };
  assert.equal(body.ok, true);
  assert.equal(body.version, "0.1.0-test");
  assert.equal(body.activeChannel, null);

  h.db.setChannelToken("telegram", "t");
  h.db.setActiveChannel("telegram");
  const res2 = await fetch(`${h.base}/api/health`);
  const body2 = (await res2.json()) as { activeChannel: string | null };
  assert.equal(body2.activeChannel, "telegram");
});

test("unknown /api route 404s with JSON", async (t) => {
  const h = await startHarness(t);
  const res = await fetch(`${h.base}/api/nope`);
  assert.equal(res.status, 404);
  const body = (await res.json()) as { error: string };
  assert.match(body.error, /no route/);
});

test("POST /webhook/telegram/:secret dispatches before the /api route table", async (t) => {
  const seen: Array<{ secret: string; header: string | string[] | undefined }> = [];
  const controller: BridgeControllerLike = {
    async reload() {},
    stop() {},
    activeKind: () => null,
    adapterStatus: () => "stopped",
    openHandshake() {},
    handshakeState: () => ({ open: false, pairedChatId: null }),
    handleTelegramWebhook: async (secret, req, res) => {
      seen.push({ secret, header: req.headers["x-telegram-bot-api-secret-token"] });
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return true;
    },
  };
  const h = await startHarness(t, true, controller);
  const res = await fetch(`${h.base}/webhook/telegram/s3`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": "s3" },
    body: JSON.stringify({ update_id: 1 }),
  });
  assert.equal(res.status, 200);
  assert.equal(seen[0]?.secret, "s3");
  assert.equal(seen[0]?.header, "s3");
});

test("static serving + SPA fallback + traversal guard", async (t) => {
  const h = await startHarness(t);
  const index = await fetch(`${h.base}/`);
  assert.equal(index.status, 200);
  assert.match(await index.text(), /codexclaw shell/);

  const asset = await fetch(`${h.base}/assets/app.js`);
  assert.equal(asset.status, 200);
  assert.match(asset.headers.get("content-type") ?? "", /javascript/);

  // SPA fallback: unknown path returns the shell, not 404
  const spa = await fetch(`${h.base}/channels`);
  assert.match(await spa.text(), /codexclaw shell/);

  // traversal attempts never escape guiDir (fetch normalizes ../, so use encoded form)
  const traversal = await fetch(`${h.base}/..%2f..%2f..%2fetc%2fpasswd`);
  assert.equal(traversal.status, 200);
  assert.match(await traversal.text(), /codexclaw shell/);
});

test("static cache refreshes rebuilt files and ETags are content-derived", async (t) => {
  const h = await startHarness(t);
  const first = await fetch(`${h.base}/`);
  const firstTag = first.headers.get("etag");
  assert.match(await first.text(), /codexclaw shell/);
  const index = join(h.cwd, "gui-dist", "index.html");
  writeFileSync(index, "<html><body>updated shell!!</body></html>");
  const second = await fetch(`${h.base}/`, { headers: { "if-none-match": firstTag ?? "" } });
  assert.equal(second.status, 200);
  assert.match(await second.text(), /updated shell/);
  assert.notEqual(second.headers.get("etag"), firstTag);
});

test("/readme serves the component README ahead of the SPA fallback", async (t) => {
  const readmeDir = mkdtempSync(join(tmpdir(), "bridge-readme-test-"));
  const readmeFile = join(readmeDir, "README.md");
  writeFileSync(readmeFile, "# codexclaw messenger bridge\n\ndocs body\n");
  const h = await startHarness(t, true, undefined, readmeFile);
  t.after(() => rmSync(readmeDir, { recursive: true, force: true }));
  const res = await fetch(`${h.base}/readme`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("content-type") ?? "", /text\/markdown/);
  assert.match(await res.text(), /# codexclaw messenger bridge/);
});

test("/readme returns 404 when the file is missing", async (t) => {
  const h = await startHarness(t, true, undefined, join(tmpdir(), "nope", "README.md"));
  const res = await fetch(`${h.base}/readme`);
  assert.equal(res.status, 404);
});

test("GUI API parity: catalog + provider respond 200", async (t) => {
  const h = await startHarness(t);
  const catalog = await fetch(`${h.base}/api/catalog`);
  assert.equal(catalog.status, 200);
  const catalogBody = (await catalog.json()) as { entries?: unknown[]; state?: string };
  assert.ok(Array.isArray(catalogBody.entries));

  const provider = await fetch(`${h.base}/api/provider`);
  assert.equal(provider.status, 200);
  const providerBody = (await provider.json()) as { mode: string };
  assert.ok(["native", "provider", "error"].includes(providerBody.mode));
});

test("local guard rejects CSRF-shaped mutating requests", async (t) => {
  const h = await startHarness(t);
  // Missing x-codexclaw-local header (a cross-origin page can't set it).
  const noHeader = await fetch(`${h.base}/api/subagents`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ role: "explorer", mode: "default" }),
  });
  assert.equal(noHeader.status, 403);

  // Simple-request content-type (form) is rejected even with a body.
  const simpleCt = await fetch(`${h.base}/api/subagents`, {
    method: "POST",
    headers: { "content-type": "text/plain", "x-codexclaw-local": "1" },
    body: JSON.stringify({ role: "explorer" }),
  });
  assert.equal(simpleCt.status, 403);

  // GET is not gated by the header (read-only).
  assert.equal((await fetch(`${h.base}/api/health`)).status, 200);
});

test("new agent pairing routes require local guard headers", async (t) => {
  const h = await startHarness(t);
  const pairing = await fetch(`${h.base}/api/agents/pairing-link`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: 1 }),
  });
  const send = await fetch(`${h.base}/api/agents/test-send`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id: 1, chatId: "42" }),
  });

  assert.equal(pairing.status, 403);
  assert.equal(send.status, 403);
});

test("observability routes delegate to the live controller", async (t) => {
  const controller: BridgeControllerLike = {
    async reload() {},
    stop() {},
    activeKind: () => null,
    adapterStatus: () => "stopped",
    openHandshake() {},
    handshakeState: () => ({ open: false, pairedChatId: null }),
    agentStatuses: () => [{ agentId: 1, name: "telegram-1", kind: "telegram", status: "running" }],
    metricsSnapshot: () => ({
      messagesReceived: 2,
      turnsCompleted: 1,
      errors: 0,
      rateLimits: { telegram: 0, discord: 0 },
      avgResponseTimeMs: 42,
      perAgent: { "1": { messages: 2, turns: 1, errors: 0 } },
    }),
    recentEvents: () => [{ type: "lifecycle", payload: { action: "reload" }, ts: "t1" }],
  };
  const h = await startHarness(t, true, controller);
  const statuses = (await (await fetch(`${h.base}/api/agents/statuses`)).json()) as {
    statuses: Array<{ status: string }>;
  };
  assert.equal(statuses.statuses[0]?.status, "running");

  const metrics = (await (await fetch(`${h.base}/api/metrics`)).json()) as { messagesReceived: number };
  assert.equal(metrics.messagesReceived, 2);

  const events = (await (await fetch(`${h.base}/api/events?n=5`)).json()) as { events: Array<{ type: string }> };
  assert.equal(events.events[0]?.type, "lifecycle");
});

test("agent statuses route returns JSON error without a live controller", async (t) => {
  const h = await startHarness(t);
  const res = await fetch(`${h.base}/api/agents/statuses`);
  assert.equal(res.status, 501);
  assert.match(((await res.json()) as { error: string }).error, /not available/);
});

test("binding reset and cwd routes validate and mutate bindings", async (t) => {
  const h = await startHarness(t);
  const binding = h.db.getOrCreateBinding("telegram", "42", h.cwd);
  h.db.setBindingThread(binding.id, "thread-abc");

  const reset = await post(h.base, "/api/bindings/reset", { id: binding.id });
  assert.equal(reset.status, 200);
  assert.equal(h.db.getBinding(binding.id)?.thread_id, null);

  h.db.setBindingThread(binding.id, "thread-def");
  const nextDir = join(h.cwd, "next");
  mkdirSync(nextDir);
  const cwdRes = await post(h.base, "/api/bindings/cwd", { id: binding.id, cwd: nextDir });
  assert.equal(cwdRes.status, 200);
  assert.equal(h.db.getBinding(binding.id)?.workdir, realpathSync(nextDir));
  assert.equal(h.db.getBinding(binding.id)?.thread_id, null);

  const badCwd = await post(h.base, "/api/bindings/cwd", { id: binding.id, cwd: join(h.cwd, "missing") });
  assert.equal(badCwd.status, 400);
  const badId = await post(h.base, "/api/bindings/reset", { id: "42" });
  assert.equal(badId.status, 400);
});

test("parseServeArgs: defaults, overrides, validation", () => {
  assert.deepEqual(parseServeArgs([], "/base"), { port: 7717, cwd: "/base" });
  assert.deepEqual(parseServeArgs(["--port", "8080", "--cwd", "sub"], "/base"), {
    port: 8080,
    cwd: resolve("/base", "sub"),
  });
  assert.throws(() => parseServeArgs(["--port", "abc"], "/base"), /invalid --port/);
});

class StubController implements BridgeControllerLike {
  reloads = 0;
  active: ChannelKind | null = null;
  private db: BridgeDb;
  private baseline = 0;
  constructor(db: BridgeDb) {
    this.db = db;
  }
  async reload() {
    this.reloads += 1;
    this.active = this.db.getActiveChannel()?.kind ?? null;
  }
  stop() {}
  activeKind() {
    return this.active;
  }
  adapterStatus() {
    return this.active ? "running" : "stopped";
  }
  openHandshake(kind: ChannelKind, seconds: number) {
    this.baseline = this.db.listAllowlist(kind).length;
    this.db.openHandshake(kind, seconds);
  }
  handshakeState(kind: ChannelKind) {
    const list = this.db.listAllowlist(kind);
    const paired = list.length > this.baseline ? (list[list.length - 1]?.chat_id ?? null) : null;
    return { open: this.db.isHandshakeOpen(kind) && !paired, pairedChatId: paired };
  }
}

async function startConnect(t: TestContext) {
  let controller!: StubController;
  const h = await startHarness(t, false, db => (controller = new StubController(db)));
  return { ...h, controller };
}

test("validate rejects unknown kind and missing token", async (t) => {
  const h = await startConnect(t);
  assert.equal((await post(h.base, "/api/connect/validate", { kind: "sms", token: "x" })).status, 400);
  assert.equal((await post(h.base, "/api/connect/validate", { kind: "telegram" })).status, 400);
});

test("validate saves the token when the transport confirms it", async (t) => {
  const h = await startConnect(t);
  // Inject a telegram getMe success by monkeypatching global fetch for api.telegram.org.
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    if (String(url).includes("api.telegram.org")) {
      return { json: async () => ({ ok: true, result: { id: 1, username: "cxcbot" } }) } as Response;
    }
    return realFetch(url as string, init);
  }) as typeof fetch;
  try {
    const res = await post(h.base, "/api/connect/validate", { kind: "telegram", token: "good" });
    assert.equal(res.status, 200);
    const body = (await res.json()) as { ok: boolean; username: string };
    assert.equal(body.ok, true);
    assert.equal(body.username, "cxcbot");
    assert.equal(h.db.getChannel("telegram")?.token, "good");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("activate requires a saved token then reloads the controller", async (t) => {
  const h = await startConnect(t);
  assert.equal((await post(h.base, "/api/connect/activate", { kind: "discord" })).status, 400);
  h.db.setChannelToken("discord", "tok");
  const res = await post(h.base, "/api/connect/activate", { kind: "discord" });
  assert.equal(res.status, 200);
  assert.equal(h.controller.reloads, 1);
  assert.equal(h.db.getActiveChannel()?.kind, "discord");
  assert.equal(h.controller.activeKind(), "discord");
});

test("deactivate clears active channel and reloads", async (t) => {
  const h = await startConnect(t);
  h.db.setChannelToken("telegram", "t");
  h.db.setActiveChannel("telegram");
  const res = await post(h.base, "/api/connect/deactivate", {});
  assert.equal(res.status, 200);
  assert.equal(h.db.getActiveChannel(), null);
  assert.equal(h.controller.reloads, 1);
});

test("handshake open → status pairs when allowlist grows", async (t) => {
  const h = await startConnect(t);
  h.db.setChannelToken("telegram", "t");
  await post(h.base, "/api/connect/handshake/open", { kind: "telegram", seconds: 60 });
  let status = await (await fetch(`${h.base}/api/connect/handshake/status?kind=telegram`)).json();
  assert.equal((status as { open: boolean }).open, true);
  assert.equal((status as { pairedChatId: string | null }).pairedChatId, null);

  // Simulate the adapter pairing a chat via /start.
  h.db.addAllowlist("telegram", "12345", "");
  status = await (await fetch(`${h.base}/api/connect/handshake/status?kind=telegram`)).json();
  assert.equal((status as { pairedChatId: string | null }).pairedChatId, "12345");
});

test("channels + bindings read models", async (t) => {
  const h = await startConnect(t);
  h.db.setChannelToken("telegram", "t");
  // Activate via the ROUTE: slice-50 semantics derive "active" from enabled
  // agents, and the activate shim is what creates+enables the kind's agent.
  await post(h.base, "/api/connect/activate", { kind: "telegram" });
  h.db.getOrCreateBinding("telegram", "77", h.cwd);

  const channels = (await (await fetch(`${h.base}/api/channels`)).json()) as {
    channels: Array<{ kind: string; hasToken: boolean; active: boolean }>;
    activeKind: string;
  };
  const tg = channels.channels.find((c) => c.kind === "telegram");
  assert.equal(tg?.hasToken, true);
  assert.equal(tg?.active, true);
  assert.equal(channels.activeKind, "telegram");

  const bindings = (await (await fetch(`${h.base}/api/bindings`)).json()) as {
    bindings: Array<{ chat_id: string }>;
  };
  assert.equal(bindings.bindings[0]?.chat_id, "77");
});

async function startServer(cwd: string) {
  const serverModule = new URL("../src/server.ts", import.meta.url).href;
  const dbModule = new URL("../src/db.ts", import.meta.url).href;
  const script = `
    import { createBridgeServer } from ${JSON.stringify(serverModule)};
    import { openBridgeDb } from ${JSON.stringify(dbModule)};
    const cwd = process.argv[1];
    const db = openBridgeDb(cwd);
    const server = createBridgeServer({ cwd, db, version: 'effort-test' });
    server.listen(0, '127.0.0.1', () => console.log(server.address().port));
    process.on('SIGTERM', () => server.close(() => { db.close(); process.exit(0); }));
  `;
  const child = spawn(process.execPath, ["--input-type=module", "-e", script, cwd], { stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, CODEX_HOME: join(cwd, "test-codex-home"), CODEXCLAW_HOME: join(cwd, "test-cxc-home") } });
  let stderr = "";
  child.stderr.on("data", chunk => { stderr += chunk; });
  const exit = once(child, "exit");
  const stop = async () => { child.kill(); await exit; };
  try {
    const ready = once(child.stdout, "data", { signal: AbortSignal.timeout(10_000) });
    const [data] = await Promise.race([ready, exit.then(() => { throw new Error(`server exited before listening: ${stderr}`); })]);
    const port = Number(String(data).trim());
    assert.ok(port > 0, `invalid server port: ${String(data)} ${stderr}`);
    return { base: `http://127.0.0.1:${port}`, stop };
  } catch (err) { await stop(); throw err; }
}

function postSubagent(base: string, body: unknown) {
  return fetch(`${base}/api/subagents`, {
    method: "POST", headers: { "content-type": "application/json", "x-codexclaw-local": "1" }, body: JSON.stringify(body),
  });
}

test("serve persists effort across GET and process restart, preserves models, accepts null and rejects invalid values", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-effort-"));
  let server = await startServer(cwd);
  try {
    const models = { explorer: "fixture-luna", reviewer: "fixture-sol", executor: "fixture-terra", architect: "fixture-design" };
    const defaults = await (await fetch(server.base + "/api/subagents")).json();
    assert.equal(defaults.roles.explorer.mode, "default");
    assert.equal((await postSubagent(server.base, { role: "nope" })).status, 400);
    for (const [role, model] of Object.entries(models)) {
      assert.equal((await postSubagent(server.base, { role, mode: "model", model, promptOverride: `${role} prompt` })).status, 200);
    }
    const initial = await (await fetch(`${server.base}/api/subagents`)).json();
    const snapshot = (effort: string | null) => ({
      ...initial, roles: { ...initial.roles, explorer: { ...initial.roles.explorer, effort } },
    });
    // These are isolated fixture values, never user preferences.
    for (const effort of ["low", "medium", "high", "xhigh"]) {
      const res = await postSubagent(server.base, { role: "explorer", effort });
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), snapshot(effort));
      assert.deepEqual(await (await fetch(`${server.base}/api/subagents`)).json(), snapshot(effort));
    }
    const storePath = join(cwd, ".codexclaw/subagents.json");
    assert.deepEqual(JSON.parse(readFileSync(storePath, "utf8")), { roles: snapshot("xhigh").roles });
    await server.stop();
    server = await startServer(cwd);
    assert.deepEqual(await (await fetch(`${server.base}/api/subagents`)).json(), snapshot("xhigh"));
    // An omitted effort must preserve the saved value.
    assert.deepEqual(await (await postSubagent(server.base, { role: "explorer", model: models.explorer })).json(), snapshot("xhigh"));
    for (const effort of ["invalid", "", "HIGH", 3, false, {}, []]) {
      const before = readFileSync(storePath, "utf8");
      const res = await postSubagent(server.base, { role: "explorer", effort, promptOverride: "must not be saved" });
      assert.equal(res.status, 400, JSON.stringify(effort));
      assert.match((await res.json()).error, /invalid effort/);
      assert.equal(readFileSync(storePath, "utf8"), before);
    }
    const reset = await postSubagent(server.base, { role: "explorer", effort: null });
    assert.equal(reset.status, 200);
    assert.deepEqual(await reset.json(), snapshot(null));
    await server.stop();
    server = await startServer(cwd);
    assert.deepEqual(await (await fetch(`${server.base}/api/subagents`)).json(), snapshot(null));
  } finally { await server.stop(); rmSync(cwd, { recursive: true, force: true }); }
});

test('serve global defaults and project overrides survive restart; reset restores the next scope', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'cxc-global-api-'));
  let server = await startServer(cwd);
  const get = async (scope = 'project') => (await fetch(`${server.base}/api/subagents?scope=${scope}`)).json();
  try {
    assert.equal((await get()).sources.explorer, 'session');
    for (const effort of ['low', 'medium', 'high', 'xhigh', null]) {
      const res = await postSubagent(server.base, { scope: 'global', role: 'explorer', mode: 'model', model: 'global-luna', effort });
      assert.equal(res.status, 200);
      assert.equal((await res.json()).roles.explorer.effort, effort);
      await server.stop(); server = await startServer(cwd);
      assert.equal((await get()).roles.explorer.effort, effort);
      assert.equal((await get()).sources.explorer, 'global');
    }
    await postSubagent(server.base, { role: 'explorer', model: 'project-luna', effort: null });
    await postSubagent(server.base, { scope: 'global', role: 'explorer', effort: 'high' });
    await server.stop(); server = await startServer(cwd);
    const local = await get();
    assert.equal(local.roles.explorer.model, 'project-luna');
    assert.equal(local.roles.explorer.effort, null);
    assert.equal(local.sources.explorer, 'project');
    assert.equal((await get('global')).roles.explorer.effort, 'high');
    const globalPath = join(cwd, 'test-cxc-home/subagents.json');
    const before = readFileSync(globalPath, 'utf8');
    for (const body of [
      { scope: 'global', effort: 'invalid' }, { scope: 'global', effort: {} },
      { scope: '../escape', effort: 'low' }, { scope: null, effort: 'low' },
      { scope: 'global', inherit: 'yes' }, { scope: 'global', inherit: true, effort: 'low' },
    ]) {
      assert.equal((await postSubagent(server.base, { role: 'explorer', ...body })).status, 400);
      assert.equal(readFileSync(globalPath, 'utf8'), before);
    }
    assert.equal((await fetch(`${server.base}/api/subagents?scope=bad`)).status, 400);
    assert.equal((await postSubagent(server.base, { role: 'explorer', inherit: true })).status, 200);
    assert.equal((await get()).roles.explorer.effort, 'high');
    assert.equal((await postSubagent(server.base, { scope: 'global', role: 'explorer', inherit: true })).status, 200);
    await server.stop(); server = await startServer(cwd);
    assert.equal((await get()).sources.explorer, 'session');
    assert.equal((await get()).roles.explorer.effort, null);
  } finally { await server.stop(); rmSync(cwd, { recursive: true, force: true }); }
});
