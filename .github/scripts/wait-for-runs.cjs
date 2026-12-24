"use strict";

/**
 * Wait until the workflows a release depends on have finished for one exact commit.
 *
 * The release job used to read their conclusions once, so a dispatch right after the merge
 * always failed. This waits while a run is queued or in progress, or not created yet for a
 * short grace period. Any conclusion other than "success", a run that never appears, a lasting
 * API failure and the timeout all exit 1, so nothing is published.
 *
 * Usage (GitHub Actions): node .github/scripts/wait-for-runs.cjs
 * Reads GITHUB_REPOSITORY, GITHUB_SHA, GH_TOKEN, GITHUB_API_URL; writes ci= and packed= to
 * GITHUB_OUTPUT.
 */

const fs = require("node:fs");

const REQUIRED = [
  { key: "ci", name: "CI", file: "ci.yml" },
  { key: "packed", name: "Packed install lifecycle", file: "packed-install.yml" },
];

const MINUTE = 60_000;
/** CI has taken 1h49m and packed install 44m. release.yml sets the job limit above timeoutMs. */
const DEFAULTS = { timeoutMs: 150 * MINUTE, graceMs: 10 * MINUTE, intervalMs: MINUTE, maxErrors: 5 };

/** Runs of one workflow file for one commit. Asking per file keeps daily scheduled runs on the
 *  same commit from pushing the required run off the first page. */
async function fetchRuns({ api, repo, sha, token, workflow, fetchImpl = fetch }) {
  const res = await fetchImpl(`${api}/repos/${repo}/actions/workflows/${workflow.file}/runs?head_sha=${sha}&per_page=100`, {
    headers: { accept: "application/vnd.github+json", authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${workflow.file}`);
  return (await res.json()).workflow_runs.filter((run) => run.head_sha === sha);
}

/** The newest run decides, as before: an older pass cannot vouch for a newer attempt. Runs of a
 *  pull request are left out: they test a merge with its base branch, not this commit alone. */
function newest(runs) {
  return runs.filter((run) => run.event !== "pull_request").reduce((best, run) => (!best || run.created_at > best.created_at ? run : best), null);
}

/** A finished run reports its conclusion, an unfinished one its status, a missing one "none". */
function describeRun(run) {
  if (!run) return "none";
  return run.status === "completed" ? run.conclusion || "unknown" : run.status;
}

async function waitForRuns({ sha, load, log, now = Date.now, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), ...overrides }) {
  const { timeoutMs, graceMs, intervalMs, maxErrors } = { ...DEFAULTS, ...overrides };
  const start = now();
  const conclusions = Object.fromEntries(REQUIRED.map(({ key }) => [key, "none"]));
  let errors = 0;
  for (;;) {
    let runs = null;
    let problem = "";
    try {
      runs = await Promise.all(REQUIRED.map(async (workflow) => newest(await load(workflow))));
      errors = 0;
    } catch (err) {
      errors++;
      problem = err.message;
    }
    const elapsed = now() - start;
    const say = (line) => log(`[${Math.floor(elapsed / MINUTE)}m] ${line}`);
    const stop = (reason) => ({ ok: false, conclusions, reason });

    if (!runs) {
      say(`could not read the runs (${errors}/${maxErrors}): ${problem}`);
      if (errors >= maxErrors) return stop(`the GitHub API failed ${errors} times in a row: ${problem}`);
    } else {
      REQUIRED.forEach(({ key }, i) => { conclusions[key] = describeRun(runs[i]); });
      say(REQUIRED.map(({ key, name }, i) => `${name}: ${conclusions[key]}${runs[i] ? ` ${runs[i].html_url}` : ""}`).join(" | "));
      const failed = REQUIRED.filter(({ key }, i) => runs[i]?.status === "completed" && conclusions[key] !== "success");
      if (failed.length) return stop(failed.map(({ key, name }) => `${name} finished as ${conclusions[key]}`).join(", "));
      if (REQUIRED.every(({ key }) => conclusions[key] === "success")) return { ok: true, conclusions, reason: "" };
      const missing = REQUIRED.filter((_, i) => !runs[i]);
      if (missing.length && elapsed >= graceMs) {
        return stop(`no ${missing.map(({ name }) => name).join(" or ")} run exists for ${sha} after ${graceMs / MINUTE} minutes`);
      }
    }
    if (elapsed >= timeoutMs) return stop(`still not finished after ${timeoutMs / MINUTE} minutes`);
    await sleep(Math.min(intervalMs, timeoutMs - elapsed));
  }
}

async function main() {
  const { GITHUB_REPOSITORY: repo, GITHUB_SHA: sha, GH_TOKEN: token, GITHUB_OUTPUT: output, GITHUB_API_URL: api = "https://api.github.com" } = process.env;
  if (!repo || !sha || !token) throw new Error("GITHUB_REPOSITORY, GITHUB_SHA and GH_TOKEN are required");
  console.log(`waiting for ${REQUIRED.map(({ name }) => name).join(" and ")} on ${sha}, at most ${DEFAULTS.timeoutMs / MINUTE} minutes`);
  const result = await waitForRuns({ sha, log: console.log, load: (workflow) => fetchRuns({ api, repo, sha, token, workflow }) });
  if (output) fs.appendFileSync(output, REQUIRED.map(({ key }) => `${key}=${result.conclusions[key]}\n`).join(""));
  if (!result.ok) {
    console.log(`::error::${result.reason}. Nothing was published. Fix or rerun the workflow, then dispatch the release again.`);
    process.exitCode = 1;
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.log(`::error::${err.message}`);
    process.exitCode = 1;
  });
}

module.exports = { REQUIRED, DEFAULTS, fetchRuns, waitForRuns };
