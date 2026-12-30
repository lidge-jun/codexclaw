import { test } from "node:test";
import assert from "node:assert/strict";
import { rmSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildGoalplan, goalplanDir, readGoalplan, writeGoalplan, type Goalplan } from "../src/goalplan.ts";
import { applySteeringBatch, type SteerResult } from "../src/steering.ts";
import { type GoalplanCliArgs, parseGoalplanCliArgs, runGoalplanCli } from "../src/goalplan-cli.ts";
import { execFileSync } from "node:child_process";
import { defaultState, readState, writeState } from "../src/state.ts";

process.env.CODEXCLAW_CXC = "cxc";

const expectedTaskFields = [
  { id: "t-1", dependsOn: [], outcome: "first task verified" },
  { id: "t-2", dependsOn: ["t-1"], outcome: "second task verified" },
];

function taskFields(plan: { workPhases: Array<{ tasks: Array<{
  id: string;
  dependsOn?: string[];
  outcome?: string;
}> }> }) {
  return plan.workPhases[0].tasks.map(({ id, dependsOn, outcome }) => ({ id, dependsOn, outcome }));
}

const OBJECTIVE = "steering fixture";
const SLUG = buildGoalplan({ objective: OBJECTIVE }).slug;

function batch(over: Record<string, unknown> = {}) {
  return {
    idempotencyKey: "k1",
    rationale: "the scope shifted after the audit",
    evidence: "devlog/_plan/x/090.md:12",
    ops: [{ kind: "annotate", note: "narrowed to the parser" }],
    ...over,
  };
}

function workspace(): string {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-steer-"));
  writeGoalplan(cwd, buildGoalplan({ objective: OBJECTIVE }));
  return cwd;
}

function applied(r: SteerResult): Extract<SteerResult, { kind: "applied" }> {
  assert.equal(r.kind, "applied", `expected applied, got ${r.kind}: ${"reason" in r ? r.reason : ""}`);
  return r as Extract<SteerResult, { kind: "applied" }>;
}

function ledgerText(cwd: string): string {
  const path = join(goalplanDir(cwd, SLUG), "ledger.jsonl");
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

test("a valid batch applies once, records the entry and one ledger line", () => {
  const cwd = workspace();
  const r = applied(applySteeringBatch(cwd, SLUG, batch(), { now: () => "2026-03-03T00:00:00.000Z" }));
  assert.equal(r.entry.idempotencyKey, "k1");
  assert.equal(r.entry.appliedAt, "2026-03-03T00:00:00.000Z");
  assert.match(r.entry.summary, /1 op\(s\): annotate/);

  const stored = readGoalplan(cwd, SLUG);
  assert.equal(stored?.steeringLog?.length, 1);
  assert.equal((ledgerText(cwd).match(/"event":"steered"/g) ?? []).length, 1);
});

test("re-running the same key is a no-op that writes nothing", () => {
  const cwd = workspace();
  applySteeringBatch(cwd, SLUG, batch());
  const before = ledgerText(cwd);
  const again = applySteeringBatch(cwd, SLUG, batch({ rationale: "different words, same key" }));
  assert.equal(again.kind, "duplicate");
  assert.equal(readGoalplan(cwd, SLUG)?.steeringLog?.length, 1);
  assert.equal(ledgerText(cwd), before, "no second ledger line");
});

test("rationale, evidence and idempotencyKey are all required", () => {
  for (const key of ["idempotencyKey", "rationale", "evidence"]) {
    const cwd = workspace();
    const bad = batch({ [key]: "" });
    const r = applySteeringBatch(cwd, SLUG, bad);
    assert.equal(r.kind, "rejected", key);
    assert.match((r as { reason: string }).reason, new RegExp(key));
    assert.equal(readGoalplan(cwd, SLUG)?.steeringLog, undefined, `${key}: nothing written`);
  }
});

test("one invalid op rejects the whole batch", () => {
  const cwd = workspace();
  const r = applySteeringBatch(
    cwd,
    SLUG,
    batch({
      ops: [
        { kind: "annotate", note: "fine" },
        { kind: "annotate", note: "also fine" },
        { kind: "annotate" },
      ],
    }),
  );
  assert.equal(r.kind, "rejected");
  assert.match((r as { reason: string }).reason, /ops\[2\]/);
  assert.equal(readGoalplan(cwd, SLUG)?.steeringLog, undefined);
});

test("a weakening op kind is rejected with the supported set named", () => {
  const cwd = workspace();
  const r = applySteeringBatch(cwd, SLUG, batch({ ops: [{ kind: "retitle_work_phase", note: "x" }] }));
  assert.equal(r.kind, "rejected");
  assert.match((r as { reason: string }).reason, /use "annotate", "add-criterion", or "add-work-phase"/);
});

test("add-criterion appends a criterion and is idempotent on resubmission", () => {
  const cwd = workspace();
  const r1 = applySteeringBatch(cwd, SLUG, {
    idempotencyKey: "k-add-crit",
    rationale: "test",
    evidence: "new gate",
    ops: [{ kind: "add-criterion", scenario: "dual-platform suite green", surface: "logic", expectedEvidence: "receipts" }],
  });
  assert.equal(r1.kind, "applied");
  const plan = readGoalplan(cwd, SLUG);
  const added = plan?.criteria.find((c) => c.scenario === "dual-platform suite green");
  assert.ok(added, "criterion registered");
  assert.equal(added?.status, "open");
  assert.equal(added?.surface, "logic");
  const r2 = applySteeringBatch(cwd, SLUG, {
    idempotencyKey: "k-add-crit",
    rationale: "test",
    evidence: "new gate",
    ops: [{ kind: "add-criterion", scenario: "dual-platform suite green" }],
  });
  assert.equal(r2.kind, "duplicate");
});

test("add-work-phase appends a pending phase; duplicate id is rejected", () => {
  const cwd = workspace();
  const r1 = applySteeringBatch(cwd, SLUG, {
    idempotencyKey: "k-add-wp",
    rationale: "test",
    evidence: "scope growth",
    ops: [{ kind: "add-work-phase", id: "wp99-new", title: "Newly scoped work" }],
  });
  assert.equal(r1.kind, "applied");
  const wp = readGoalplan(cwd, SLUG)?.workPhases.find((w) => w.id === "wp99-new");
  assert.ok(wp, "work phase registered");
  assert.equal(wp?.status, "pending");
  const r2 = applySteeringBatch(cwd, SLUG, {
    idempotencyKey: "k-add-wp-2",
    rationale: "test",
    evidence: "same id again",
    ops: [{ kind: "add-work-phase", id: "wp99-new", title: "Duplicate" }],
  });
  assert.equal(r2.kind, "rejected");
  assert.match((r2 as { reason: string }).reason, /already in this plan/);
});

test("an empty ops array is rejected", () => {
  const cwd = workspace();
  const r = applySteeringBatch(cwd, SLUG, batch({ ops: [] }));
  assert.equal(r.kind, "rejected");
  assert.match((r as { reason: string }).reason, /non-empty array/);
});

test("a held common lock blocks the batch and preserves plan and ledger bytes", () => {
  const cwd = workspace();
  const lock = join(goalplanDir(cwd, SLUG), ".goalplan.lock");
  mkdirSync(lock, { recursive: false });
  writeFileSync(
    join(lock, "owner.json"),
    `${JSON.stringify({ pid: 4242, acquiredAt: "2026-08-29T00:00:00.000Z" })}\n`,
  );
  const planPath = join(goalplanDir(cwd, SLUG), "goalplan.json");
  const beforePlan = readFileSync(planPath, "utf8");
  const beforeLedger = ledgerText(cwd);

  const result = applySteeringBatch(cwd, SLUG, batch(), {
    lock: { retryDelaysMs: [], sleep: () => assert.fail("no sleep is configured") },
  });

  assert.equal(result.kind, "locked");
  assert.match(result.kind === "locked" ? result.reason : "", /4242/);
  assert.ok(result.reason.includes(lock));
  assert.match(result.reason, /After verifying no writer is active/);
  assert.equal(readFileSync(planPath, "utf8"), beforePlan);
  assert.equal(ledgerText(cwd), beforeLedger);
});

test("the common lock is released after an applied or rejected batch", () => {
  const cwd = workspace();
  const lock = join(goalplanDir(cwd, SLUG), ".goalplan.lock");

  const appliedResult = applySteeringBatch(cwd, SLUG, batch());
  assert.equal(appliedResult.kind, "applied");
  assert.equal(existsSync(lock), false);

  const rejectedResult = applySteeringBatch(
    cwd,
    SLUG,
    batch({ idempotencyKey: "k2", ops: [{ kind: "nope" }] }),
  );
  assert.equal(rejectedResult.kind, "rejected");
  assert.equal(existsSync(lock), false);
});

test("a failed ledger append still succeeds, with a warning and the entry intact", () => {
  const cwd = workspace();
  // A directory at the ledger path makes appendFileSync fail with EISDIR, which
  // lands after the goalplan commit. Removing write permission instead would
  // break writeGoalplan's temp file first and never reach this path.
  mkdirSync(join(goalplanDir(cwd, SLUG), "ledger.jsonl"), { recursive: true });
  const r = applySteeringBatch(cwd, SLUG, batch());
  const hit = applied(r);
  assert.ok(hit.warning, "a missing audit line must be reported");
  assert.match(hit.warning ?? "", /ledger/);
  assert.equal(readGoalplan(cwd, SLUG)?.steeringLog?.length, 1, "the commit still stands");
});

test("an unbound slug is refused before anything is touched", () => {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-steer-"));
  const r = applySteeringBatch(cwd, "no-such-plan", batch());
  assert.equal(r.kind, "rejected");
  assert.match((r as { reason: string }).reason, /no goalplan found/);
});

test("the ledger entry stays compact — no copy of the plan", () => {
  const cwd = workspace();
  applySteeringBatch(cwd, SLUG, batch());
  const line = ledgerText(cwd).trim().split("\n").at(-1) ?? "";
  assert.ok(line.length < 400, `ledger line is ${line.length} chars`);
  assert.equal(line.includes("workPhases"), false);
  assert.equal(line.includes("criteria"), false);
});

test("steeringLog survives a write/read round trip", () => {
  const cwd = workspace();
  applySteeringBatch(cwd, SLUG, batch());
  const back = readGoalplan(cwd, SLUG);
  assert.equal(back?.steeringLog?.[0]?.idempotencyKey, "k1");
  assert.equal(back?.steeringLog?.[0]?.evidence, "devlog/_plan/x/090.md:12");
});

test("a malformed steeringLog rejects the whole plan rather than dropping entries", () => {
  const cwd = workspace();
  applySteeringBatch(cwd, SLUG, batch());
  const file = join(goalplanDir(cwd, SLUG), "goalplan.json");
  const raw = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  delete (raw.steeringLog as Record<string, unknown>[])[0].evidence;
  writeFileSync(file, JSON.stringify(raw));
  // Dropping the entry would make the key look unapplied and let the batch run twice.
  assert.equal(readGoalplan(cwd, SLUG), null);
});

function cli(cwd: string, argv: string[]) {
  const parsed = parseGoalplanCliArgs(argv, cwd);
  assert.ok(!("error" in parsed), `parse failed: ${"error" in parsed ? parsed.error : ""}`);
  return runGoalplanCli(parsed as Exclude<typeof parsed, { error: string }>);
}

function boundWorkspace(session = "sess-1"): string {
  const cwd = workspace();
  writeState(cwd, { ...defaultState(session), slug: SLUG });
  return cwd;
}

test("cli: steer applies a batch passed inline", () => {
  const cwd = boundWorkspace();
  const r = cli(cwd, ["steer", "--session", "sess-1", "--batch-json", JSON.stringify(batch())]);
  assert.equal(r.code, 0, r.output);
  assert.match(r.output, /applied k1/);
  assert.equal(readGoalplan(cwd, SLUG)?.steeringLog?.length, 1);
});

test("cli: steer reads a batch from a file", () => {
  const cwd = boundWorkspace();
  const path = join(cwd, "batch.json");
  writeFileSync(path, JSON.stringify(batch()));
  const r = cli(cwd, ["steer", "--session", "sess-1", "--batch-json", path]);
  assert.equal(r.code, 0, r.output);
});

test("cli: a non-canonical session id is refused", () => {
  const cwd = boundWorkspace();
  const r = cli(cwd, ["steer", "--session", "a/b", "--batch-json", JSON.stringify(batch())]);
  assert.equal(r.code, 1);
  assert.match(r.output, /not a canonical session id/);
});

test("cli: a session with no bound goalplan says so", () => {
  const cwd = workspace();
  writeState(cwd, defaultState("sess-2"));
  const r = cli(cwd, ["steer", "--session", "sess-2", "--batch-json", JSON.stringify(batch())]);
  assert.equal(r.code, 1);
  assert.match(r.output, /no bound goalplan/);
});

test("cli: malformed batch JSON reports the parse error", () => {
  const cwd = boundWorkspace();
  const r = cli(cwd, ["steer", "--session", "sess-1", "--batch-json", "{not json"]);
  assert.equal(r.code, 1);
  assert.match(r.output, /not valid JSON/);
});

test("cli: steer requires both flags", () => {
  const cwd = boundWorkspace();
  assert.match(cli(cwd, ["steer", "--batch-json", "{}"]).output, /--session <id> is required/);
  assert.match(cli(cwd, ["steer", "--session", "sess-1"]).output, /--batch-json/);
});

test("add-work-phase stores dependencies and records one success event", () => {
  const cwd = workspace();
  const plan = readGoalplan(cwd, SLUG)!;
  plan.workPhases = [
    { id: "wp-a", title: "A", status: "done", tasks: [], criteriaIds: [] },
    { id: "wp-b", title: "B", status: "done", tasks: [], criteriaIds: [] },
  ];
  writeGoalplan(cwd, plan);
  const result = applySteeringBatch(cwd, SLUG, batch({
    idempotencyKey: "k-add-wp-deps",
    ops: [{ kind: "add-work-phase", id: "wp-c", title: "C", dependsOn: ["wp-a", "wp-b"] }],
  }));
  assert.equal(result.kind, "applied");
  assert.deepEqual(readGoalplan(cwd, SLUG)?.workPhases.at(-1)?.dependsOn, ["wp-a", "wp-b"]);
  const entries = ledgerText(cwd).trim().split("\n").filter(Boolean).map((line) => JSON.parse(line));
  assert.equal(entries.filter((entry) => entry.event === "dependency_registered").length, 1);
  assert.equal(entries.find((entry) => entry.event === "dependency_registered")?.detail,
    "wp-c dependsOn=wp-a,wp-b");
});

test("same-batch backward reference succeeds and forward reference is rejected as dangling", () => {
  const cwd = workspace();
  const valid = applySteeringBatch(cwd, SLUG, batch({
    idempotencyKey: "k-same-batch",
    ops: [
      { kind: "add-work-phase", id: "wp-a", title: "A", dependsOn: [] },
      { kind: "add-work-phase", id: "wp-b", title: "B", dependsOn: ["wp-a"] },
    ],
  }));
  assert.equal(valid.kind, "applied");
  const stored = readGoalplan(cwd, SLUG)!;
  assert.deepEqual(
    stored.workPhases.filter((wp) => wp.id === "wp-a" || wp.id === "wp-b").map((wp) => wp.id),
    ["wp-a", "wp-b"],
  );
  assert.deepEqual(stored.workPhases.find((wp) => wp.id === "wp-b")?.dependsOn, ["wp-a"]);
  assert.equal(stored.steeringLog?.at(-1)?.summary, "2 op(s): add-work-phase, add-work-phase");
  const beforePlan = readFileSync(join(goalplanDir(cwd, SLUG), "goalplan.json"), "utf8");
  const beforeLedger = ledgerText(cwd);
  const invalid = applySteeringBatch(cwd, SLUG, batch({
    idempotencyKey: "k-forward-dangling",
    ops: [
      { kind: "add-work-phase", id: "wp-x", title: "X", dependsOn: ["wp-y"] },
      { kind: "add-work-phase", id: "wp-y", title: "Y", dependsOn: ["wp-x"] },
    ],
  }));
  assert.equal(invalid.kind, "rejected");
  assert.equal(
    (invalid as { kind: "rejected"; reason: string }).reason,
    "work phase wp-x depends on unknown work phase 'wp-y'",
  );
  assert.equal(readFileSync(join(goalplanDir(cwd, SLUG), "goalplan.json"), "utf8"), beforePlan);
  assert.equal(ledgerText(cwd), beforeLedger);
});

test("duplicate dependencies are rejected before write", () => {
  const cwd = workspace();
  const beforePlan = readFileSync(join(goalplanDir(cwd, SLUG), "goalplan.json"), "utf8");
  const beforeLedger = ledgerText(cwd);
  const result = applySteeringBatch(cwd, SLUG, batch({
    idempotencyKey: "k-duplicate-deps",
    ops: [{ kind: "add-work-phase", id: "wp-c", title: "C", dependsOn: ["wp-a", "wp-a"] }],
  }));
  assert.equal(result.kind, "rejected");
  assert.equal((result as { kind: "rejected"; reason: string }).reason,
    "ops[0].dependsOn must not contain duplicate ids");
  assert.equal(readFileSync(join(goalplanDir(cwd, SLUG), "goalplan.json"), "utf8"), beforePlan);
  assert.equal(ledgerText(cwd), beforeLedger);
});

test("wp7 preservation: steering RMW keeps dependsOn and outcome", () => {
  const cwd = workspace();
  const seeded = readGoalplan(cwd, SLUG)!;
  seeded.schemaVersion = 3;
  seeded.workPhases = [{
    id: "wp-1", title: "first", status: "in_progress", criteriaIds: [],
    tasks: [
      { id: "t-1", title: "first", status: "done", dependsOn: [], outcome: "first task verified" },
      { id: "t-2", title: "second", status: "done", dependsOn: ["t-1"], outcome: "second task verified" },
    ],
  }];
  seeded.activeWorkPhaseId = "wp-1";
  writeGoalplan(cwd, seeded);

  const result = applySteeringBatch(cwd, SLUG, batch(), { now: () => "2026-08-29T00:00:00.000Z" });

  assert.equal(result.kind, "applied");
  const saved = readGoalplan(cwd, SLUG)!;
  assert.equal(saved.steeringLog?.length, 1);
  assert.deepEqual(taskFields(saved), expectedTaskFields);
});

test("add-criterion accepts the desktop surface and rejects an unknown one", () => {
  const cwd = workspace();
  const ok = applySteeringBatch(cwd, SLUG, {
    idempotencyKey: "k-desktop",
    rationale: "test",
    evidence: "native tray",
    ops: [{ kind: "add-criterion", scenario: "tray popup matrix", surface: "desktop" }],
  });
  assert.equal(ok.kind, "applied");
  assert.equal(readGoalplan(cwd, SLUG)?.criteria.find((c) => c.scenario === "tray popup matrix")?.surface, "desktop");
  const bad = applySteeringBatch(cwd, SLUG, {
    idempotencyKey: "k-native",
    rationale: "test",
    evidence: "unknown surface",
    ops: [{ kind: "add-criterion", scenario: "other", surface: "native" }],
  });
  assert.equal(bad.kind, "rejected");
  assert.match((bad as { reason: string }).reason, /"logic", "web", "tui", or "desktop"/);
});

test("steering preserves presented native only on desktop criteria", () => {
  const cwd = workspace();
  const accepted = applySteeringBatch(cwd, SLUG, {
    idempotencyKey: "k-presented",
    rationale: "test",
    evidence: "native screenshot",
    ops: [{ kind: "add-criterion", scenario: "native tray", surface: "desktop", presented: "native" }],
  });
  assert.equal(accepted.kind, "applied");
  assert.equal(readGoalplan(cwd, SLUG)?.criteria.find((c) => c.scenario === "native tray")?.presented, "native");
  for (const [key, surface, presented] of [["k-logic", "logic", "native"], ["k-unknown", "desktop", "web"]]) {
    const rejected = applySteeringBatch(cwd, SLUG, {
      idempotencyKey: key, rationale: "test", evidence: "invalid", ops: [{ kind: "add-criterion", scenario: key, surface, presented }],
    });
    assert.equal(rejected.kind, "rejected");
    assert.match((rejected as { reason: string }).reason, /presented/);
    assert.equal(readGoalplan(cwd, SLUG)?.criteria.some((c) => c.scenario === key), false);
  }
});

function withRepo(fn: (cwd: string) => void): void {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-criterion-link-"));
  const git = (...args: string[]) => execFileSync("git", args, { cwd, stdio: "ignore" });
  git("init", "-q");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  writeFileSync(join(cwd, "README.md"), "fixture\n");
  git("add", "README.md");
  git("commit", "-qm", "init");
  try {
    fn(cwd);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

function loop(cwd: string, ...argv: string[]): { output: string; code: number } {
  const parsed = parseGoalplanCliArgs(argv, cwd);
  if ("error" in parsed) return { output: parsed.error, code: 2 };
  return runGoalplanCli(parsed as GoalplanCliArgs);
}

function ok(cwd: string, ...argv: string[]): string {
  const result = loop(cwd, ...argv);
  assert.equal(result.code, 0, result.output);
  return result.output;
}

/** The `next` line of the recovery card at IDLE. */
function next(cwd: string, sessionId: string): string {
  return /^next: (.*)$/m.exec(ok(cwd, "status", "--session", sessionId))?.[1] ?? "";
}
const WAIT = /^wait for the user's reply, then cxc loop decide --id c2-accept /;

/** wp1 done, c-1 met, c-2 unmet: the shape of the issue's repro. */
function seed(cwd: string, sessionId: string): void {
  ok(cwd, "init", "--objective", "ship " + sessionId, "--session", sessionId,
    "--criterion", "feature works", "--criterion", "PR merged after exact-head CI");
  ok(cwd, "add-work-phase", "--session", sessionId, "--id", "wp1", "--title", "build");
  ok(cwd, "add-task", "--session", sessionId, "--work-phase", "wp1", "--id", "t1", "--title", "build it");
  ok(cwd, "complete-task", "--session", sessionId, "--work-phase", "wp1", "--id", "t1", "--outcome", "built");
  ok(cwd, "meet-criterion", "--session", sessionId, "--id", "c-1", "--evidence", "suite green");
  // D-close is what marks a phase done; the fixture records that outcome directly.
  const plan = readGoalplan(cwd, readState(cwd, sessionId).slug!)!;
  writeGoalplan(cwd, { ...plan, workPhases: plan.workPhases.map((wp) => wp.id === "wp1" ? { ...wp, status: "done" as const } : wp) });
}

test("#314: link-criterion ties an existing criterion to the waiting phase and the card waits", () => {
  withRepo((cwd) => {
    seed(cwd, "link-existing");
    ok(cwd, "add-work-phase", "--session", "link-existing", "--id", "wp5", "--title", "accept c-2");
    ok(cwd, "ask", "--session", "link-existing", "--id", "c2-accept", "--question", "Accept?", "--work-phase", "wp5");
    assert.doesNotMatch(next(cwd, "link-existing"), WAIT);
    assert.match(next(cwd, "link-existing"), /link-criterion --work-phase wp5 --criterion c-2/);
    ok(cwd, "link-criterion", "--session", "link-existing", "--work-phase", "wp5", "--criterion", "c-2");
    assert.match(next(cwd, "link-existing"), WAIT);
    // Answering the decision resumes the loop: the wait was the only reason to pause.
    ok(cwd, "decide", "--session", "link-existing", "--id", "c2-accept", "--answer", "accept");
    assert.match(next(cwd, "link-existing"), /^cxc orchestrate P/);
  });
});

test("#314: add-work-phase --criterion and ask --criterion both link at creation time", () => {
  withRepo((cwd) => {
    seed(cwd, "link-phase");
    ok(cwd, "add-work-phase", "--session", "link-phase", "--id", "wp5", "--title", "accept c-2", "--criterion", "c-2");
    ok(cwd, "ask", "--session", "link-phase", "--id", "c2-accept", "--question", "Accept?", "--work-phase", "wp5");
    assert.match(next(cwd, "link-phase"), WAIT);
  });
  withRepo((cwd) => {
    seed(cwd, "link-ask");
    ok(cwd, "add-work-phase", "--session", "link-ask", "--id", "wp5", "--title", "accept c-2");
    ok(cwd, "ask", "--session", "link-ask", "--id", "c2-accept", "--question", "Accept?", "--work-phase", "wp5", "--criterion", "c-2");
    assert.match(next(cwd, "link-ask"), WAIT);
  });
});

test("#314: the steering add-work-phase op accepts criteriaIds", () => {
  withRepo((cwd) => {
    seed(cwd, "link-steer");
    const slug = readState(cwd, "link-steer").slug!;
    const applied = applySteeringBatch(cwd, slug, {
      idempotencyKey: "wp5-steer", rationale: "c-2 needs a user decision", evidence: "PR merged before CI",
      ops: [{ kind: "add-work-phase", id: "wp5", title: "accept c-2", criteriaIds: ["c-2"] }],
    });
    assert.equal(applied.kind, "applied", JSON.stringify(applied));
    ok(cwd, "ask", "--session", "link-steer", "--id", "c2-accept", "--question", "Accept?", "--work-phase", "wp5");
    assert.match(next(cwd, "link-steer"), WAIT);
  });
});

test("#314: linking refuses unknown criteria and phases and writes nothing", () => {
  withRepo((cwd) => {
    seed(cwd, "link-refuse");
    ok(cwd, "add-work-phase", "--session", "link-refuse", "--id", "wp5", "--title", "accept c-2");
    const slug = readState(cwd, "link-refuse").slug!;
    const before = JSON.stringify(readGoalplan(cwd, slug));
    const cases: string[][] = [
      ["link-criterion", "--session", "link-refuse", "--work-phase", "wp5", "--criterion", "c-9"],
      ["link-criterion", "--session", "link-refuse", "--work-phase", "wp9", "--criterion", "c-2"],
      ["link-criterion", "--session", "link-refuse", "--work-phase", "wp1", "--criterion", "c-2"],
      ["ask", "--session", "link-refuse", "--id", "d1", "--question", "Q?", "--criterion", "c-2"],
      ["add-work-phase", "--session", "link-refuse", "--id", "wp6", "--title", "x", "--criterion", "c-9"],
    ];
    for (const argv of cases) assert.notEqual(loop(cwd, ...argv).code, 0, argv.join(" "));
    assert.equal(JSON.stringify(readGoalplan(cwd, slug)), before);
  });
});

test("#314 review: a title that spells out criteria cannot swallow a real --criterion link", () => {
  withRepo((cwd) => {
    seed(cwd, "link-collide");
    ok(cwd, "add-work-phase", "--session", "link-collide", "--id", "wp5", "--title", "accept [criteria: c-2]");
    const second = loop(cwd, "add-work-phase", "--session", "link-collide", "--id", "wp5", "--title", "accept", "--criterion", "c-2");
    // Either it applies or it is refused as an existing phase; it must never report a
    // duplicate while the link is missing.
    const plan = readGoalplan(cwd, readState(cwd, "link-collide").slug!)!;
    const wp5 = plan.workPhases.find((wp) => wp.id === "wp5")!;
    assert.ok(!/already applied/.test(second.output) || wp5.criteriaIds.includes("c-2"), second.output);
  });
});

test("#314 review: a blocked phase cannot take a criterion link", () => {
  withRepo((cwd) => {
    seed(cwd, "link-blocked");
    ok(cwd, "add-work-phase", "--session", "link-blocked", "--id", "wp5", "--title", "vendor");
    const slug = readState(cwd, "link-blocked").slug!;
    const plan = readGoalplan(cwd, slug)!;
    writeGoalplan(cwd, { ...plan, workPhases: plan.workPhases.map((wp) => wp.id === "wp5" ? { ...wp, status: "blocked" as const, blockedReason: "vendor" } : wp) });
    const before = JSON.stringify(readGoalplan(cwd, slug));
    assert.notEqual(loop(cwd, "link-criterion", "--session", "link-blocked", "--work-phase", "wp5", "--criterion", "c-2").code, 0);
    assert.equal(JSON.stringify(readGoalplan(cwd, slug)), before);
  });
});
