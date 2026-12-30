/**
 * pr-record.test.ts — a merged or green PR lets B>C pass with an unchanged source (261022).
 * gh is never called: every test injects the `gh pr view` result.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

process.env.CODEXCLAW_CXC = "cxc";

import { classifyPr, prRecordPath, prRecordSince, readPrRecord, runPrRecord, type GhPrView, type GhViewFn } from "../src/pr-record.ts";
import { defaultState, readState, writeState } from "../src/state.ts";
import { parseOrchestrateCliArgs, runOrchestrateCli } from "../src/orchestrate-cli.ts";
import { captureSourceIdentity } from "../src/source-identity.ts";
import { parseGoalplanCliArgs } from "../src/goalplan-cli.ts";

const MERGED: GhPrView = {
  url: "https://github.com/lidge-jun/codexclaw/pull/400",
  number: 400,
  state: "MERGED",
  mergedAt: "2026-10-22T01:00:00Z",
  mergeCommit: { oid: "abc123" },
  headRefOid: "def456",
  statusCheckRollup: [{ __typename: "CheckRun", name: "test", status: "COMPLETED", conclusion: "SUCCESS" }],
};

const OPEN_GREEN: GhPrView = {
  ...MERGED,
  state: "OPEN",
  mergedAt: null,
  mergeCommit: null,
  statusCheckRollup: [
    { __typename: "CheckRun", name: "test", status: "COMPLETED", conclusion: "SUCCESS" },
    { __typename: "CheckRun", name: "lint", status: "COMPLETED", conclusion: "SKIPPED" },
    { __typename: "StatusContext", context: "ci/legacy", state: "SUCCESS" },
  ],
};

const view = (v: GhPrView): GhViewFn => () => ({ ok: true, view: v });
const fixedNow = (iso: string) => () => iso;

function gitRepo(): string {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-pr-record-"));
  const run = (...a: string[]) => spawnSync("git", a, { cwd, encoding: "utf8" });
  run("init", "-q");
  run("config", "user.email", "t@example.com");
  run("config", "user.name", "t");
  writeFileSync(join(cwd, "seed.txt"), "seed\n");
  run("add", "-A");
  run("commit", "-qm", "seed");
  return cwd;
}

test("classifyPr: merged and fully green PRs qualify; everything else is refused with a reason", () => {
  assert.deepEqual(classifyPr(MERGED).ok && classifyPr(MERGED), { ok: true, verdict: "merged", checks: [{ name: "test", outcome: "SUCCESS" }] });
  const green = classifyPr(OPEN_GREEN);
  assert.ok(green.ok && green.verdict === "green");

  const pending = classifyPr({ ...OPEN_GREEN, statusCheckRollup: [{ __typename: "CheckRun", name: "test", status: "IN_PROGRESS", conclusion: "" }] });
  assert.ok(!pending.ok && /still running: test/.test(pending.reason));
  const failing = classifyPr({ ...OPEN_GREEN, statusCheckRollup: [{ __typename: "CheckRun", name: "test", status: "COMPLETED", conclusion: "FAILURE" }] });
  assert.ok(!failing.ok && /failing checks: test=FAILURE/.test(failing.reason));
  const statusFail = classifyPr({ ...OPEN_GREEN, statusCheckRollup: [{ __typename: "StatusContext", context: "ci", state: "ERROR" }] });
  assert.ok(!statusFail.ok);
  const noChecks = classifyPr({ ...OPEN_GREEN, statusCheckRollup: [] });
  assert.ok(!noChecks.ok && /no checks/.test(noChecks.reason));
  const closed = classifyPr({ ...OPEN_GREEN, state: "CLOSED" });
  assert.ok(!closed.ok && /closed/.test(closed.reason));
});

test("runPrRecord writes a session-scoped record only for a qualifying PR", () => {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-pr-record-"));
  try {
    writeState(cwd, defaultState("s-pr"));
    const refused = runPrRecord(cwd, "s-pr", "400", { view: view({ ...OPEN_GREEN, statusCheckRollup: [] }) });
    assert.equal(refused.code, 1);
    assert.match(refused.output, /Nothing was written/);
    assert.equal(existsSync(prRecordPath(cwd, "s-pr")), false);

    const ghDown = runPrRecord(cwd, "s-pr", "400", { view: () => ({ ok: false, error: "gh could not run: ENOENT" }) });
    assert.equal(ghDown.code, 1);

    const ok = runPrRecord(cwd, "s-pr", "400", { view: view(MERGED), now: fixedNow("2026-10-22T02:00:00.000Z") });
    assert.equal(ok.code, 0);
    assert.match(ok.output, /recorded; B>C accepts an unchanged source for this B/);
    const record = readPrRecord(cwd, "s-pr");
    assert.equal(record?.verdict, "merged");
    assert.equal(record?.mergeCommit, "abc123");
    assert.equal(readPrRecord(cwd, "other-session"), null, "records never cross sessions");

    // A hand-edited record that claims another session or a bad verdict is ignored.
    const raw = JSON.parse(readFileSync(prRecordPath(cwd, "s-pr"), "utf8"));
    writeFileSync(prRecordPath(cwd, "s-pr"), JSON.stringify({ ...raw, verdict: "approved" }));
    assert.equal(readPrRecord(cwd, "s-pr"), null);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("cxc loop pr-record parses as a loop verb", () => {
  const args = parseGoalplanCliArgs(["pr-record", "--session", "s1", "--pr", "https://github.com/o/r/pull/1"], "/tmp/x");
  assert.ok(!("error" in args));
  assert.equal((args as { pr?: string }).pr, "https://github.com/o/r/pull/1");
  const bad = parseGoalplanCliArgs(["pr-record", "--session", "s1", "--evidence", "x"], "/tmp/x");
  assert.ok("error" in bad);
});

test("SOURCE-DELTA-01 accepts B>C when a merged PR was recorded during this B, and only then", () => {
  const cwd = gitRepo();
  try {
    const entry = captureSourceIdentity(cwd, { excludeCodexclawArtifacts: true });
    writeState(cwd, { ...defaultState("delta-pr"), phase: "B", flags: { interview: false, auditPassed: true, checkPassed: false }, phaseEntrySource: entry });
    const attest = '{"from":"B","to":"C","did":"the slice merged as PR 400"}';
    const c = () => runOrchestrateCli(parseOrchestrateCliArgs(["c", "--session", "delta-pr", "--cwd", cwd, "--attest", attest], cwd) as never);

    // A record from before this B began does not count.
    runPrRecord(cwd, "delta-pr", "400", { view: view(MERGED), now: fixedNow("2000-01-01T00:00:00.000Z") });
    assert.equal(prRecordSince(readPrRecord(cwd, "delta-pr"), entry.capturedAt), false);
    const refused = c();
    assert.equal(refused.code, 1);
    assert.match(refused.output, /SOURCE-DELTA-01/);
    assert.match(refused.output, /cxc loop pr-record/);

    runPrRecord(cwd, "delta-pr", "400", { view: view(MERGED) });
    const accepted = c();
    assert.equal(accepted.code, 0, accepted.output);
    assert.equal(readState(cwd, "delta-pr").phase, "C");
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("#316: pr-record run from a checkout that does not hold the session is refused and writes nothing", () => {
  const home = mkdtempSync(join(tmpdir(), "cxc-316-session-"));
  const clone = mkdtempSync(join(tmpdir(), "cxc-316-clone-"));
  try {
    writeState(home, defaultState("goat-b"));
    const out = runPrRecord(clone, "goat-b", "400", { view: view(MERGED) });
    assert.equal(out.code, 1, out.output);
    assert.match(out.output, /--cwd/);
    assert.match(out.output, /Nothing was written/);
    assert.equal(existsSync(prRecordPath(clone, "goat-b")), false);
    assert.equal(readPrRecord(home, "goat-b"), null);
  } finally {
    rmSync(home, { recursive: true, force: true });
    rmSync(clone, { recursive: true, force: true });
  }
});

function gitCheckout(origin: string): string {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-316-ext-"));
  const git = (...args: string[]) => assert.equal(spawnSync("git", args, { cwd }).status, 0);
  git("init", "-q");
  git("remote", "add", "origin", origin);
  return cwd;
}

test("#316 review: in external state mode a record from another checkout of the origin still reaches the session's gate", () => {
  const home = mkdtempSync(join(tmpdir(), "cxc-316-home-"));
  const a = gitCheckout("https://github.com/acme/app.git");
  const b = gitCheckout("git@github.com:acme/app.git");
  const saved = { mode: process.env.CODEXCLAW_STATE_MODE, home: process.env.CODEXCLAW_HOME };
  process.env.CODEXCLAW_STATE_MODE = "external";
  process.env.CODEXCLAW_HOME = home;
  try {
    writeState(a, defaultState("goat-ext"));
    const out = runPrRecord(b, "goat-ext", "400", { view: view(MERGED) });
    assert.equal(out.code, 0, out.output);
    assert.equal(readPrRecord(a, "goat-ext")?.verdict, "merged");
  } finally {
    if (saved.mode === undefined) delete process.env.CODEXCLAW_STATE_MODE; else process.env.CODEXCLAW_STATE_MODE = saved.mode;
    if (saved.home === undefined) delete process.env.CODEXCLAW_HOME; else process.env.CODEXCLAW_HOME = saved.home;
    for (const dir of [home, a, b]) rmSync(dir, { recursive: true, force: true });
  }
});
