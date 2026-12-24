"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { REQUIRED, DEFAULTS, fetchRuns, waitForRuns } = require("./wait-for-runs.cjs");

const SHA = "a".repeat(40);
const { scenarios } = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures", "wait-for-runs.json"), "utf8"));
const toRun = ([status, conclusion, created_at = "2026-01-01T00:00:00Z", event = "push"], id) => ({ id, status, conclusion, created_at, event, head_sha: SHA, html_url: "https://example.test/" + id });

/** Replay a scenario against a fake clock. */
async function replay(scenario) {
  let clock = 0;
  let polls = 0;
  const lines = [];
  const result = await waitForRuns({
    sha: SHA,
    now: () => clock,
    sleep: async (ms) => { clock += ms; },
    log: (line) => lines.push(line),
    load: async (workflow) => {
      if (workflow.key === REQUIRED[0].key) polls++;
      const poll = scenario.polls[Math.min(polls, scenario.polls.length) - 1];
      if (poll.error) throw new Error(poll.error);
      return poll[workflow.key].map(toRun);
    },
  });
  return { result, polls, lines, clock };
}

describe("wait-for-runs", () => {
  for (const scenario of scenarios) {
    it(scenario.name, async () => {
      const { result, polls, lines, clock } = await replay(scenario);
      const { ok, ci, packed } = scenario.expect;
      assert.deepEqual({ ok: result.ok, ...result.conclusions }, { ok, ci, packed }, lines.join("\n"));
      assert.equal(polls, scenario.expect.polls);
      assert.ok(clock <= DEFAULTS.timeoutMs);
      assert.equal(Boolean(result.reason), !ok, "a refusal says why");
      assert.ok(lines.length >= polls && lines.every((line) => /^\[\d+m\] /.test(line)), lines.join("\n"));
    });
  }

  it("asks for this workflow on this SHA and drops runs of any other commit", async () => {
    const calls = [];
    const fetchImpl = async (url, options) => {
      calls.push([url, options]);
      return { ok: true, json: async () => ({ workflow_runs: [toRun(["completed", "success"], 1), { ...toRun(["completed", "success"], 2), head_sha: "b".repeat(40) }] }) };
    };
    const runs = await fetchRuns({ api: "https://api.test", repo: "o/r", sha: SHA, token: "t", workflow: REQUIRED[0], fetchImpl });
    assert.deepEqual(runs.map((r) => r.id), [1]);
    assert.equal(calls[0][0], `https://api.test/repos/o/r/actions/workflows/ci.yml/runs?head_sha=${SHA}&per_page=100`);
    assert.equal(calls[0][1].headers.authorization, "Bearer t");
    await assert.rejects(fetchRuns({ api: "x", repo: "o/r", sha: SHA, token: "t", workflow: REQUIRED[0], fetchImpl: async () => ({ ok: false, status: 503 }) }), /HTTP 503/);
  });

  it("release.yml runs the script inside a job that outlasts the wait", () => {
    const workflows = path.join(__dirname, "..", "workflows");
    const release = fs.readFileSync(path.join(workflows, "release.yml"), "utf8");
    assert.match(release, /id: exacthead\n[^]*?run: node \.github\/scripts\/wait-for-runs\.cjs\n/);
    const job = Number(/^    timeout-minutes: (\d+)$/m.exec(release)[1]);
    assert.ok(job * 60_000 >= DEFAULTS.timeoutMs + 60 * 60_000, "an hour left for the other steps");
    assert.ok(job <= 360, "GitHub-hosted job limit");
    for (const { file } of REQUIRED) assert.ok(fs.existsSync(path.join(workflows, file)), file);
  });
});
