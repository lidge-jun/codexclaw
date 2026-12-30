import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluatePrState, parsePrWaitArgs, runPrWaitCli } from "../scripts/pr-wait.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..", "..", "..");
const cli = join(repoRoot, "bin", "codexclaw.mjs");
const payloadCli = join(repoRoot, "plugins", "codexclaw", "bin", "cxc.mjs");

test("top-level CLI usage advertises disable", () => {
  const out = execFileSync("node", [cli, "help"], { cwd: repoRoot, encoding: "utf8" });
  assert.match(out, /disable \| uninstall/);
  assert.match(out, /PABCD \/ loop/);
  assert.match(out, /cxc orchestrate --help/);
  // 260714 wp2: plan scaffold verb rides the PABCD/loop section.
  assert.match(out, /plan init <slug> \[--phases N\]/);
});

test("top-level CLI help flags render multi-section help", () => {
  for (const flag of ["--help", "-h"]) {
    const res = spawnSync("node", [cli, flag], { cwd: repoRoot, encoding: "utf8" });
    assert.equal(res.status, 0);
    assert.match(res.stdout, /Usage:/);
    assert.match(res.stdout, /orchestrate <verb>/);
    assert.match(res.stdout, /chat search/);
    assert.match(res.stdout, /skill search\|show/);
  }
});

test("top-level CLI unknown command fails with recovery hint", () => {
  const res = spawnSync("node", [cli, "nope"], { cwd: repoRoot, encoding: "utf8" });
  assert.equal(res.status, 1);
  assert.match(res.stderr, /unknown command 'nope'/);
  assert.match(res.stderr, /cxc --help/);
});

// #47: the top-level help points at the sibling commands, and following that
// pointer failed — --help was an unknown verb on loop/scan/receipt, and
// --version was an unknown command. These run the REAL binary, because the
// defect was in the argv dispatch rather than in any parser under test.
// 260829 wp5: `config` joins the contract — it is a new verb with nested subcommands,
// which is exactly the shape most likely to exit 2 on --help unnoticed.
for (const command of ["loop", "scan", "receipt", "config", "lint", "correct", "pr-wait"]) {
  test(`${command} --help exits 0 with usage, like orchestrate`, () => {
    for (const flag of ["--help", "-h"]) {
      const res = spawnSync("node", [cli, command, flag], { cwd: repoRoot, encoding: "utf8" });
      assert.equal(res.status, 0, `${command} ${flag} exited ${res.status}: ${res.stderr}`);
      assert.match(res.stdout, /Usage:/);
      assert.match(res.stdout, new RegExp(`cxc ${command}`));
    }
  });
}

// #132: `cxc enable --help` did not print help — it RAN enable, rewrote
// $CODEX_HOME/config.toml and left a timestamped .bak. Two independent causes: both
// dispatchers forwarded only the verb, dropping --help entirely, and config-guard
// main() dispatched on argv[0] before help was ever considered. Fixing one alone
// leaves the bug, so this drives the REAL binaries on BOTH entry points.
//
// CODEX_HOME is a fresh temp dir per invocation. Without that, a regression here
// rewrites the developer's own ~/.codex/config.toml while the suite runs.
for (const entry of [cli, payloadCli]) {
  for (const command of ["enable", "disable", "uninstall", "status"]) {
    test(`${command} --help on ${basename(entry)} prints usage and writes nothing`, t => {
      for (const flag of ["--help", "-h"]) {
        const home = mkdtempSync(join(tmpdir(), "cxc-cli-help-"));
        t.after(() => rmSync(home, { recursive: true, force: true }));
        const configPath = join(home, "config.toml");
        const before = "features = {}\n";
        writeFileSync(configPath, before);

        const res = spawnSync("node", [entry, command, flag], {
          cwd: repoRoot,
          encoding: "utf8",
          env: { ...process.env, CODEX_HOME: home },
        });

        assert.equal(res.status, 0, `${command} ${flag} exited ${res.status}: ${res.stderr}`);
        assert.match(res.stdout, /Usage:/);
        assert.match(res.stdout, /--help never writes|writes nothing/);
        // The side effects the bug produced, asserted directly.
        assert.equal(readFileSync(configPath, "utf8"), before, "config.toml was modified");
        assert.equal(
          readdirSync(home).filter(name => name.includes(".bak")).length,
          0,
          "a .bak backup was created",
        );
        // And it must not have silently done the action instead.
        assert.doesNotMatch(res.stdout, /codexclaw: enabled|codexclaw: disabled/);
        assert.doesNotMatch(res.stderr, /usage: config-guard/);
      }
    });
  }

  // The trap in the natural fix: forwarding process.argv.slice(2) verbatim sends a raw
  // `uninstall` token, and config-guard main() has no case for it, so the switch default
  // prints a usage error and NOTHING is disabled. The verb must be rewritten to
  // `disable` with only the remaining argv appended.
  test(`uninstall without --help still disables on ${basename(entry)}`, t => {
    const home = mkdtempSync(join(tmpdir(), "cxc-cli-uninstall-"));
    t.after(() => rmSync(home, { recursive: true, force: true }));
    const res = spawnSync("node", [entry, "uninstall"], {
      cwd: repoRoot,
      encoding: "utf8",
      env: { ...process.env, CODEX_HOME: home },
    });
    assert.equal(res.status, 0, `uninstall exited ${res.status}: ${res.stderr}`);
    assert.doesNotMatch(res.stderr, /usage: config-guard/);
    // Reached the real disable path rather than the switch default.
    assert.match(res.stdout, /nothing to revert|disabled/);
  });
}

// There are TWO entry points — bin/codexclaw.mjs and plugins/codexclaw/bin/cxc.mjs —
// and fixing only one is exactly the mistake this case exists to catch.
test("--version prints the plugin version from both entry points", () => {
  const entries = [cli, join(repoRoot, "plugins", "codexclaw", "bin", "cxc.mjs")];
  for (const entry of entries) {
    for (const flag of ["--version", "-v", "version"]) {
      const res = spawnSync("node", [entry, flag], { cwd: repoRoot, encoding: "utf8" });
      assert.equal(res.status, 0, `${entry} ${flag} exited ${res.status}: ${res.stderr}`);
      assert.match(res.stdout.trim(), /^\d+\.\d+\.\d+/);
    }
  }
});

test("top-level CLI delegates orchestrate help", () => {
  const res = spawnSync("node", [cli, "orchestrate", "--help"], { cwd: repoRoot, encoding: "utf8" });
  assert.equal(res.status, 0);
  assert.match(res.stdout, /cxc orchestrate/);
  assert.match(res.stdout, /Mutating verbs/);
});

test("pr-wait evaluatePrState handles green, ready, any-change, head-mismatch, and failed checks", async () => {
  const base = {
    headRefOid: "abc1234567890abcdef1234567890abcdef12345",
    state: "OPEN",
    isDraft: false,
    mergeable: "MERGEABLE",
    reviewDecision: "APPROVED",
    baseRefName: "dev",
    statusCheckRollup: [
      { name: "gates", status: "COMPLETED", conclusion: "SUCCESS" },
      { context: "ci/lint", state: "SUCCESS" },
    ],
  };

  assert.equal(evaluatePrState(base, { until: "green", expectedHead: "abc1234" }).status, "done");
  assert.equal(evaluatePrState(base, { until: "ready", expectedHead: base.headRefOid }).status, "done");

  const pending = { ...base, statusCheckRollup: [{ name: "gates", status: "IN_PROGRESS", conclusion: "" }] };
  assert.equal(evaluatePrState(pending, { until: "green" }).status, "wait");

  const failedCheck = { ...base, statusCheckRollup: [{ name: "gates", status: "COMPLETED", conclusion: "FAILURE" }] };
  const failedRes = evaluatePrState(failedCheck, { until: "green" });
  assert.equal(failedRes.status, "fail");
  assert.match(failedRes.reason, /checks_failed: gates/);

  const failedStatus = { ...base, statusCheckRollup: [{ context: "ci/build", state: "ERROR" }] };
  assert.equal(evaluatePrState(failedStatus, { until: "green" }).status, "fail");

  const mismatch = evaluatePrState(base, { until: "green", expectedHead: "deadbeef" });
  assert.equal(mismatch.status, "fail");
  assert.equal(mismatch.code, 2);
  assert.match(mismatch.reason, /head_mismatch/);

  assert.equal(evaluatePrState({ ...base, state: "CLOSED" }, { until: "green" }).status, "fail");
  assert.equal(evaluatePrState({ ...base, state: "MERGED" }, { until: "green" }).status, "fail");
  assert.equal(evaluatePrState({ ...base, isDraft: true }, { until: "ready" }).status, "wait");
  assert.equal(evaluatePrState({ ...base, reviewDecision: "REVIEW_REQUIRED" }, { until: "ready" }).status, "wait");
  assert.equal(evaluatePrState({ ...base, mergeable: "CONFLICTING" }, { until: "ready" }).status, "fail");
  assert.equal(evaluatePrState({ ...base, reviewDecision: "CHANGES_REQUESTED" }, { until: "ready" }).status, "fail");

  const first = evaluatePrState(base, { until: "any-change" });
  assert.equal(first.status, "wait");
  assert.equal(evaluatePrState(base, { until: "any-change", baselineFingerprint: first.fingerprint }).status, "wait");
  const shifted = { ...base, reviewDecision: "CHANGES_REQUESTED" };
  assert.equal(evaluatePrState(shifted, { until: "any-change", baselineFingerprint: first.fingerprint }).status, "done");

  assert.match(parsePrWaitArgs(["123", "--until", "bogus"]).error ?? "", /--until/);
  assert.match(parsePrWaitArgs(["123", "--nope"]).error ?? "", /unknown flag/);
  assert.match(parsePrWaitArgs(["123", "--repo", "badrepo"]).error ?? "", /--repo/);
  assert.match(parsePrWaitArgs(["123", "--stable", "0"]).error ?? "", /--stable/);
  assert.match(parsePrWaitArgs([]).error ?? "", /missing/);

  const parsedFlags = parsePrWaitArgs(["123", "--repo", "acme/app", "--allow-no-checks", "--stable", "3"]);
  assert.equal(parsedFlags.repo, "acme/app");
  assert.equal(parsedFlags.allowNoChecks, true);
  assert.equal(parsedFlags.stable, 3);

  const noChecks = { ...base, statusCheckRollup: [] };
  const noChecksRes = evaluatePrState(noChecks, { until: "green" });
  assert.equal(noChecksRes.status, "wait");
  assert.equal(noChecksRes.reason, "no_checks_yet");
  assert.equal(evaluatePrState({ ...base, statusCheckRollup: null }, { until: "ready" }).reason, "no_checks_yet");
  assert.equal(evaluatePrState(noChecks, { until: "green", allowNoChecks: true }).status, "done");

  for (const blockedState of ["BEHIND", "BLOCKED", "UNSTABLE"]) {
    const r = evaluatePrState({ ...base, mergeStateStatus: blockedState }, { until: "ready" });
    assert.equal(r.status, "wait", `mergeStateStatus=${blockedState} must block ready`);
    assert.match(r.reason, new RegExp(`merge_state_${blockedState.toLowerCase()}`));
  }
  const dirty = evaluatePrState({ ...base, mergeStateStatus: "DIRTY" }, { until: "ready" });
  assert.equal(dirty.status, "fail");
  assert.match(dirty.reason, /merge_state_dirty/);
  assert.equal(evaluatePrState({ ...base, mergeStateStatus: "CLEAN" }, { until: "ready" }).status, "done");

  const withThreads = evaluatePrState(base, { until: "ready", unresolvedThreads: 2 });
  assert.equal(withThreads.status, "wait");
  assert.match(withThreads.reason, /unresolved_threads: 2/);
  assert.equal(evaluatePrState({ ...base, unresolvedThreads: 0 }, { until: "ready" }).status, "done");

  let stablePolls = 0;
  const stableOut = [];
  const stableCode = await runPrWaitCli(["42", "--until", "green", "--interval", "1", "--timeout", "10", "--json"], {
    fetchSnapshot: async () => {
      stablePolls += 1;
      return { ok: true, snapshot: stablePolls === 2 ? pending : base };
    },
    waitMs: async () => {},
    stdout: (s) => stableOut.push(s),
    stderr: (s) => stableOut.push(s),
  });
  assert.equal(stableCode, 0);
  assert.equal(stablePolls, 4, "default --stable 2 must reset on transient pending poll and require 2 consecutive greens");
  assert.equal(JSON.parse(stableOut[0]).stablePolls, 2);

  let noCheckCode = await runPrWaitCli(["42", "--until", "green", "--timeout", "0", "--json"], {
    fetchSnapshot: async () => ({ ok: true, snapshot: noChecks }),
    waitMs: async () => {},
    stdout: () => {},
    stderr: () => {},
  });
  assert.equal(noCheckCode, 1, "empty statusCheckRollup must never exit 0 without --allow-no-checks");

  let polls = 0;
  const out = [];
  const code = await runPrWaitCli(["42", "--until", "green", "--interval", "1", "--timeout", "10", "--json"], {
    fetchSnapshot: async () => {
      polls += 1;
      if (polls === 1) return { ok: true, snapshot: pending };
      return { ok: true, snapshot: { ...base, headRefOid: "9999999567890abcdef1234567890abcdef12345" } };
    },
    waitMs: async () => {},
    stdout: (s) => out.push(s),
    stderr: (s) => out.push(s),
  });
  assert.equal(code, 2);
  assert.match(JSON.parse(out[0]).reason, /head_mismatch/);
});

test("pr-wait hardens GraphQL pagination, transient retries, --timeout 0 stable default, and CONFLICTING/DIRTY fast-fail", async () => {
  const base = {
    headRefOid: "abc1234567890abcdef1234567890abcdef12345",
    state: "OPEN",
    isDraft: false,
    mergeable: "MERGEABLE",
    mergeStateStatus: "CLEAN",
    reviewDecision: "APPROVED",
    baseRefName: "dev",
    url: "https://github.com/acme/app/pull/42",
    statusCheckRollup: [{ name: "gates", status: "COMPLETED", conclusion: "SUCCESS" }],
  };

  assert.equal(parsePrWaitArgs(["42", "--timeout", "0"]).stable, 1);
  assert.equal(parsePrWaitArgs(["42", "--timeout", "0", "--stable", "2"]).stable, 2);
  assert.equal(parsePrWaitArgs(["42", "--max-errors", "5"]).maxErrors, 5);
  assert.match(parsePrWaitArgs(["42", "--max-errors", "0"]).error ?? "", /--max-errors/);

  const singleSnapOut = [];
  const singleSnapCode = await runPrWaitCli(["42", "--until", "green", "--timeout", "0", "--json"], {
    fetchSnapshot: async () => ({ ok: true, snapshot: base }),
    waitMs: async () => { throw new Error("must not sleep on single snapshot"); },
    stdout: (s) => singleSnapOut.push(s),
    stderr: (s) => singleSnapOut.push(s),
  });
  assert.equal(singleSnapCode, 0);
  assert.equal(JSON.parse(singleSnapOut[0]).stablePolls, 1);

  for (const patch of [
    { mergeable: "CONFLICTING", mergeStateStatus: "UNKNOWN", expect: /merge_conflict/ },
    { mergeable: "UNKNOWN", mergeStateStatus: "DIRTY", expect: /merge_state_dirty/ },
  ]) {
    const res = evaluatePrState({ ...base, statusCheckRollup: [], mergeable: patch.mergeable, mergeStateStatus: patch.mergeStateStatus }, { until: "ready" });
    assert.equal(res.status, "fail");
    assert.match(res.reason, patch.expect);
  }

  let transientCalls = 0;
  const delays = [];
  const retryOut = [];
  const retryCode = await runPrWaitCli(["42", "--until", "green", "--stable", "1", "--interval", "5", "--timeout", "30", "--json"], {
    fetchSnapshot: async () => {
      transientCalls += 1;
      if (transientCalls === 1) return { ok: false, error: "gh pr view exited 1: HTTP 502: Bad Gateway" };
      return { ok: true, snapshot: base };
    },
    waitMs: async (ms) => { delays.push(ms); },
    stdout: (s) => retryOut.push(s),
    stderr: (s) => retryOut.push(s),
  });
  assert.equal(retryCode, 0);
  assert.equal(transientCalls, 2);
  assert.deepEqual(delays, [1000]);

  let exhaustedCalls = 0;
  const exhaustedCode = await runPrWaitCli(["42", "--until", "green", "--max-errors", "3", "--interval", "5", "--timeout", "30", "--json"], {
    fetchSnapshot: async () => {
      exhaustedCalls += 1;
      return { ok: false, error: "gh pr view exited 1: HTTP 503: Service Unavailable" };
    },
    waitMs: async () => {},
    stdout: () => {},
    stderr: () => {},
  });
  assert.equal(exhaustedCode, 1);
  assert.equal(exhaustedCalls, 3);

  let fastFailCalls = 0;
  const fastFailCode = await runPrWaitCli(["42", "--until", "green", "--interval", "5", "--timeout", "30", "--json"], {
    fetchSnapshot: async () => {
      fastFailCalls += 1;
      return { ok: false, error: "gh pr view exited 1: HTTP 404: Not Found" };
    },
    waitMs: async () => { throw new Error("non-transient error must not retry"); },
    stdout: () => {},
    stderr: () => {},
  });
  assert.equal(fastFailCode, 1);
  assert.equal(fastFailCalls, 1);

  for (const reviewThreads of [
    { nodes: [] }, { nodes: [], pageInfo: null }, { nodes: [], pageInfo: { hasNextPage: "false" } },
    { nodes: {}, pageInfo: { hasNextPage: false } }, null,
  ]) {
    const response = { data: { repository: { pullRequest: { reviewThreads } } } };
    const output = [];
    const code = await runPrWaitCli(["42", "--until", "ready", "--stable", "1", "--json"], {
      spawn: (_bin, args) => ({ status: 0, stdout: JSON.stringify(args[0] === "pr" ? base : response) }),
      waitMs: async () => assert.fail("malformed pages must not retry"),
      stdout: s => output.push(s),
    });
    assert.equal(code, 1);
    assert.match(JSON.parse(output[0]).reason, /review_threads_malformed/);
  }

  let graphqlPages = 0;
  const truncOut = [];
  const truncCode = await runPrWaitCli(["42", "--until", "ready", "--timeout", "0", "--json"], {
    spawn: (_bin, args) => {
      if (args[0] === "pr") return { status: 0, stdout: JSON.stringify(base), stderr: "" };
      graphqlPages += 1;
      return {
        status: 0,
        stderr: "",
        stdout: JSON.stringify({
          data: {
            repository: {
              pullRequest: {
                reviewThreads: {
                  nodes: [{ isResolved: true }],
                  pageInfo: { hasNextPage: true, endCursor: `cur-${graphqlPages}` },
                },
              },
            },
          },
        }),
      };
    },
    waitMs: async () => {},
    stdout: (s) => truncOut.push(s),
    stderr: (s) => truncOut.push(s),
  });
  assert.equal(truncCode, 1, "hasNextPage=true past 20-page cap must fail closed");
  assert.equal(graphqlPages, 20);
  assert.match(JSON.parse(truncOut[0]).reason, /review_threads_truncated/);
});
