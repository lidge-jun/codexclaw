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
import { bytes, ID, nativeFixture, OTHER, seedState, stateFile } from "../../pabcd-state/test/native-fixture.ts";
import { DRAIN_BATCH_LIMIT, readRecord, writeRecord } from "../src/registry.ts";
import { bgDir, ensureDir } from "../src/store.ts";

const CLI = fileURLToPath(new URL("../src/cli.ts", import.meta.url));

function done(cwd: string, id: string, sessionId: string | null, minute = 1): void {
  ensureDir(cwd);
  writeRecord({
    id, sessionId, adoptedBy: null, cwd, command: ["npm", "run", "build"], note: null, pid: null, startToken: null,
    status: "complete", exitCode: 0, startedAt: "2026-09-09T00:00:00.000Z",
    endedAt: "2026-09-09T00:0" + minute + ":00.000Z", deliveredAt: null,
  });
}

function drain(cwd: string, args: string[], env: NodeJS.ProcessEnv) {
  const child = spawnSync(process.execPath, ["--no-warnings", CLI, "drain", ...args], { cwd, env, encoding: "utf8", timeout: 30_000 });
  return { code: child.status, out: child.stdout };
}

const records = (cwd: string) => readdirSync(bgDir(cwd)).sort().map((name) => [name, readFileSync(join(bgDir(cwd), name), "utf8")]);

test("drain hands over its own and orphaned jobs once, and labels the adopted one", (t) => {
  const f = nativeFixture(t);
  done(f.native, "own", ID);
  done(f.native, "orphan", OTHER, 2);
  const first = drain(f.native, [], f.env);
  assert.equal(first.code, 0, first.out);
  assert.match(first.out, /- own \(complete.*npm run build$/m);
  assert.match(first.out, /- orphan \(complete.*npm run build  \(adopted\)$/m);
  assert.equal(readRecord(f.native, "orphan")?.adoptedBy, ID);
  assert.notEqual(readRecord(f.native, "orphan")?.deliveredAt, null);
  assert.ok(existsSync(stateFile(f.native)), "the missing IDLE state is created");
  const second = drain(f.native, ["--session", ID, "--json"], f.env);
  assert.deepEqual([second.code, JSON.parse(second.out)], [0, { delivered: false, text: "" }]);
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
  assert.match(drain(f.native, ["--session", ID], env).out, /orphan.*\(adopted\)/);
});

test("one call returns at most the batch limit and says when more remain", (t) => {
  const f = nativeFixture(t);
  for (let i = 0; i <= DRAIN_BATCH_LIMIT; i += 1) done(f.native, "job" + i, OTHER, i);
  const first = drain(f.native, [], f.env).out;
  assert.match(first, new RegExp("Complete: " + DRAIN_BATCH_LIMIT + "\\."));
  assert.match(first, /Run cxc bg drain again/);
  const second = drain(f.native, [], f.env).out;
  assert.match(second, /Complete: 1\.\n- job5 .*\(adopted\)/);
  assert.doesNotMatch(second, /again/);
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
  assert.ok(refused.out.includes(JSON.stringify(f.native)), refused.out);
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
