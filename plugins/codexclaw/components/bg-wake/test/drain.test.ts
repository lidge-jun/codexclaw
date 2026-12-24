/**
 * drain.test.ts: who may collect finished background jobs, and which ones.
 *
 * drain changes job records, so every refusal must leave them byte-identical.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { quotePath } from "../../pabcd-state/src/cwd-flag.ts";
import { bytes, ID, nativeFixture, OTHER, seedState, stateFile } from "../../pabcd-state/test/native-fixture.ts";
import { setTimeout as delay } from "node:timers/promises";
import { DRAIN_BATCH_LIMIT, listRecords, readRecord, reconcile, writeRecord } from "../src/registry.ts";
import { bgDir, ensureDir, exitPath } from "../src/store.ts";

const CLI = fileURLToPath(new URL("../src/cli.ts", import.meta.url));

function done(cwd: string, id: string, sessionId: string | null, minute = 1): void {
  ensureDir(cwd);
  writeRecord({
    id, sessionId, adoptedBy: null, cwd, command: ["npm", "run", "build"], note: null, pid: null, startToken: null,
    status: "complete", exitCode: 0, startedAt: "2026-09-09T00:00:00.000Z",
    endedAt: "2026-09-09T00:0" + minute + ":00.000Z", deliveredAt: null,
  });
}

function bg(cwd: string, args: string[], env: NodeJS.ProcessEnv) {
  const child = spawnSync(process.execPath, ["--no-warnings", CLI, ...args], { cwd, env, encoding: "utf8", timeout: 30_000 });
  return { code: child.status, out: child.stdout };
}

const drain = (cwd: string, args: string[], env: NodeJS.ProcessEnv) => bg(cwd, ["drain", ...args], env);

const records = (cwd: string) => readdirSync(bgDir(cwd)).sort().map((name) => [name, readFileSync(join(bgDir(cwd), name), "utf8")]);

test("two live sessions share a folder: B drains, and A still receives its job", async (t) => {
  const f = nativeFixture(t);
  f.addThread(OTHER, f.native, "cli");
  const envB = { ...f.env, CODEX_THREAD_ID: OTHER };
  const started = bg(f.native, ["run", "--", process.execPath, "-e", "console.log('from A')"], f.env);
  assert.equal(started.code, 0, started.out);
  const id = started.out.trim();
  for (let i = 0; i < 100 && listRecords(f.native)[0]?.status === "running"; i += 1) await delay(100);
  assert.equal(readRecord(f.native, id)?.status, "complete");
  const before = records(f.native);

  const b = drain(f.native, [], envB);
  assert.equal(b.code, 0, b.out);
  assert.ok(!b.out.includes(id), b.out);
  assert.match(b.out, /Not from this session: 1 finished\. To take them: cxc bg drain --adopt$/m);
  assert.deepEqual(records(f.native), before, "B changed nothing");

  const a = drain(f.native, [], f.env);
  assert.ok(a.out.includes("- " + id + " (complete"), a.out);
  assert.doesNotMatch(a.out, /adopted|Not from this session/);
  assert.doesNotMatch(drain(f.native, [], envB).out, /Not from this session/, "a delivered job is no longer offered");
});

// The shell writes its exit file and then ends. Both can happen after the first read of that file.
for (const [code, status] of [[0, "complete"], [3, "failed"]] as const) {
  test("a job that exits " + code + " between the exit-file read and the liveness check keeps its result", (t) => {
    const f = nativeFixture(t);
    done(f.native, "race", ID);
    const rec = { ...readRecord(f.native, "race")!, status: "running" as const, exitCode: null, endedAt: null, pid: 4242 };
    writeRecord(rec);
    t.mock.method(process, "kill", () => {
      writeFileSync(exitPath(f.native, "race"), String(code));
      throw Object.assign(new Error("no such process"), { code: "ESRCH" });
    });
    const seen = reconcile(rec);
    assert.deepEqual([seen.status, seen.exitCode], [status, code]);
    assert.equal(readRecord(f.native, "race")?.exitCode, code);
  });
}

test("--adopt takes jobs of another session once and labels them", (t) => {
  const f = nativeFixture(t);
  done(f.native, "own", ID);
  done(f.native, "orphan", OTHER, 2);
  done(f.native, "terminal", null, 3);
  const plain = JSON.parse(drain(f.native, ["--json"], f.env).out);
  assert.deepEqual([plain.delivered, plain.others, plain.adoptCommand], [true, 2, "cxc bg drain --adopt --json"]);
  assert.doesNotMatch(plain.text, /orphan|- terminal/);
  assert.equal(readRecord(f.native, "orphan")?.adoptedBy, null);
  const first = drain(f.native, ["--adopt"], f.env);
  assert.equal(first.code, 0, first.out);
  assert.doesNotMatch(first.out, /- own /);
  assert.match(first.out, /- orphan \(complete.*npm run build  \(adopted\)$/m);
  assert.match(first.out, /- terminal \(complete.*\(adopted\)$/m);
  assert.equal(readRecord(f.native, "orphan")?.adoptedBy, ID);
  assert.notEqual(readRecord(f.native, "orphan")?.deliveredAt, null);
  assert.ok(existsSync(stateFile(f.native)), "the missing IDLE state is created");
  const second = drain(f.native, ["--session", ID, "--adopt", "--json"], f.env);
  assert.deepEqual([second.code, JSON.parse(second.out)], [0, { delivered: false, text: "", others: 0, adoptCommand: null }]);
});

test("a plain terminal collects with an explicit session and is refused without one", (t) => {
  const f = nativeFixture(t);
  const env = { ...f.env };
  delete env.CODEX_THREAD_ID;
  done(f.native, "orphan", OTHER);
  const before = records(f.native);
  for (const args of [[], ["--session"], ["--session", ID, "--cwd"]]) {
    const refused = drain(f.native, args, env);
    assert.equal(refused.code, 1);
    assert.match(refused.out, /cxc bg drain/);
  }
  assert.deepEqual(records(f.native), before);
  const offered = drain(f.native, ["--session", ID, "--cwd", f.native], env).out;
  assert.ok(offered.includes("cxc bg drain --session " + ID + " --cwd " + quotePath(f.native) + " --adopt"), offered);
  assert.deepEqual(records(f.native), before);
  assert.match(drain(f.native, ["--session", ID, "--adopt"], env).out, /orphan.*\(adopted\)/);
});

test("one call returns at most the batch limit and says when more remain", (t) => {
  const f = nativeFixture(t);
  for (let i = 0; i <= DRAIN_BATCH_LIMIT; i += 1) done(f.native, "job" + i, ID, i);
  const first = drain(f.native, [], f.env).out;
  assert.match(first, new RegExp("Complete: " + DRAIN_BATCH_LIMIT + "\\."));
  assert.match(first, /Run cxc bg drain again/);
  const second = drain(f.native, [], f.env).out;
  assert.match(second, /Complete: 1\.\n- job5 /);
  assert.doesNotMatch(second, /again/);
});

test("--adopt fills one batch with own jobs first and claims only what it hands over", (t) => {
  const f = nativeFixture(t);
  done(f.native, "own", ID, 9);
  for (let i = 0; i < DRAIN_BATCH_LIMIT; i += 1) done(f.native, "job" + i, OTHER, i);
  const first = drain(f.native, ["--adopt"], f.env).out;
  assert.match(first, new RegExp("Complete: " + DRAIN_BATCH_LIMIT + "\\.\n- own "));
  assert.match(first, /Not from this session: 1 finished\. To take them: cxc bg drain --adopt$/m);
  const left = readRecord(f.native, "job" + (DRAIN_BATCH_LIMIT - 1));
  assert.deepEqual([left?.adoptedBy, left?.deliveredAt], [null, null]);
  assert.match(drain(f.native, ["--adopt"], f.env).out, /Complete: 1\.\n- job4 .*\(adopted\)/);
});

test("a refused identity changes no job record", (t) => {
  const f = nativeFixture(t);
  const child = "019a0000-0000-7000-8000-000000000003";
  f.addThread(child, f.native, JSON.stringify({ subagent: { thread_spawn: { parent_thread_id: ID, depth: 1 } } }));
  seedState(f.native);
  done(f.native, "own", ID);
  done(f.native, "orphan", OTHER);
  const jobs = records(f.native);
  const parent = bytes(stateFile(f.native));
  const refuse = (name: string, args: string[], env: NodeJS.ProcessEnv, message: RegExp) => {
    const result = drain(f.native, args, env);
    assert.equal(result.code, 1, name);
    assert.match(result.out, message, name);
    assert.deepEqual(records(f.native), jobs, name);
  };
  refuse("mismatch", ["--session", OTHER], f.env, /is not this Codex session/);
  refuse("mismatch with --adopt", ["--session", OTHER, "--adopt"], f.env, /is not this Codex session/);
  refuse("subagent", [], { ...f.env, CODEX_THREAD_ID: child }, /bg drain: /);
  refuse("subagent with parent id", ["--session", ID], { ...f.env, CODEX_THREAD_ID: child }, /is not this Codex session/);
  assert.equal(bytes(stateFile(f.native)), parent);
  assert.equal(existsSync(stateFile(f.native, child)), false);
  writeFileSync(stateFile(f.native), "{\"phase\":");
  refuse("corrupt state", [], f.env, /bg drain: /);
  assert.equal(bytes(stateFile(f.native)), "{\"phase\":");
});

test("a linked worktree reaches its own jobs with --cwd of the native directory", (t) => {
  const f = nativeFixture(t);
  done(f.linked, "linked-job", ID);
  const before = records(f.linked);
  const refused = drain(f.linked, [], f.env);
  assert.equal(refused.code, 1);
  assert.ok(refused.out.includes("pass --cwd " + quotePath(f.native)), refused.out);
  assert.deepEqual(records(f.linked), before);
  const ok = drain(f.linked, ["--cwd", f.native], f.env);
  assert.equal(ok.code, 0, ok.out);
  assert.match(ok.out, /linked-job/);
});

test("a recovered loop collects through the directory that holds its work", (t) => {
  const f = nativeFixture(t);
  seedState(f.linked, { phase: "B" });
  done(f.linked, "x-job", ID);
  const state = bytes(stateFile(f.linked));
  const first = drain(f.linked, ["--cwd", f.linked], f.env);
  assert.equal(first.code, 0, first.out);
  assert.match(first.out, /x-job/);
  assert.doesNotMatch(drain(f.linked, ["--cwd", f.linked], f.env).out, /x-job/);
  assert.equal(bytes(stateFile(f.linked)), state);
  assert.equal(existsSync(stateFile(f.native)), false);
});
