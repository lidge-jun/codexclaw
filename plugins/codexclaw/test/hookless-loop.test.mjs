/**
 * A complete two-phase loop through the shipped dispatcher, with nothing else running.
 * No session id is ever typed: identity comes from the native thread row alone.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const BIN = fileURLToPath(new URL("../bin/cxc.mjs", import.meta.url));
const ID = "019a0000-0000-7000-8000-00000000000a";

function fixture(t) {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "cxc-loop-e2e-")));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const repo = join(root, "repo"), home = join(root, "home");
  mkdirSync(repo);
  mkdirSync(home);
  for (const args of [["init", "-q"], ["config", "user.email", "t@example.com"], ["config", "user.name", "t"]]) {
    assert.equal(spawnSync("git", args, { cwd: repo }).status, 0);
  }
  writeFileSync(join(repo, "app.txt"), "v0\n");
  spawnSync("git", ["add", "-A"], { cwd: repo });
  assert.equal(spawnSync("git", ["commit", "-qm", "seed"], { cwd: repo }).status, 0);
  const db = new DatabaseSync(join(home, "state_5.sqlite"));
  db.exec("CREATE TABLE threads (id TEXT PRIMARY KEY, cwd TEXT, archived INTEGER, source TEXT)");
  db.prepare("INSERT INTO threads VALUES (?, ?, 0, 'cli')").run(ID, repo);
  db.close();
  const env = { ...process.env, HOME: home, USERPROFILE: home, CODEX_HOME: home, CODEX_SQLITE_HOME: home,
    CODEXCLAW_HOME: join(home, "cxc"), CODEX_THREAD_ID: ID };
  const cxc = (...args) => {
    const run = spawnSync(process.execPath, [BIN, ...args], { cwd: repo, env, encoding: "utf8", timeout: 60_000 });
    return { code: run.status, out: run.stdout, all: run.stdout + run.stderr };
  };
  const ok = (...args) => {
    const run = cxc(...args);
    assert.equal(run.code, 0, args.join(" ") + "\n" + run.all);
    return run.out;
  };
  return { repo, cxc, ok };
}

test("a loop runs from its first command to LOOP DONE without any lifecycle event", (t) => {
  const { repo, cxc, ok } = fixture(t);
  const next = () => /^next: (.*)$/m.exec(cxc("loop", "status").out)?.[1] ?? "";
  const attest = (value) => ["--attest", JSON.stringify(value)];

  assert.match(next(), /^cxc loop init /);
  assert.equal(existsSync(join(repo, ".codexclaw")), false, "status creates nothing");
  ok("loop", "init", "--objective", "ship two slices");
  assert.match(next(), /^cxc loop add-criterion /);
  ok("loop", "add-criterion", "--criterion", "both slices work");
  ok("loop", "add-work-phase", "--id", "wp1", "--title", "first slice");
  ok("loop", "add-work-phase", "--id", "wp2", "--title", "second slice", "--depends-on", "wp1");
  const unit = join(repo, "devlog", "_plan", "261224_slices");
  mkdirSync(unit, { recursive: true });
  writeFileSync(join(unit, "000_plan.md"), "# plan\n");

  for (const workPhaseId of ["wp1", "wp2"]) {
    assert.equal(next(), "cxc orchestrate P", workPhaseId);
    ok("orchestrate", "P");
    ok("orchestrate", "A", ...attest({ from: "P", to: "A", did: "wrote 000_plan.md", planUnit: "devlog/_plan/261224_slices", research: { size: "skip", reason: "test fixture, no outside facts" }, workPhaseId }));
    ok("orchestrate", "B", ...attest({ from: "A", to: "B", did: "audited the plan", auditOutput: "VERDICT: PASS", auditVerdict: "pass", workPhaseId }));
    const early = cxc("orchestrate", "C", ...attest({ from: "B", to: "C", did: "claimed without a change", workPhaseId }));
    assert.equal(early.code, 1, "an unchanged source does not pass B");
    writeFileSync(join(repo, "app.txt"), workPhaseId + "\n");
    ok("orchestrate", "C", ...attest({ from: "B", to: "C", did: "changed app.txt", workPhaseId }));
    const unfinished = cxc("loop", "finish");
    assert.equal(unfinished.code, 1);
    assert.match(unfinished.out, /^LOOP NOT DONE/);
    const testReceiptPath = ok("receipt", "test", "--", process.execPath, "-e", "process.exit(0)").trim().split("\n").at(-1);
    ok("orchestrate", "D", ...attest({ from: "C", to: "D", did: "checked", checkOutput: "exit 0", exitCode: 0, testReceiptPath, workPhaseId }));
  }

  assert.match(next(), /^cxc loop meet-criterion --id c-1 /);
  assert.equal(cxc("loop", "finish").code, 1, "one criterion is still open");
  ok("loop", "meet-criterion", "--id", "c-1", "--evidence", "both receipts passed");
  assert.equal(next(), "cxc loop finish");
  assert.equal(ok("loop", "finish"), "LOOP DONE session=" + ID + " slug=ship-two-slices phases=2/2 criteria=1/1\n");
  const state = JSON.parse(readFileSync(join(repo, ".codexclaw", "sessions", ID + ".json"), "utf8"));
  assert.equal(state.phase, "IDLE");
});
