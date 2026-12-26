import { test } from "node:test";
import assert from "node:assert/strict";
import { request, type IncomingHttpHeaders } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const guiRoot = fileURLToPath(new URL("..", import.meta.url));
const FOREIGN_ORIGINS = ["http://localhost:9999", "http://127.0.0.1:9999", "http://[::1]:9999"];

interface Reply { status: number; headers: IncomingHttpHeaders; body: string }

// agent: false closes each socket, so server.close() does not wait for idle connections.
function send(port: number, method: string, headers: Record<string, string>): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port, path: "/api/subagents", method, headers, agent: false }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk: string) => { body += chunk; });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body }));
    });
    req.on("error", reject);
    req.end();
  });
}

function corsHeaders(reply: Reply): string[] {
  return Object.keys(reply.headers).filter((name) => name.startsWith("access-control-"));
}

test("the real Vite config grants no cross-origin access to the API", async () => {
  const scratch = mkdtempSync(join(tmpdir(), "cxc-vite-cors-"));
  const previous = process.env.CODEXCLAW_ROOT;
  process.env.CODEXCLAW_ROOT = scratch;
  let server: Awaited<ReturnType<typeof createServer>> | undefined;
  try {
    // Only the address, cache and socket are overridden, so the cors value comes from vite.config.ts.
    server = await createServer({
      root: guiRoot,
      configFile: join(guiRoot, "vite.config.ts"),
      cacheDir: join(scratch, "vite-cache"),
      logLevel: "silent",
      optimizeDeps: { noDiscovery: true, include: [] },
      server: { host: "127.0.0.1", port: 0, ws: false, watch: null },
    });
    await server.listen();
    const address = server.httpServer?.address();
    assert.ok(address && typeof address === "object", "dev server has a TCP address");
    const { port } = address;

    // The API must answer here; otherwise the missing headers below would prove nothing.
    const own = await send(port, "GET", { origin: `http://127.0.0.1:${port}` });
    assert.equal(own.status, 200);
    assert.ok(JSON.parse(own.body).roles, "the API plugin served the request");

    for (const origin of FOREIGN_ORIGINS) {
      const preflight = await send(port, "OPTIONS", {
        origin,
        "access-control-request-method": "POST",
        "access-control-request-headers": "content-type,x-codexclaw-local",
      });
      assert.deepEqual(corsHeaders(preflight), [], `OPTIONS from ${origin}`);
      const read = await send(port, "GET", { origin });
      assert.equal(read.status, 200);
      assert.deepEqual(corsHeaders(read), [], `GET from ${origin}`);
    }
  } finally {
    await server?.close();
    if (previous === undefined) delete process.env.CODEXCLAW_ROOT;
    else process.env.CODEXCLAW_ROOT = previous;
    rmSync(scratch, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});
