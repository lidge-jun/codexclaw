import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, existsSync, readFileSync, mkdirSync, rmSync, writeFileSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildGoalplan,
  DEFAULT_NEW_SCHEMA_VERSION,
  dependencyDeadlock,
  readGoalplan,
  readGoalplanDetailed,
  writeGoalplan,
  appendGoalplanLedger,
  goalplanDir,
  isGoalplanComplete, unmetCriteria, remainingWorkPhases,
  nextOpenTask,
  validateGoalplan,
  advanceWorkPhase,
  effectiveActiveWorkPhaseId,
  effectiveSchemaVersion,
  SUPPORTED_MAX_SCHEMA_VERSION,
  type Goalplan,
  goalplanWriteLockDir,
} from "../src/goalplan.ts";
import { deriveSlug } from "../src/freeze.ts";
import { parseGoalplanCliArgs, runGoalplanCli, type GoalplanCliArgs } from "../src/goalplan-cli.ts";
import { readState } from "../src/state.ts";
import { supportsSymlinks, symlinkDirSync } from "../test-support/symlink-support.ts";

const NOW = "2026-08-29T00:00:00.000Z";

function escapeRe(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function tmp(): string {
  return mkdtempSync(join(tmpdir(), "cxc-goalplan-"));
}

function tmpRepo(): string {
  const cwd = tmp();
  const env = { ...process.env, GIT_CONFIG_GLOBAL: join(cwd, "gitconfig"), GIT_CONFIG_SYSTEM: join(cwd, "gitconfig") };
  const git = (...args: string[]) => execFileSync("git", args, { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
  git("init", "-q");
  writeFileSync(join(cwd, "seed.txt"), "seed\n");
  git("add", "seed.txt");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "seed");
  return cwd;
}

test("030: schema round-trips (write then read returns an equal Goalplan)", () => {
  const cwd = tmp();
  const plan = buildGoalplan({
    objective: "Build the Thing",
    criteria: [{ scenario: "it builds", expectedEvidence: "exit 0" }],
    now: () => "2026-07-01T00:00:00Z",
  });
  writeGoalplan(cwd, plan);
  const read = readGoalplan(cwd, plan.slug);
  assert.ok(read);
  assert.equal(read!.objective, plan.objective);
  assert.equal(read!.slug, plan.slug);
  assert.deepEqual(read!.criteria, plan.criteria);
  assert.deepEqual(read!.host, plan.host);
});

test("schema v3: work-phase/task dependsOn survives a write/read round trip", () => {
  const cwd = tmp();
  const plan = buildGoalplan({ objective: "dependency round trip" });
  plan.workPhases = [
    { id: "wp-1", title: "foundation", status: "done", criteriaIds: [],
      tasks: [{ id: "t-1", title: "first", status: "done" }] },
    { id: "wp-2", title: "dependent", status: "pending", dependsOn: ["wp-1"], criteriaIds: [],
      tasks: [
        { id: "t-1", title: "leader", status: "pending" },
        { id: "t-2", title: "follower", status: "pending", dependsOn: ["t-1"] },
      ],
    },
  ];

  writeGoalplan(cwd, plan);
  const back = readGoalplan(cwd, plan.slug);

  assert.ok(back);
  assert.deepEqual(back.workPhases[1].dependsOn, ["wp-1"]);
  assert.deepEqual(back.workPhases[1].tasks[1].dependsOn, ["t-1"]);
  assert.equal(Object.hasOwn(back.workPhases[0], "dependsOn"), false);
  assert.equal(Object.hasOwn(back.workPhases[1].tasks[0], "dependsOn"), false);
});

test("schema v3: an empty dependsOn array is preserved as an empty array", () => {
  const cwd = tmp();
  const plan = buildGoalplan({ objective: "empty dependency list" });
  plan.workPhases = [{
    id: "wp-1", title: "phase", status: "pending", dependsOn: [],
    tasks: [{ id: "t-1", title: "task", status: "pending", dependsOn: [] }],
    criteriaIds: [],
  }];

  writeGoalplan(cwd, plan);
  const back = readGoalplan(cwd, plan.slug);

  assert.ok(back);
  assert.deepEqual(back.workPhases[0].dependsOn, [], "undefined and [] both mean no phase dependency");
  assert.deepEqual(
    back.workPhases[0].tasks[0].dependsOn,
    [],
    "undefined and [] both mean no task dependency",
  );
});

test("schema v3: malformed dependsOn or phase shape rejects the whole plan and names the field", () => {
  const cases: Array<{
    name: string;
    field: string;
    detailPattern: RegExp;
    apply: (raw: Record<string, any>) => void;
  }> = [
    { name: "phase is not an array", field: "workPhases[].dependsOn", detailPattern: /dependsOn/, apply: (raw) => { raw.workPhases[0].dependsOn = "wp-0"; } },
    { name: "phase has a non-string", field: "workPhases[].dependsOn", detailPattern: /dependsOn/, apply: (raw) => { raw.workPhases[0].dependsOn = [1]; } },
    { name: "phase has an empty id", field: "workPhases[].dependsOn", detailPattern: /dependsOn/, apply: (raw) => { raw.workPhases[0].dependsOn = [" "]; } },
    { name: "task is not an array", field: "workPhases[].tasks[].dependsOn", detailPattern: /dependsOn/, apply: (raw) => { raw.workPhases[0].tasks[0].dependsOn = "t-0"; } },
    { name: "task has a non-string", field: "workPhases[].tasks[].dependsOn", detailPattern: /dependsOn/, apply: (raw) => { raw.workPhases[0].tasks[0].dependsOn = [null]; } },
    { name: "task has an empty id", field: "workPhases[].tasks[].dependsOn", detailPattern: /dependsOn/, apply: (raw) => { raw.workPhases[0].tasks[0].dependsOn = [""]; } },
    { name: "phase title is missing", field: "workPhases[] entries (each needs id/title)", detailPattern: /workPhases/, apply: (raw) => { delete raw.workPhases[0].title; } },
    { name: "phase title is not a string", field: "workPhases[] entries (each needs id/title)", detailPattern: /workPhases/, apply: (raw) => { raw.workPhases[0].title = 42; } },
  ];

  for (const c of cases) {
    const cwd = tmp();
    const plan = buildGoalplan({ objective: `bad dependsOn ${c.name}` });
    plan.workPhases = [{
      id: "wp-1",
      title: "phase",
      status: "pending",
      tasks: [{ id: "t-1", title: "task", status: "pending" }],
      criteriaIds: [],
    }];
    writeGoalplan(cwd, plan);
    const path = join(goalplanDir(cwd, plan.slug), "goalplan.json");
    const raw = JSON.parse(readFileSync(path, "utf8"));
    c.apply(raw);
    writeFileSync(path, JSON.stringify(raw));

    const result = readGoalplanDetailed(cwd, plan.slug);

    assert.equal(result.plan, null, c.name);
    assert.equal(result.diagnostic?.kind, "invalid-shape", c.name);
    if (result.diagnostic?.kind === "invalid-shape") {
      assert.equal(result.diagnostic.field, c.field, c.name);
      assert.match(result.diagnostic.detail, c.detailPattern, c.name);
    }
  }
});

test("schema v3: task outcome is trimmed while absent and blank outcomes stay absent", () => {
  const cwd = tmp();
  const plan = buildGoalplan({ objective: "outcome round trip" });
  plan.workPhases = [{
    id: "wp-1",
    title: "phase",
    status: "in_progress",
    tasks: [
      { id: "t-1", title: "done", status: "done", outcome: "  node --test: 0 fail  " },
      { id: "t-2", title: "missing", status: "pending" },
      { id: "t-3", title: "blank", status: "pending", outcome: "   " },
      { id: "t-4", title: "non-string", status: "pending" },
    ],
    criteriaIds: [],
  }];
  writeGoalplan(cwd, plan);
  const path = join(goalplanDir(cwd, plan.slug), "goalplan.json");
  const raw = JSON.parse(readFileSync(path, "utf8"));
  raw.workPhases[0].tasks[3].outcome = 42;
  writeFileSync(path, JSON.stringify(raw));

  const back = readGoalplan(cwd, plan.slug);

  assert.ok(back);
  assert.equal(back.workPhases[0].tasks[0].outcome, "node --test: 0 fail");
  assert.equal(Object.prototype.hasOwnProperty.call(back.workPhases[0].tasks[1], "outcome"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(back.workPhases[0].tasks[2], "outcome"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(back.workPhases[0].tasks[3], "outcome"), false);
});

test("schema v3: legacy plan without outcome keeps byte-identical serialized plan data", () => {
  const cwd = tmp();
  const plan = buildGoalplan({ objective: "legacy outcome omission" });
  delete plan.schemaVersion;
  plan.workPhases = [{
    id: "wp-1",
    title: "legacy phase",
    status: "done",
    tasks: [{ id: "t-1", title: "legacy done task", status: "done" }],
    criteriaIds: [],
  }];

  writeGoalplan(cwd, plan);
  const path = join(goalplanDir(cwd, plan.slug), "goalplan.json");
  const stored = readFileSync(path, "utf8");
  const back = readGoalplan(cwd, plan.slug);

  assert.ok(back);
  assert.equal(JSON.stringify(back, null, 2), stored);
  assert.equal(Object.prototype.hasOwnProperty.call(back, "schemaVersion"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(back.workPhases[0].tasks[0], "outcome"), false);
});

test("a new plan declares v1 by default, and a higher schema only on request", () => {
  const byDefault = buildGoalplan({ objective: "new default plan" });
  const optedIn = buildGoalplan({ objective: "opted into v3", schemaVersion: 3 });

  assert.equal(byDefault.schemaVersion, DEFAULT_NEW_SCHEMA_VERSION);
  assert.equal(byDefault.schemaVersion, 1);
  assert.equal(effectiveSchemaVersion(byDefault, false), 1);

  assert.equal(optedIn.schemaVersion, 3);
  assert.equal(effectiveSchemaVersion(optedIn, false), 3);
});

test("a requested schemaVersion is clamped into the readable range", () => {
  const cases: Array<[unknown, number]> = [
    [undefined, 1],
    [0, 1],
    [-7, 1],
    [Number.NaN, 1],
    [2, 2],
    [2.9, 2],
    [3, 3],
    [99, SUPPORTED_MAX_SCHEMA_VERSION],
  ];
  for (const [requested, expected] of cases) {
    const plan = buildGoalplan({
      objective: `clamp ${String(requested)}`,
      schemaVersion: requested as number | undefined,
    });
    assert.equal(plan.schemaVersion, expected, `requested ${String(requested)}`);
  }
});

test("schema v3: an unsupported future schemaVersion is rejected on read and on validate", () => {
  const cwd = tmp();
  const plan = buildGoalplan({ objective: "future version" });
  writeGoalplan(cwd, plan);
  const path = join(goalplanDir(cwd, plan.slug), "goalplan.json");
  const raw = JSON.parse(readFileSync(path, "utf8"));
  raw.schemaVersion = 4;
  writeFileSync(path, JSON.stringify(raw));

  const result = readGoalplanDetailed(cwd, plan.slug);
  const validated = validateGoalplan({ ...plan, schemaVersion: 4 });

  assert.equal(result.plan, null, "a v4 plan on disk does not read as a plan");
  assert.equal(result.diagnostic?.kind, "invalid-shape");
  if (result.diagnostic?.kind === "invalid-shape") {
    assert.equal(result.diagnostic.field, "schemaVersion");
    assert.match(result.diagnostic.detail, /schemaVersion/);
  }
  assert.equal(validated.ok, false, "validateGoalplan refuses an unsupported future version");
  assert.ok(
    validated.reasons.some((reason) => /schemaVersion/.test(reason)),
    `expected a schemaVersion reason, got ${JSON.stringify(validated.reasons)}`,
  );
});

test("schema v3: pre-change baseline records a private-data-free manifest and parser results", () => {
  const path = join(
    import.meta.dirname,
    "fixtures",
    "goalplans-pre-change-baseline.json",
  );
  type ParserResult =
    | { kind: "parsed" }
    | { kind: "absent" | "unreadable" | "invalid-json" }
    | { kind: "invalid-shape"; field: "criteria-shape" | "other-shape" };

  const text = readFileSync(path, "utf8");
  const snapshot = JSON.parse(text) as {
    measuredOn: "2026-08-29";
    sourceCount: number;
    manifest: Array<{
      ordinal: number;
      alias: string;
      sourceClass: "normal" | "legacy-text-criterion";
      expected: ParserResult;
    }>;
    fixtures: Array<{
      ordinal: number;
      alias: string;
      sourceClass: "normal" | "legacy-text-criterion";
      expected: ParserResult;
      plan: Record<string, unknown>;
    }>;
  };
  const preservedEnumsByKey = new Map<string, Set<string>>([
    ["status", new Set([
      "pending", "in_progress", "done", "blocked", "superseded", "open", "met",
      "launching", "in_flight", "approved", "changes_requested", "inconclusive",
    ])],
    ["surface", new Set(["logic", "web", "tui", "desktop"])],
    ["source", new Set(["freeze", "none"])],
    ["purpose", new Set(["plan_audit", "final_gate"])],
    ["verdict", new Set(["pass", "near-pass", "fail"])],
    ["kind", new Set([
      "resolved", "unavailable", "parsed", "absent", "unreadable", "invalid-json", "invalid-shape",
    ])],
    ["sourceClass", new Set(["normal", "legacy-text-criterion"])],
    ["field", new Set(["criteria-shape", "other-shape"])],
  ]);
  const assertAliased = (value: unknown, ordinal: number, key = ""): void => {
    if (Array.isArray(value)) {
      value.forEach((item) => assertAliased(item, ordinal, key));
      return;
    }
    if (value && typeof value === "object") {
      Object.entries(value).forEach(([childKey, child]) => assertAliased(child, ordinal, childKey));
      return;
    }
    if (typeof value === "string" && !preservedEnumsByKey.get(key)?.has(value)) {
      if (value === `fixture-${ordinal}`) return;
      assert.match(value, new RegExp(`^fixture-${ordinal}-string-\\d{4}$`));
    }
  };

  assert.equal(snapshot.measuredOn, "2026-08-29");
  assert.ok(snapshot.sourceCount > 1);
  assert.ok(snapshot.manifest.some(e => e.sourceClass === "normal" && e.expected.kind === "parsed"));
  assert.equal(snapshot.sourceCount, snapshot.manifest.length);
  assert.equal(snapshot.fixtures.length, snapshot.manifest.length);
  assert.deepEqual(
    snapshot.manifest,
    snapshot.fixtures.map(({ ordinal, alias, sourceClass, expected }) => ({
      ordinal,
      alias,
      sourceClass,
      expected,
    })),
  );
  assert.deepEqual(
    snapshot.fixtures.map(({ ordinal }) => ordinal),
    snapshot.fixtures.map((_, index) => index + 1),
  );
  for (const fixture of snapshot.fixtures) {
    assert.equal(fixture.alias, `fixture-${fixture.ordinal}`);
    assert.equal(fixture.plan.slug, fixture.alias);
    assertAliased(fixture.plan, fixture.ordinal);
  }
  const legacy = snapshot.fixtures.find((fixture) => fixture.sourceClass === "legacy-text-criterion");
  assert.ok(legacy);
  assert.deepEqual(legacy.expected, { kind: "invalid-shape", field: "criteria-shape" });
  assert.doesNotMatch(text, /\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/i);
  assert.doesNotMatch(text, /"\/(?!\/)/, "absolute POSIX paths must not remain");
  assert.doesNotMatch(text, /"[A-Za-z]:\\\\/, "absolute Windows paths must not remain");
  assert.doesNotMatch(text, /\b[0-9a-f]{40}\b/i, "40-character hashes must not remain");
});

test("schema v3: baseline generator privacy and reparse invariants run on every suite", async () => {
  const { assertFixturesPrivateAndStable, normalizeResult, PRIVACY_PATTERNS } = await import(
    "./fixtures/capture-goalplan-baseline.mjs"
  );
  const snapshot = JSON.parse(readFileSync(
    join(import.meta.dirname, "fixtures", "goalplans-pre-change-baseline.json"),
    "utf8",
  )) as { fixtures: Array<{ ordinal: number; alias: string; expected: unknown; plan: Record<string, unknown> }> };
  const reparseRoot = tmp();

  assertFixturesPrivateAndStable(snapshot.fixtures, reparseRoot);

  assert.ok(PRIVACY_PATTERNS.length >= 4);
  assert.throws(
    () => assertFixturesPrivateAndStable(
      [{ ordinal: 1, alias: "fixture-1", expected: { kind: "parsed" }, plan: { leak: "/Users/someone/secret" } }],
      tmp(),
    ),
    /privacy scan/,
    "an absolute path leak must be caught by the generator helper",
  );
  assert.deepEqual(normalizeResult({ plan: {}, diagnostic: null }), { kind: "parsed" });
});

test("030: slug-namespaced path, distinct from plan/interview dirs", () => {
  const cwd = tmp();
  const plan = buildGoalplan({ objective: "Hello, World!!" });
  assert.equal(plan.slug, "hello-world");
  writeGoalplan(cwd, plan);
  assert.equal(goalplanDir(cwd, plan.slug), join(cwd, ".codexclaw", "goalplans", "hello-world"));
  assert.ok(existsSync(join(cwd, ".codexclaw", "goalplans", "hello-world", "goalplan.json")));
});

test("030: absent or malformed -> readGoalplan returns null (never throws)", () => {
  const cwd = tmp();
  assert.equal(readGoalplan(cwd, "missing"), null);
  const dir = goalplanDir(cwd, "bad");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "goalplan.json"), "{ not json");
  assert.equal(readGoalplan(cwd, "bad"), null);
  writeFileSync(join(dir, "goalplan.json"), JSON.stringify({ objective: "x" }));
  assert.equal(readGoalplan(cwd, "bad"), null);
});

test("goalplan slug is an identifier: stored traversal, mismatches, and symlink roots are rejected", (t) => {
  const cwd = tmp();
  const plan = buildGoalplan({ objective: "safe plan", criteria: [{ scenario: "ok" }] });
  writeGoalplan(cwd, plan);
  const file = join(goalplanDir(cwd, plan.slug), "goalplan.json");
  const stored = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, JSON.stringify({ ...stored, slug: "../../escaped" }));
  assert.equal(readGoalplan(cwd, plan.slug), null, "stored slug must match requested slug");
  assert.throws(() => writeGoalplan(cwd, { ...plan, slug: "../../escaped" }), /invalid goalplan slug/);
  assert.equal(existsSync(join(cwd, "escaped", "goalplan.json")), false);

  if (!supportsSymlinks().dir) {
    t.skip("directory links unavailable on this host: symlinked state root not exercised");
    return;
  }
  const linked = tmp();
  const outside = tmp();
  symlinkDirSync(outside, join(linked, ".codexclaw"));
  assert.throws(() => writeGoalplan(linked, buildGoalplan({ objective: "linked root" })), /symlink/);
});

test("goalplan reads and ledger appends refuse symlink leaf files", (t) => {
  if (!supportsSymlinks().file) {
    t.skip("file symlinks unavailable on this host: leaf-symlink refusal not exercised");
    return;
  }
  const cwd = tmp();
  const outside = join(tmp(), "outside.txt");
  writeFileSync(outside, "unchanged");
  const slug = "leaf-link";
  const dir = goalplanDir(cwd, slug);
  mkdirSync(dir, { recursive: true });
  symlinkSync(outside, join(dir, "goalplan.json"));
  assert.equal(readGoalplan(cwd, slug), null);
  symlinkSync(outside, join(dir, "ledger.jsonl"));
  assert.throws(
    () => appendGoalplanLedger(cwd, slug, { ts: "now", slug, event: "created", detail: "x" }),
    /symlink|ELOOP/,
  );
  assert.equal(readFileSync(outside, "utf8"), "unchanged");
});

test("030: validateGoalplan rejects met-without-evidence and incomplete plans", () => {
  const plan = { ...buildGoalplan({ objective: "v", criteria: [{ scenario: "c" }] }), schemaVersion: 1 };
  assert.equal(validateGoalplan(plan).ok, false);
  plan.criteria[0].status = "met";
  const r1 = validateGoalplan(plan);
  assert.equal(r1.ok, false);
  assert.ok(r1.reasons.some((x) => /no captured evidence/.test(x)));
  plan.criteria[0].capturedEvidence = "proof";
  assert.equal(validateGoalplan(plan).ok, true);
});

test("260709: validateGoalplan FAILS an EMPTY plan (no workPhases, no criteria)", () => {
  const plan = { ...buildGoalplan({ objective: "shell only" }), schemaVersion: 1 };
  const verdict = validateGoalplan(plan);
  assert.equal(verdict.ok, false);
  assert.ok(verdict.reasons.some((x) => /plan is empty/.test(x)));
  const withCriterion = {
    ...buildGoalplan({ objective: "with criterion", criteria: [{ scenario: "c", expectedEvidence: "e" }] }),
    schemaVersion: 1,
  };
  withCriterion.criteria[0] = { ...withCriterion.criteria[0], status: "met", capturedEvidence: "proof" };
  assert.equal(validateGoalplan(withCriterion).ok, true);
});

test("030: appendGoalplanLedger is append-only JSONL", () => {
  const cwd = tmp();
  const slug = deriveSlug("led");
  appendGoalplanLedger(cwd, slug, { ts: "t1", slug, event: "created", detail: "a" });
  appendGoalplanLedger(cwd, slug, { ts: "t2", slug, event: "task_done", detail: "b" });
  const raw = readFileSync(join(goalplanDir(cwd, slug), "ledger.jsonl"), "utf8").trim().split("\n");
  assert.equal(raw.length, 2);
  assert.equal(JSON.parse(raw[0]).event, "created");
  assert.equal(JSON.parse(raw[1]).event, "task_done");
});

test("030.2: init requires a real objective, then show/validate work", () => {
  const cwd = tmp();
  const noObj = parseGoalplanCliArgs(["init"], cwd);
  assert.ok(!("error" in noObj));
  assert.equal(runGoalplanCli(noObj as any).code, 1);

  const initArgs = parseGoalplanCliArgs(["init", "--objective", "Ship the loop", "--criterion", "tests green"], cwd);
  assert.ok(!("error" in initArgs));
  const init = runGoalplanCli(initArgs as any);
  assert.equal(init.code, 0);
  assert.match(init.output, /^loop init: ship-the-loop unbound applied/);
  assert.match(init.output, /phases=0 remaining=0, criteria=1 unmet=1/);
  assert.match(init.output, /full plan: cxc loop show --slug "ship-the-loop"/);
  assert.doesNotMatch(init.output, /objective:|tests green/);
  assert.ok(Buffer.byteLength(init.output) <= 250);
  const slug = deriveSlug("Ship the loop");
  assert.ok(readGoalplan(cwd, slug));

  assert.equal(runGoalplanCli(parseGoalplanCliArgs(["init", "--objective", "Ship the loop"], cwd) as any).code, 1);

  const show = runGoalplanCli(parseGoalplanCliArgs(["show", "--objective", "Ship the loop"], cwd) as any);
  assert.equal(show.code, 0);
  assert.match(show.output, /criteria: 1 \(unmet 1\)/);

  const val = runGoalplanCli(parseGoalplanCliArgs(["validate", "--slug", "Ship the loop"], cwd) as any);
  assert.equal(val.code, 1);
  assert.match(val.output, /FAIL/);
});

test("030.2: unknown verb -> parse error; show/validate need a slug source", () => {
  const cwd = tmp();
  const bad = parseGoalplanCliArgs(["frobnicate"], cwd);
  assert.ok("error" in bad);
  const noSlug = runGoalplanCli(parseGoalplanCliArgs(["show"], cwd) as any);
  assert.equal(noSlug.code, 1);
  assert.match(noSlug.output, /required/);
  const missing = runGoalplanCli(parseGoalplanCliArgs(["show", "--slug", "ghost"], cwd) as any);
  assert.equal(missing.code, 1);
  assert.match(missing.output, /no plan found/);
});

test("030.3: init --session persists the derived slug into that session's state", () => {
  const cwd = tmpRepo();
  const args = parseGoalplanCliArgs(["init", "--objective", "Bound objective", "--session", "sess-1"], cwd);
  assert.ok(!("error" in args));
  assert.equal((args as any).session, "sess-1");
  assert.equal(runGoalplanCli(args as any).code, 0);
  assert.equal(readState(cwd, "sess-1").slug, deriveSlug("Bound objective"));
});

test("030.3: init WITHOUT --session leaves session state untouched (slug stays empty)", () => {
  const cwd = tmp();
  assert.equal(runGoalplanCli(parseGoalplanCliArgs(["init", "--objective", "Unbound"], cwd) as any).code, 0);
  assert.equal(readState(cwd, "never-bound").slug, "");
});

for (const [objective, cursor, statuses, tasks, closed, next] of [
  ["multi-phase", "wp-1", ["in_progress", "pending"], [["done"], ["pending"]], "wp-1", "wp-2"],
  ["implicit-start", null, ["pending", "pending"], [], "wp-1", "wp-2"],
  ["stale-cursor", "ghost", ["pending"], [], "wp-1", null],
  ["last-phase", "wp-1", ["in_progress"], [["done"]], "wp-1", null],
  ["order-test", "wp-2", ["pending", "in_progress", "pending"], [], "wp-2", "wp-3"],
  ["preserve-done-tasks", "wp-1", ["in_progress"], [["done", "done"]], "wp-1", null],
] as const) {
  test(`advanceWorkPhase: ${objective}`, () => {
    const plan = buildGoalplan({ objective });
    plan.activeWorkPhaseId = cursor;
    plan.workPhases = statuses.map((status, i) => ({
      id: `wp-${i + 1}`, title: `Phase ${i + 1}`, status, criteriaIds: [],
      tasks: (tasks[i] ?? []).map((status, j) => ({
        id: `t-${i + j + 1}`, title: `Task ${j + 1}`, status,
      })),
    }));
    const advanced = advanceWorkPhase(plan);
    assert.equal(advanced.kind, "ok");
    assert.equal(advanced.closedId, closed);
    assert.equal(advanced.plan.activeWorkPhaseId, next);
    assert.deepEqual(advanced.plan.workPhases.map(wp => wp.status),
      statuses.map((status, i) => closed === `wp-${i + 1}` ? "done" : next === `wp-${i + 1}` ? "in_progress" : status));
    assert.deepEqual(advanced.plan.workPhases.map(wp => wp.tasks.map(t => t.status)), statuses.map((_, i) => tasks[i] ?? []));
  });
}

for (const hasSuccessor of [true, false]) {
  test(`advanceWorkPhase refuses mixed tasks with successor=${hasSuccessor}`, () => {
    const plan = buildGoalplan({ objective: "pending-task" });
    plan.workPhases = [
      { id: "wp-1", title: "first", status: "in_progress", tasks: [
        { id: "t-1", title: "unfinished", status: "pending" },
        { id: "t-2", title: "finished", status: "done" },
      ], criteriaIds: [] },
      { id: "wp-2", title: "second", status: "pending", tasks: [], criteriaIds: [] },
    ];
    if (!hasSuccessor) plan.workPhases.pop();
    plan.activeWorkPhaseId = "wp-1";
    const advanced = advanceWorkPhase(plan);
    assert.equal(advanced.kind, "tasks_pending");
    assert.equal(advanced.workPhaseId, "wp-1");
    assert.deepEqual(advanced.pending.map((t) => t.id), ["t-1"]);
    assert.equal(plan.workPhases[0].status, "in_progress");
    assert.deepEqual(plan.workPhases[0].tasks.map((t) => t.status), ["pending", "done"]);
    assert.equal(plan.activeWorkPhaseId, "wp-1");
  });
}

test("advanceWorkPhase: returns null when plan has no work phases (empty plan)", () => {
  const plan = buildGoalplan({ objective: "no-active" });
  plan.activeWorkPhaseId = null;
  assert.equal(advanceWorkPhase(plan).kind, "no_active");
});

test("260714 wp4: effectiveActiveWorkPhaseId — explicit wins; done/ghost fall through; in_progress > pending; empty -> null", () => {
  const plan = buildGoalplan({ objective: "effective" });
  plan.workPhases = [
    { id: "wp-1", title: "one", status: "done", tasks: [], criteriaIds: [] },
    { id: "wp-2", title: "two", status: "pending", tasks: [], criteriaIds: [] },
    { id: "wp-3", title: "three", status: "in_progress", tasks: [], criteriaIds: [] },
  ];
  for (const [cursor, expected] of [["wp-2", "wp-2"], ["wp-1", "wp-3"], ["ghost", "wp-3"], [null, "wp-3"]]) {
    plan.activeWorkPhaseId = cursor;
    assert.equal(effectiveActiveWorkPhaseId(plan), expected, `cursor=${cursor}`);
  }
  plan.workPhases = plan.workPhases.map((wp) => ({ ...wp, status: "done" as const }));
  assert.equal(effectiveActiveWorkPhaseId(plan), null);
  plan.workPhases = [];
  assert.equal(effectiveActiveWorkPhaseId(plan), null);
});

test("wp4: nextOpenTask excludes a task whose direct dependency is not done", () => {
  const plan = buildGoalplan({ objective: "task dependency" });
  plan.schemaVersion = 3;
  plan.workPhases = [{
    id: "wp1",
    title: "one",
    status: "in_progress",
    dependsOn: [],
    criteriaIds: [],
    tasks: [
      { id: "t1", title: "upstream", status: "pending", dependsOn: [] },
      { id: "t2", title: "downstream", status: "pending", dependsOn: ["t1"] },
    ],
  }];
  assert.equal(nextOpenTask(plan)?.task.id, "t1");
  plan.workPhases[0].tasks[0].status = "done";
  plan.workPhases[0].tasks[0].outcome = "upstream task completed";
  assert.equal(nextOpenTask(plan)?.task.id, "t2");
});

test("wp4 regression: duplicate task ids in different phases stay phase-local", () => {
  const plan = buildGoalplan({ objective: "phase-local duplicate task ids" });
  plan.schemaVersion = 3;
  plan.workPhases = [
    {
      id: "wpA",
      title: "phase A",
      status: "done",
      dependsOn: [],
      criteriaIds: [],
      tasks: [{
        id: "t1",
        title: "phase A t1",
        status: "done",
        dependsOn: [],
        outcome: "phase A t1 completed",
      }],
    },
    {
      id: "wpB",
      title: "phase B",
      status: "in_progress",
      dependsOn: [],
      criteriaIds: [],
      tasks: [
        { id: "t2", title: "phase B t2", status: "pending", dependsOn: ["t1"] },
        { id: "t1", title: "phase B t1", status: "pending", dependsOn: [] },
      ],
    },
  ];

  const next = nextOpenTask(plan);

  assert.deepEqual(
    next ? { workPhaseId: next.wp.id, taskId: next.task.id } : null,
    { workPhaseId: "wpB", taskId: "t1" },
  );
  assert.notEqual(next?.task.id, "t2");
});

test("wp4 compatibility: undefined and empty dependsOn have identical selection semantics", () => {
  const legacy = buildGoalplan({ objective: "legacy undefined" });
  legacy.workPhases = [
    { id: "wp1", title: "one", status: "in_progress", tasks: [{ id: "t1", title: "one", status: "pending" }], criteriaIds: [] },
    { id: "wp2", title: "two", status: "pending", tasks: [], criteriaIds: [] },
  ];
  legacy.activeWorkPhaseId = "wp1";
  const explicitEmpty: Goalplan = structuredClone(legacy);
  explicitEmpty.schemaVersion = 3;
  explicitEmpty.workPhases = explicitEmpty.workPhases.map((wp) => ({
    ...wp,
    dependsOn: [],
    tasks: wp.tasks.map((task) => ({ ...task, dependsOn: [] })),
  }));
  assert.equal(effectiveActiveWorkPhaseId(legacy), effectiveActiveWorkPhaseId(explicitEmpty));
  assert.equal(nextOpenTask(legacy)?.task.id, nextOpenTask(explicitEmpty)?.task.id);
  assert.equal(dependencyDeadlock(legacy), null);
  assert.equal(dependencyDeadlock(explicitEmpty), null);
});

test("wp4 compatibility: v1 selector and advance golden result stays byte-for-byte stable", () => {
  const now = () => "2026-08-29T00:00:00.000Z";
  const plan = buildGoalplan({ objective: "v1 golden", now });
  delete plan.schemaVersion;
  plan.workPhases = [
    { id: "wp1", title: "before", status: "pending", tasks: [], criteriaIds: [] },
    { id: "wp2", title: "current", status: "in_progress", tasks: [{ id: "t2", title: "done", status: "done" }], criteriaIds: [] },
    {
      id: "wp3",
      title: "after",
      status: "pending",
      tasks: [
        { id: "t3", title: "next", status: "pending" },
        { id: "t3b", title: "later", status: "pending" },
      ],
      criteriaIds: [],
    },
  ];
  plan.activeWorkPhaseId = "wp2";

  assert.deepEqual(remainingWorkPhases(plan).map(w => w.id), ["wp1", "wp2", "wp3"]);
  assert.equal(isGoalplanComplete(plan), false);
  const [before, current, after] = structuredClone(plan.workPhases);
  const advanced = advanceWorkPhase(plan);
  assert.equal(advanced.kind, "ok");
  assert.equal(effectiveActiveWorkPhaseId(plan), "wp2");
  assert.deepEqual(nextOpenTask(plan), { wp: after, task: after.tasks[0] });
  assert.equal(advanced.closedId, "wp2");
  assert.equal(advanced.plan.activeWorkPhaseId, "wp3");
  assert.deepEqual(advanced.plan.workPhases, [
    before, { ...current, status: "done" }, { ...after, status: "in_progress" },
  ]);
  assert.equal(Object.hasOwn(advanced.plan, "schemaVersion"), false);

  for (const task of advanced.plan.workPhases[2].tasks) task.status = "done";
  const wrapped = advanceWorkPhase(advanced.plan);
  assert.equal(wrapped.kind, "ok");
  const finished = advanceWorkPhase(wrapped.plan);
  assert.equal(finished.kind, "ok");
  assert.equal(nextOpenTask(finished.plan), null);
  assert.deepEqual(unmetCriteria(finished.plan), []);
  assert.equal(isGoalplanComplete(finished.plan), true);
  if (wrapped.kind !== "ok") return;
  assert.deepEqual(
    {
      closedId: wrapped.closedId,
      activeWorkPhaseId: wrapped.plan.activeWorkPhaseId,
      statuses: wrapped.plan.workPhases.map((wp) => wp.status),
    },
    { closedId: "wp3", activeWorkPhaseId: "wp1", statuses: ["in_progress", "done", "done"] },
  );
});

test("wp7 preservation: show renders the write lock path and age", () => {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-wp7-lock-"));
  try {
    const plan = buildGoalplan({ objective: "Ship the loop", criteria: [], now: () => NOW });
    writeGoalplan(cwd, plan);

    const absent = runGoalplanCli(
      parseGoalplanCliArgs(["show", "--slug", plan.slug, "--cwd", cwd], cwd) as GoalplanCliArgs,
    );
    assert.equal(absent.code, 0);
    const lockDir = goalplanWriteLockDir(cwd, plan.slug);
    assert.match(absent.output, new RegExp(`^writeLock: absent path=${escapeRe(lockDir)}$`, "m"));
    assert.doesNotMatch(absent.output, /ageMs=/);

    mkdirSync(lockDir, { recursive: true });
    const present = runGoalplanCli(
      parseGoalplanCliArgs(["show", "--slug", plan.slug, "--cwd", cwd], cwd) as GoalplanCliArgs,
    );
    assert.equal(present.code, 0);
    assert.match(present.output, new RegExp(`^writeLock: present path=${escapeRe(lockDir)} ageMs=\\d+(?:\\.\\d+)?$`, "m"));

  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

function legacyPlan(schemaVersion: undefined | 2): Goalplan {
  const plan = buildGoalplan({ objective: `legacy selector ${schemaVersion ?? 1}` });
  if (schemaVersion === undefined) delete plan.schemaVersion;
  else plan.schemaVersion = schemaVersion;
  plan.workPhases = [
    { id: "wp-a", title: "A", status: "pending", tasks: [{ id: "a1", title: "A1", status: "pending" }], criteriaIds: [] },
    { id: "wp-b", title: "B", status: "in_progress", tasks: [{ id: "b1", title: "B1", status: "done" }], criteriaIds: [] },
    { id: "wp-c", title: "C", status: "pending", tasks: [{ id: "c1", title: "C1", status: "pending" }], criteriaIds: [] },
  ];
  plan.activeWorkPhaseId = "ghost";
  return plan;
}

test("legacy selectors with a stale cursor keep task order and advance from the running phase", () => {
  for (const version of [undefined, 2] as const) {
    const plan = legacyPlan(version);
    assert.ok(plan.workPhases.every(w => !("dependsOn" in w) && w.tasks.every(t => !("dependsOn" in t))));
    assert.equal(nextOpenTask(plan)?.wp.id, "wp-a");
    assert.equal(nextOpenTask(plan)?.task.id, "a1");
    assert.equal(effectiveActiveWorkPhaseId(plan), "wp-b");
    const result = advanceWorkPhase(plan);
    assert.equal(result.kind, "ok");
    assert.equal(result.closedId, "wp-b");
    assert.equal(result.plan.activeWorkPhaseId, "wp-c");
    assert.deepEqual(result.plan.workPhases.map(w => w.status), ["pending", "done", "in_progress"]);
    assert.deepEqual(result.plan.workPhases.map(w => w.tasks.map(t => t.status)), [["pending"], ["done"], ["pending"]]);
    plan.activeWorkPhaseId = "wp-a";
    assert.equal(effectiveActiveWorkPhaseId(plan), "wp-a");
    plan.activeWorkPhaseId = null;
    plan.workPhases[1].status = "done";
    assert.equal(effectiveActiveWorkPhaseId(plan), "wp-a");
  }
});
