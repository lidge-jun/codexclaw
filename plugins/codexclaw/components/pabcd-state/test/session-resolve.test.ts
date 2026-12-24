/** Session identity and state creation for cxc verbs, without any hook. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { withSessionArg } from "../src/session-resolve.ts";
import { readState } from "../src/state.ts";
import { bytes, ID, nativeFixture, OTHER, seedState, stateFile } from "./native-fixture.ts";

test("the first phase command creates the state it needs", (t) => {
  const f = nativeFixture(t);
  const r = f.cxc(f.native, ["orchestrate", "P"]);
  assert.equal(r.code, 0, r.all);
  assert.equal(readState(f.native, ID).phase, "P");
});

test("two processes that create the state at once leave one complete IDLE file", async (t) => {
  const f = nativeFixture(t);
  const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
  const bind = () => new Promise<number | null>((done) => {
    spawn(process.execPath, ["--no-warnings", cli, "session", "bind"], { cwd: f.native, env: f.env, stdio: "ignore" }).on("close", done);
  });
  assert.deepEqual(await Promise.all([bind(), bind(), bind()]), [0, 0, 0]);
  assert.deepEqual(readdirSync(dirname(stateFile(f.native))), [ID + ".json"], "no temporary file is left");
  const state = JSON.parse(bytes(stateFile(f.native)));
  assert.deepEqual([state.phase, state.sessionId], ["IDLE", ID]);
});

test("a state directory that is a file is refused and kept", (t) => {
  const f = nativeFixture(t);
  writeFileSync(join(f.native, ".codexclaw"), "not a directory");
  assert.equal(f.cxc(f.native, ["orchestrate", "P"]).code, 1);
  assert.equal(bytes(join(f.native, ".codexclaw")), "not a directory");
});

test("another session's id is refused and both state files keep their bytes", (t) => {
  const f = nativeFixture(t);
  seedState(f.native);
  seedState(f.native, { phase: "B" }, OTHER);
  const before = [bytes(stateFile(f.native)), bytes(stateFile(f.native, OTHER))];
  for (const argv of [["orchestrate", "P", "--session", OTHER], ["orchestrate", "reset", "--session=" + OTHER],
    ["loop", "init", "--objective", "x", "--session", OTHER], ["loop", "finish", "--session", OTHER],
    ["metric", "record", "-s", OTHER, "--name", "m", "--value", "1"], ["orchestrate", "P", "--session", "cli"]]) {
    const r = f.cxc(f.native, argv);
    assert.equal(r.code, 1, argv.join(" "));
    assert.match(r.err, /is not this Codex session/);
  }
  assert.deepEqual([bytes(stateFile(f.native)), bytes(stateFile(f.native, OTHER))], before);
});

test("a subagent can act neither as itself nor as its parent", (t) => {
  const f = nativeFixture(t);
  seedState(f.native);
  const before = bytes(stateFile(f.native));
  f.addThread(OTHER, f.native, '{"subagent":{"thread_spawn":{}}}');
  for (const argv of [["orchestrate", "P"], ["orchestrate", "P", "--session", ID]]) {
    assert.equal(f.cxc(f.native, argv, { CODEX_THREAD_ID: OTHER }).code, 1, argv.join(" "));
  }
  assert.equal(bytes(stateFile(f.native)), before);
  assert.equal(existsSync(stateFile(f.native, OTHER)), false);
});

test("corrupt state is refused by writes and keeps its bytes", (t) => {
  const f = nativeFixture(t);
  mkdirSync(join(f.native, ".codexclaw", "sessions"), { recursive: true });
  const broken = '{"phase":"B","sessionId":"' + ID;
  writeFileSync(stateFile(f.native), broken);
  assert.equal(f.cxc(f.native, ["orchestrate", "P"]).code, 1);
  // The same rule in a plain terminal, where the id is typed.
  assert.equal(f.cxc(f.native, ["orchestrate", "P", "--session", ID], { CODEX_THREAD_ID: undefined }).code, 1);
  assert.equal(bytes(stateFile(f.native)), broken);
});

test("the wrong directory is refused with the --cwd that works", (t) => {
  const f = nativeFixture(t);
  const r = f.cxc(f.linked, ["orchestrate", "P"]);
  assert.equal(r.code, 1);
  assert.ok(r.err.includes('pass --cwd "' + f.native + '"'), r.err);
  assert.equal(existsSync(join(f.linked, ".codexclaw")), false);
  assert.equal(f.cxc(f.linked, ["orchestrate", "P", "--cwd", f.native]).code, 0);
  assert.equal(readState(f.native, ID).phase, "P");
});

test("a matching explicit id is still verified against the thread row", (t) => {
  const f = nativeFixture(t);
  seedState(f.native);
  const before = bytes(stateFile(f.native));
  for (const row of [{ archived: 1 }, { source: '{"subagent":{}}' }]) {
    f.thread(row);
    assert.equal(f.cxc(f.native, ["orchestrate", "P", "--session", ID]).code, 1, JSON.stringify(row));
  }
  assert.equal(bytes(stateFile(f.native)), before);
});

test("a write without --session never falls back to the newest file", (t) => {
  const f = nativeFixture(t);
  seedState(f.native, { phase: "B" }, OTHER);
  utimesSync(stateFile(f.native, OTHER), new Date(2000000000000), new Date(2000000000000));
  const before = bytes(stateFile(f.native, OTHER));
  assert.equal(f.cxc(f.native, ["orchestrate", "P"]).code, 0);
  assert.equal(bytes(stateFile(f.native, OTHER)), before);
  assert.equal(f.cxc(f.native, ["orchestrate", "I"], { CODEX_THREAD_ID: undefined }).code, 1);
  assert.equal(bytes(stateFile(f.native, OTHER)), before);
});

test("a plain terminal keeps its own rules", (t) => {
  const f = nativeFixture(t);
  const plain = { CODEX_THREAD_ID: undefined };
  assert.equal(f.cxc(f.native, ["orchestrate", "P", "--session", "cli"], plain).code, 0);
  assert.equal(readState(f.native, "cli").phase, "P");
  const unbound = f.cxc(f.native, ["loop", "init", "--objective", "terminal plan"], plain);
  assert.equal(unbound.code, 0, unbound.all);
  assert.match(unbound.out, /unbound/);
  for (const verb of ["finish", "status"]) {
    const r = f.cxc(f.native, ["loop", verb], plain);
    assert.equal(r.code, 1);
    assert.match(r.out, new RegExp("loop " + verb + ": --session <id> is required outside a Codex session"));
  }
});

test("reads fill in the id and create nothing", (t) => {
  const f = nativeFixture(t);
  assert.equal(f.cxc(f.native, ["metric", "show"]).code, 0);
  assert.equal(f.cxc(f.native, ["loop", "show"]).code, 1);
  assert.equal(existsSync(join(f.native, ".codexclaw")), false);
  assert.equal(f.cxc(f.native, ["loop", "init", "--objective", "read me"]).code, 0);
  assert.match(f.cxc(f.native, ["loop", "show"]).out, /read-me/);
  // An explicit id may still inspect another session.
  seedState(f.native, { slug: readState(f.native, ID).slug }, OTHER);
  assert.equal(f.cxc(f.native, ["loop", "show", "--session", OTHER]).code, 0);
});

test("help writes nothing and needs no session", (t) => {
  const f = nativeFixture(t);
  for (const kind of ["orchestrate", "loop", "scan", "receipt", "metric", "divergence"]) {
    assert.equal(f.cxc(f.home, [kind, "--help"], { CODEX_THREAD_ID: "not-a-uuid" }).code, 0, kind);
  }
  assert.equal(existsSync(join(f.home, ".codexclaw")), false);
});

test("help after a flag and an unknown flag create no session state", (t) => {
  const f = nativeFixture(t);
  for (const argv of [["metric", "record", "--name", "--help"], ["orchestrate", "P", "--help"], ["session", "bind", "--help"], ["loop", "init", "--help"]]) {
    const r = f.cxc(f.native, argv);
    assert.equal(r.code, 0, argv.join(" ") + r.all);
  }
  for (const argv of [["orchestrate", "P", "--bogus"], ["metric", "record", "--bogus"], ["loop", "init", "--bogus"], ["scan", "record", "--bogus"]]) {
    const r = f.cxc(f.native, argv);
    assert.equal(r.code, 1, argv.join(" "));
    assert.match(r.err, /--bogus/);
  }
  assert.equal(existsSync(join(f.native, ".codexclaw")), false);
});

test("withSessionArg reads only its own flags, before a bare --", (t) => {
  const f = nativeFixture(t);
  const bind = (kind: string, argv: string[], cwd = f.native) => {
    const r = withSessionArg(kind, argv, cwd, f.env);
    return r.ok ? r.argv : r.error;
  };
  assert.deepEqual(bind("receipt", ["test", "--", "npm", "test", "--session", "x"]),
    ["test", "--session", ID, "--", "npm", "test", "--session", "x"]);
  assert.deepEqual(bind("orchestrate", ["P", "--session=" + ID, "--cwd=" + f.native]), ["P", "--session", ID, "--cwd", f.native]);
  assert.deepEqual(bind("metric", ["show", "-s", ID]), ["show", "--session", ID]);
  assert.deepEqual(bind("divergence", ["mode", "on"]), ["mode", "on", "--session", ID]);
  // A flag's value is never mistaken for a flag.
  assert.deepEqual(bind("loop", ["ask", "--id", "d-1", "--question=--session or not?"]),
    ["ask", "--id", "d-1", "--question=--session or not?", "--session", ID]);
  assert.match(String(bind("loop", ["show", "--session", ID, "--session", ID])), /only once/);
  assert.match(String(bind("loop", ["finish", "--session"])), /requires a value/);
  assert.match(String(bind("loop", ["finish", "--session", "a/b"])), /not a canonical session id/);
  // freeze has no verb word.
  assert.deepEqual(bind("freeze", []), ["--session", ID]);
  assert.deepEqual(bind("freeze", ["--dry-run"]), ["--dry-run", "--session", ID]);
  // Not in the table: unknown verbs and unbound kinds.
  for (const [kind, argv] of [["loop", ["nope"]], ["plan", ["init", "x"]]] as const) {
    assert.deepEqual(bind(kind, [...argv]), argv);
  }
});
