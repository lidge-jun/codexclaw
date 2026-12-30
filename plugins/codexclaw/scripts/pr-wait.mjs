#!/usr/bin/env node
// Zero-dependency PR wait lever (`cxc pr-wait`) with head-SHA binding, stability checks, and merge-state verification.
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const GH_FIELDS = "headRefOid,mergeable,mergeStateStatus,reviewDecision,statusCheckRollup,state,baseRefName,isDraft,url";
const UNTIL_MODES = new Set(["green", "ready", "any-change"]);
const PR_REF_RE = /^(?:\d+|https?:\/\/\S+\/pull\/\d+(?:[/?#].*)?)$/i;
const REPO_REF_RE = /^[^/\s]+\/[^/\s]+$/;
const HEAD_SHA_RE = /^[0-9a-f]{7,40}$/i;
const PASSED_CONCLUSIONS = new Set(["SUCCESS", "NEUTRAL", "SKIPPED"]);
const PENDING_STATES = new Set(["", "PENDING", "EXPECTED"]);
const BLOCKING_MERGE_STATES = new Set(["BEHIND", "BLOCKED", "UNSTABLE", "UNKNOWN"]);
const TRANSIENT_ERROR_RE = /\b(?:HTTP\s*(?:429|502|503|504)|status\s*(?:code\s*)?(?:429|502|503|504)|ECONNRESET|ETIMEDOUT|EAI_AGAIN|Bad Gateway|Service Unavailable|Gateway Timeout|Too Many Requests|TLS handshake timeout)\b/i;
const MAX_THREAD_PAGES = 20;
const THREADS_QUERY = "query($owner:String!,$repo:String!,$number:Int!,$cursor:String){repository(owner:$owner,name:$repo){pullRequest(number:$number){reviewThreads(first:100,after:$cursor){nodes{isResolved}pageInfo{hasNextPage endCursor}}}}}";

const HELP = [
  "Usage: cxc pr-wait <pr-number-or-url> [options]",
  "",
  "Wait for a GitHub pull request to reach a target state using `gh pr view`.",
  "",
  "Options:",
  "  --until <mode>      Target state: green (default), ready, or any-change",
  "  --head <sha>        Require PR headRefOid to match this SHA or prefix (fail on drift)",
  "  --repo <owner/repo> Target repository passed to gh (-R)",
  "  --allow-no-checks   Allow empty statusCheckRollup to pass green/ready",
  "  --stable <n>        Consecutive matching green/ready polls required (default: 2; 1 when --timeout 0)",
  "  --max-errors <n>    Max consecutive transient gh errors before failing (default: 3)",
  "  --interval <sec>    Poll interval in seconds (default: 15)",
  "  --timeout <sec>     Maximum wait time in seconds (default: 900; 0 = single check)",
  "  --json              Emit machine-readable JSON result",
  "  --help, -h          Print this usage and change nothing",
].join("\n");

export function summarizeChecks(rollup) {
  const items = Array.isArray(rollup) ? rollup : [];
  let passed = 0;
  let pending = 0;
  let failed = 0;
  const failedNames = [];
  const pendingNames = [];
  for (const item of items) {
    const name = String(item?.name ?? item?.context ?? "unnamed-check");
    if (item && (item.status !== undefined || item.conclusion !== undefined)) {
      const status = String(item.status ?? "").toUpperCase();
      const conclusion = String(item.conclusion ?? "").toUpperCase();
      if (status !== "COMPLETED") {
        pending += 1;
        pendingNames.push(name);
      } else if (PASSED_CONCLUSIONS.has(conclusion)) {
        passed += 1;
      } else {
        failed += 1;
        failedNames.push(name);
      }
    } else {
      const state = String(item?.state ?? "").toUpperCase();
      if (state === "SUCCESS") passed += 1;
      else if (PENDING_STATES.has(state)) {
        pending += 1;
        pendingNames.push(name);
      } else {
        failed += 1;
        failedNames.push(name);
      }
    }
  }
  return { total: items.length, passed, pending, failed, failedNames, pendingNames };
}

function normalizeUnresolved(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.trunc(value) : 0;
}

export function prStateFingerprint(snapshot, unresolvedOverride) {
  const rollup = Array.isArray(snapshot?.statusCheckRollup) ? snapshot.statusCheckRollup : [];
  const checks = rollup
    .map((item) => [
      String(item?.name ?? item?.context ?? ""),
      String(item?.status ?? "").toUpperCase(),
      String(item?.conclusion ?? "").toUpperCase(),
      String(item?.state ?? "").toUpperCase(),
    ].join(":"))
    .sort();
  return JSON.stringify({
    headRefOid: String(snapshot?.headRefOid ?? ""),
    state: String(snapshot?.state ?? "").toUpperCase(),
    isDraft: Boolean(snapshot?.isDraft),
    mergeable: String(snapshot?.mergeable ?? "").toUpperCase(),
    mergeStateStatus: String(snapshot?.mergeStateStatus ?? "").toUpperCase(),
    reviewDecision: String(snapshot?.reviewDecision ?? "").toUpperCase(),
    baseRefName: String(snapshot?.baseRefName ?? ""),
    unresolvedThreads: normalizeUnresolved(unresolvedOverride ?? snapshot?.unresolvedThreads),
    checks,
  });
}

function fastFailReady(base, isDraft, mergeable, mergeStateStatus) {
  if (isDraft) return null;
  if (mergeable === "CONFLICTING") return { ...base, status: "fail", code: 1, reason: "merge_conflict: PR has merge conflicts" };
  if (mergeStateStatus === "DIRTY") return { ...base, status: "fail", code: 1, reason: "merge_state_dirty: mergeStateStatus is DIRTY" };
  return null;
}

function evaluateReady(base, isDraft, mergeable, mergeStateStatus, reviewDecision, unresolvedThreads) {
  if (isDraft) return { ...base, status: "wait", code: 0, reason: "pr_draft: PR is still a draft" };
  const conflict = fastFailReady(base, isDraft, mergeable, mergeStateStatus);
  if (conflict) return conflict;
  if (reviewDecision === "CHANGES_REQUESTED") return { ...base, status: "fail", code: 1, reason: "changes_requested: reviewer requested changes" };
  if (mergeable !== "MERGEABLE") return { ...base, status: "wait", code: 0, reason: "mergeable_unknown: awaiting GitHub mergeability check" };
  if (BLOCKING_MERGE_STATES.has(mergeStateStatus)) {
    return { ...base, status: "wait", code: 0, reason: `merge_state_${mergeStateStatus.toLowerCase()}: mergeStateStatus is ${mergeStateStatus}` };
  }
  if (reviewDecision === "REVIEW_REQUIRED") return { ...base, status: "wait", code: 0, reason: "review_required: awaiting approving review" };
  if (unresolvedThreads > 0) {
    return { ...base, status: "wait", code: 0, reason: `unresolved_threads: ${unresolvedThreads} unresolved review thread(s)` };
  }
  return { ...base, status: "done", code: 0, reason: "pr_ready" };
}

export function evaluatePrState(snapshot, opts = {}) {
  const until = opts.until ?? "green";
  const expectedHead = opts.expectedHead ?? null;
  const baselineFingerprint = opts.baselineFingerprint ?? null;
  const allowNoChecks = Boolean(opts.allowNoChecks);
  const headRefOid = String(snapshot?.headRefOid ?? "");
  const state = String(snapshot?.state ?? "").toUpperCase();
  const mergeable = String(snapshot?.mergeable ?? "").toUpperCase();
  const mergeStateStatus = String(snapshot?.mergeStateStatus ?? "").toUpperCase();
  const reviewDecision = String(snapshot?.reviewDecision ?? "").toUpperCase();
  const isDraft = Boolean(snapshot?.isDraft);
  const baseRefName = String(snapshot?.baseRefName ?? "");
  const unresolvedThreads = normalizeUnresolved(opts.unresolvedThreads ?? snapshot?.unresolvedThreads);
  const checks = summarizeChecks(snapshot?.statusCheckRollup);
  const fingerprint = prStateFingerprint(snapshot, unresolvedThreads);
  const base = { headRefOid, state, mergeable, mergeStateStatus, reviewDecision, isDraft, baseRefName, unresolvedThreads, checks, fingerprint };

  if (expectedHead && !(headRefOid && headRefOid.toLowerCase().startsWith(expectedHead.toLowerCase()))) {
    return { ...base, status: "fail", code: 2, reason: `head_mismatch: expected ${expectedHead}, got ${headRefOid || "none"}` };
  }
  if (until === "any-change") {
    if (baselineFingerprint && fingerprint !== baselineFingerprint) return { ...base, status: "done", code: 0, reason: "state_changed" };
    if (!baselineFingerprint && state !== "OPEN") return { ...base, status: "fail", code: 1, reason: `pr_${state.toLowerCase() || "unknown"}: PR is ${state || "unknown"}, not OPEN` };
    return { ...base, status: "wait", code: 0, reason: "awaiting_change" };
  }
  if (state !== "OPEN") {
    return { ...base, status: "fail", code: 1, reason: `pr_${state.toLowerCase() || "unknown"}: PR is ${state || "unknown"}, not OPEN` };
  }
  const conflict = until === "ready" ? fastFailReady(base, isDraft, mergeable, mergeStateStatus) : null;
  if (conflict) return conflict;
  if (checks.failed > 0) return { ...base, status: "fail", code: 1, reason: `checks_failed: ${checks.failedNames.join(", ")}` };
  if (checks.pending > 0) {
    return { ...base, status: "wait", code: 0, reason: `checks_pending: ${checks.pending} remaining (${checks.pendingNames.slice(0, 3).join(", ")})` };
  }
  if (checks.total === 0 && !allowNoChecks) {
    return { ...base, status: "wait", checkState: "pending", code: 0, reason: "no_checks_yet" };
  }
  if (until === "ready") return evaluateReady(base, isDraft, mergeable, mergeStateStatus, reviewDecision, unresolvedThreads);
  return { ...base, status: "done", code: 0, reason: checks.total > 0 ? "checks_green" : "no_checks_allowed" };
}

function parseNumber(raw, flag, { allowZero = false, integer = false } = {}) {
  const n = Number(raw);
  const ok = Number.isFinite(n) && (allowZero ? n >= 0 : n > 0) && (!integer || Number.isInteger(n));
  const kind = `${allowZero ? "non-negative" : "positive"} ${integer ? "integer" : "number"}`;
  return ok ? { ok: true, value: n } : { ok: false, error: `${flag} expects a ${kind}` };
}

export function parsePrWaitArgs(argv) {
  if (argv.includes("--help") || argv.includes("-h") || argv[0] === "help") return { help: true };
  const opts = { help: false, pr: "", until: "green", head: null, repo: null, allowNoChecks: false, stable: 2, maxErrors: 3, interval: 15, timeout: 900, json: false };
  let stableExplicit = false;

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") opts.json = true;
    else if (a === "--allow-no-checks") opts.allowNoChecks = true;
    else if (a === "--until") {
      const val = argv[++i];
      if (!val || !UNTIL_MODES.has(val)) return { error: `--until expects green, ready, or any-change (got '${val ?? ""}')` };
      opts.until = val;
    } else if (a === "--head") {
      const val = argv[++i];
      if (!val || !HEAD_SHA_RE.test(val)) return { error: `--head expects a 7-40 char hex SHA (got '${val ?? ""}')` };
      opts.head = val;
    } else if (a === "--repo") {
      const val = argv[++i];
      if (!val || !REPO_REF_RE.test(val)) return { error: `--repo expects owner/repo (got '${val ?? ""}')` };
      opts.repo = val;
    } else if (a === "--stable") {
      const parsed = parseNumber(argv[++i], "--stable", { integer: true });
      if (!parsed.ok) return { error: parsed.error };
      opts.stable = parsed.value;
      stableExplicit = true;
    } else if (a === "--max-errors") {
      const parsed = parseNumber(argv[++i], "--max-errors", { integer: true });
      if (!parsed.ok) return { error: parsed.error };
      opts.maxErrors = parsed.value;
    } else if (a === "--interval") {
      const parsed = parseNumber(argv[++i], "--interval");
      if (!parsed.ok) return { error: parsed.error };
      opts.interval = parsed.value;
    } else if (a === "--timeout") {
      const parsed = parseNumber(argv[++i], "--timeout", { allowZero: true });
      if (!parsed.ok) return { error: parsed.error };
      opts.timeout = parsed.value;
    } else if (a.startsWith("-")) {
      return { error: `unknown flag '${a}'` };
    } else if (opts.pr === "") {
      if (!PR_REF_RE.test(a)) return { error: `invalid PR reference '${a}' (expected number or PR URL)` };
      opts.pr = a;
    } else {
      return { error: `unexpected argument '${a}'` };
    }
  }
  if (opts.timeout === 0 && !stableExplicit) opts.stable = 1;
  return opts.pr ? opts : { error: "missing <pr-number-or-url>" };
}

function parseRepoAndPr(url, repoFlag, prRef) {
  const fromUrl = /^https?:\/\/[^/]+\/([^/]+)\/([^/]+)\/pull\/(\d+)/i.exec(String(url ?? ""));
  if (fromUrl) return { owner: fromUrl[1], repo: fromUrl[2], number: Number(fromUrl[3]) };
  if (repoFlag && /^\d+$/.test(prRef)) {
    const [owner, repo] = repoFlag.split("/");
    return { owner, repo, number: Number(prRef) };
  }
  return null;
}

function fetchUnresolvedThreads(owner, repo, number, spawn = spawnSync, maxPages = MAX_THREAD_PAGES) {
  let cursor = null;
  let unresolved = 0;
  for (let page = 0; page < maxPages; page++) {
    const args = ["api", "graphql", "-f", `query=${THREADS_QUERY}`, "-F", `owner=${owner}`, "-F", `repo=${repo}`, "-F", `number=${number}`];
    if (cursor) args.push("-f", `cursor=${cursor}`);
    const res = spawn("gh", args, { encoding: "utf8" });
    if (res.error) return { ok: false, error: `gh api graphql failed: ${res.error.message}` };
    if (res.status !== 0) return { ok: false, error: `gh api graphql exited ${res.status}: ${(res.stderr || res.stdout || "").trim()}` };
    let data;
    try { data = JSON.parse(res.stdout); } catch (err) {
      return { ok: false, error: `gh api graphql returned invalid JSON: ${err instanceof Error ? err.message : String(err)}` };
    }
    const threads = data?.data?.repository?.pullRequest?.reviewThreads;
    if (!threads || typeof threads !== "object" || !Array.isArray(threads.nodes) || typeof threads.pageInfo?.hasNextPage !== "boolean") {
      return { ok: false, error: "review_threads_malformed: expected reviewThreads.nodes array and boolean pageInfo.hasNextPage" };
    }
    for (const node of threads.nodes) {
      if (node && !node.isResolved) unresolved += 1;
    }
    if (!threads.pageInfo.hasNextPage) return { ok: true, count: unresolved };
    if (!threads.pageInfo.endCursor) return { ok: false, error: "review_threads_truncated: GraphQL hasNextPage=true without endCursor" };
    cursor = threads.pageInfo.endCursor;
  }
  return { ok: false, error: `review_threads_truncated: exceeded ${maxPages} GraphQL pages with hasNextPage=true` };
}

function fetchPrSnapshot(pr, opts = {}) {
  const spawn = opts.spawn ?? spawnSync;
  const args = ["pr", "view", pr, "--json", GH_FIELDS];
  if (opts.repo) args.push("-R", opts.repo);
  const res = spawn("gh", args, { encoding: "utf8" });
  if (res.error) {
    const hint = res.error.code === "ENOENT" ? "gh CLI was not found on PATH" : res.error.message;
    return { ok: false, error: `gh pr view failed: ${hint}` };
  }
  if (res.status !== 0) {
    return { ok: false, error: `gh pr view exited ${res.status}: ${(res.stderr || res.stdout || "").trim()}` };
  }
  let snapshot;
  try { snapshot = JSON.parse(res.stdout); } catch (err) {
    return { ok: false, error: `gh pr view returned invalid JSON: ${err instanceof Error ? err.message : String(err)}` };
  }
  if (opts.checkThreads) {
    const target = parseRepoAndPr(snapshot.url, opts.repo, pr);
    if (!target) return { ok: false, error: "unable to determine owner/repo/number for reviewThreads check" };
    const threads = fetchUnresolvedThreads(target.owner, target.repo, target.number, spawn, opts.maxPages ?? MAX_THREAD_PAGES);
    if (!threads.ok) return threads;
    snapshot.unresolvedThreads = threads.count;
  }
  return { ok: true, snapshot };
}

function transientBackoffMs(error, consecutiveErrors, maxErrors, intervalSec, remainingMs) {
  if (!TRANSIENT_ERROR_RE.test(String(error ?? "")) || consecutiveErrors >= maxErrors || remainingMs <= 0) return null;
  return Math.min(1000 * (2 ** (consecutiveErrors - 1)), intervalSec * 1000, remainingMs);
}

function formatOutcome(pr, result) {
  const sha = result.headRefOid ? result.headRefOid.slice(0, 12) : "unknown";
  const c = result.checks;
  return `[cxc pr-wait] ${result.status.toUpperCase()} pr=${pr} head=${sha} state=${result.state} checks=${c.passed}/${c.total} (pending=${c.pending}, failed=${c.failed}) — ${result.reason}`;
}

function emitResult(parsed, out, errOut, ok, payload) {
  if (parsed.json) out(JSON.stringify({ ok, pr: parsed.pr, until: parsed.until, ...payload }, null, 2));
  else (ok ? out : errOut)(formatOutcome(parsed.pr, payload));
}

export async function runPrWaitCli(argv = process.argv.slice(2), deps = {}) {
  const parsed = parsePrWaitArgs(argv);
  const out = deps.stdout ?? ((s) => console.log(s));
  const errOut = deps.stderr ?? ((s) => console.error(s));
  if (parsed.help) { out(HELP); return 0; }
  if (parsed.error) { errOut(`cxc pr-wait: ${parsed.error}\n${HELP}`); return 1; }

  const fetchSnap = deps.fetchSnapshot ?? ((pr, o) => fetchPrSnapshot(pr, { ...o, spawn: deps.spawn, maxPages: deps.maxPages }));
  const now = deps.now ?? (() => Date.now());
  const waitMs = deps.waitMs ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const deadline = now() + parsed.timeout * 1000;
  let expectedHead = parsed.head;
  let baselineFingerprint = null;
  let stableHits = 0;
  let stableFingerprint = null;
  let consecutiveErrors = 0;

  for (;;) {
    const fetched = await fetchSnap(parsed.pr, { repo: parsed.repo, checkThreads: parsed.until === "ready" });
    if (!fetched.ok) {
      consecutiveErrors += 1;
      const delay = transientBackoffMs(fetched.error, consecutiveErrors, parsed.maxErrors, parsed.interval, deadline - now());
      if (delay !== null) {
        await waitMs(delay);
        continue;
      }
      if (parsed.json) out(JSON.stringify({ ok: false, pr: parsed.pr, status: "fail", reason: fetched.error }, null, 2));
      else errOut(`[cxc pr-wait] FAIL pr=${parsed.pr} — ${fetched.error}`);
      return 1;
    }
    consecutiveErrors = 0;
    const evaluated = evaluatePrState(fetched.snapshot, {
      until: parsed.until,
      expectedHead,
      baselineFingerprint,
      allowNoChecks: parsed.allowNoChecks,
    });
    if (expectedHead === null && parsed.until !== "any-change" && evaluated.headRefOid) expectedHead = evaluated.headRefOid;
    if (baselineFingerprint === null && parsed.until === "any-change") baselineFingerprint = evaluated.fingerprint;

    if (evaluated.status === "fail") {
      emitResult(parsed, out, errOut, false, evaluated);
      return evaluated.code || 1;
    }
    if (evaluated.status === "done") {
      if (parsed.until === "any-change") {
        emitResult(parsed, out, errOut, true, evaluated);
        return 0;
      }
      stableHits = stableFingerprint === evaluated.fingerprint ? stableHits + 1 : 1;
      stableFingerprint = evaluated.fingerprint;
      if (stableHits >= parsed.stable) {
        emitResult(parsed, out, errOut, true, { ...evaluated, stablePolls: stableHits });
        return 0;
      }
    } else {
      stableHits = 0;
      stableFingerprint = null;
    }

    const remaining = deadline - now();
    if (remaining <= 0) {
      const waitReason = evaluated.status === "done"
        ? `awaiting_stability: ${stableHits}/${parsed.stable} consecutive matching polls`
        : evaluated.reason;
      emitResult(parsed, out, errOut, false, { ...evaluated, status: "timeout", reason: `timeout after ${parsed.timeout}s (${waitReason})` });
      return 1;
    }
    await waitMs(Math.min(parsed.interval * 1000, remaining));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  process.exit(await runPrWaitCli());
}
