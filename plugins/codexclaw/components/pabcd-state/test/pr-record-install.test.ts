/**
 * pr-record-install.test.ts — issue #316.
 *
 * A record must land where the session's B>C gate reads it, or nothing is written. A verb
 * this install lacks is answered with the installed version and the update path.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

process.env.CODEXCLAW_CXC = "cxc";

import { prRecordPath, readPrRecord, runPrRecord, type GhPrView, type GhViewFn } from "../src/pr-record.ts";
import { defaultState, writeState } from "../src/state.ts";
import { parseGoalplanCliArgs } from "../src/goalplan-cli.ts";

const MANIFEST = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", ".codex-plugin", "plugin.json");
const INSTALLED = (JSON.parse(readFileSync(MANIFEST, "utf8")) as { version: string }).version;
const UPDATE = "codex plugin marketplace upgrade codexclaw";

const MERGED: GhPrView = {
  url: "https://github.com/goat-si/goat/pull/831", number: 831, state: "MERGED",
  mergedAt: "2026-10-22T01:00:00Z", mergeCommit: { oid: "abc123" }, headRefOid: "def456",
  statusCheckRollup: [{ __typename: "CheckRun", name: "ci", status: "COMPLETED", conclusion: "SUCCESS" }],
};
const view = (v: GhPrView): GhViewFn => () => ({ ok: true, view: v });

function session(cwd: string, sessionId: string): void {
  writeState(cwd, defaultState(sessionId));
}

test("#316: pr-record run from a checkout that does not hold the session is refused and writes nothing", () => {
  const home = mkdtempSync(join(tmpdir(), "cxc-316-session-"));
  const clone = mkdtempSync(join(tmpdir(), "cxc-316-clone-"));
  try {
    session(home, "goat-b");
    const out = runPrRecord(clone, "goat-b", "831", { view: view(MERGED) });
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

test("#316: a loop verb this build lacks names the installed version and the update path", () => {
  const parsed = parseGoalplanCliArgs(["record-pr-v2", "--session", "s1"], "/tmp/x");
  assert.ok("error" in parsed);
  const error = (parsed as { error: string }).error;
  assert.ok(error.includes(INSTALLED), error);
  assert.ok(error.includes(UPDATE), error);
});

function gitCheckout(origin: string): string {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-316-ext-"));
  const git = (...args: string[]) => execFileSync("git", args, { cwd, stdio: "ignore" });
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
    session(a, "goat-ext");
    const out = runPrRecord(b, "goat-ext", "831", { view: view(MERGED) });
    assert.equal(out.code, 0, out.output);
    assert.equal(readPrRecord(a, "goat-ext")?.verdict, "merged");
  } finally {
    if (saved.mode === undefined) delete process.env.CODEXCLAW_STATE_MODE; else process.env.CODEXCLAW_STATE_MODE = saved.mode;
    if (saved.home === undefined) delete process.env.CODEXCLAW_HOME; else process.env.CODEXCLAW_HOME = saved.home;
    for (const dir of [home, a, b]) rmSync(dir, { recursive: true, force: true });
  }
});

