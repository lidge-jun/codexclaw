/** with-server.test.mjs: dev-testing's with_server.py ends every server it started, whatever state it is in. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createConnection, createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const script = join(dirname(fileURLToPath(import.meta.url)), "..", "skills", "dev-testing", "scripts", "with_server.py");
const skip = process.platform === "win32" ? "POSIX process groups" : spawnSync("python3", ["--version"]).status === 0 ? false : "python3 not available";
const freePort = () => new Promise((done) => { const s = createServer().listen(0, "localhost", () => { const { port } = s.address(); s.close(() => done(port)); }); });
const listens = (port) => new Promise((done) => { const c = createConnection(port, "localhost"); c.on("connect", () => { c.destroy(); done(true); }).on("error", () => done(false)); });
const run = (...args) => spawnSync("python3", [script, ...args], { encoding: "utf8", timeout: 60_000 });

test("a server that already exited does not hide the reason or stop the cleanup", { skip }, async () => {
  const res = run("--server", "exit 1", "--port", String(await freePort()), "--timeout", "1", "--", "true");
  assert.notEqual(res.status, 0);
  assert.match(res.stderr, /Server failed to start on port/);
  assert.doesNotMatch(res.stderr, /PermissionError|ProcessLookupError/);
  assert.match(res.stdout, /Server 1 stopped/);
});

test("a server that ignores the first signal is gone afterwards, also behind cd and &&", { skip }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "cxc-with-server-"));
  try {
    const port = await freePort();
    writeFileSync(join(dir, "stubborn.py"), `import signal, socket, time
signal.signal(signal.SIGTERM, signal.SIG_IGN)
s = socket.create_server(("localhost", ${port}))
while True: time.sleep(1)
`);
    const res = run("--server", `cd ${dir} && python3 stubborn.py`, "--port", String(port), "--", "python3", "-c", "raise SystemExit(7)");
    assert.equal(res.status, 7, res.stderr);
    assert.match(res.stdout, /Server 1 stopped/);
    assert.equal(await listens(port), false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("a server that nobody reaps after its end counts as stopped", { skip: skip || (process.platform === "linux" ? false : "needs Linux") }, async () => {
  const port = await freePort();
  // Like a container whose first process never reaps: orphans land on this process and stay as zombies.
  const parent = `import ctypes, subprocess, sys
assert ctypes.CDLL(None).prctl(36, 1, 0, 0, 0) == 0
sys.exit(subprocess.run([sys.executable, *sys.argv[1:]]).returncode)`;
  const server = `python3 -c 'import signal, socket, time; signal.signal(signal.SIGTERM, signal.SIG_IGN); s = socket.create_server(("localhost", ${port})); time.sleep(60)' & sleep 60`;
  const res = spawnSync("python3", ["-c", parent, script, "--server", server, "--port", String(port), "--", "true"], { encoding: "utf8", timeout: 60_000 });
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /Server 1 stopped/);
  assert.equal(await listens(port), false);
});
