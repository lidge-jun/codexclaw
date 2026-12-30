import { validateManifest, MANIFEST_SCHEMA_VERSION } from "../src/reference-league.ts";
import {
  validateRecord,
  readLedger,
  appendRecord,
  LEDGER_SCHEMA_VERSION,
  type RuleImpactRecord,
} from "../src/rule-impact-ledger.ts";
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  checkObjectivePlateau,
  parseMetricLine,
  readExplicitObjectiveKind,
  readObjectiveKind,
  readObjectiveMetrics,
  recordMetricsFromText,
  recordObjectiveMetric,
  writeObjectiveKind,
} from "../src/metrics.ts";
import { runMetricCli } from "../src/metric-cli.ts";
import { STATE_DIR } from "../src/state.ts";

function freshCwd(t: TestContext): string {
  const cwd = mkdtempSync(join(tmpdir(), "codexclaw-metrics-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return cwd;
}

test("recordObjectiveMetric: appends metric rows with baseline and best", (t) => {
  const cwd = freshCwd(t);
  const first = recordObjectiveMetric(cwd, {
    sessionId: "s1",
    metricName: "score",
    value: 10,
    source: "operator-entered",
    now: () => "2026-07-01T00:00:00.000Z",
  });
  const second = recordObjectiveMetric(cwd, {
    sessionId: "s1",
    metricName: "score",
    value: 12,
    source: "operator-entered",
    now: () => "2026-07-01T00:01:00.000Z",
  });
  assert.equal(first.baseline, 10);
  assert.equal(first.best, 10);
  assert.equal(second.baseline, 10);
  assert.equal(second.best, 12);
  assert.equal(readObjectiveMetrics(cwd, "s1").length, 2);
  assert.ok(existsSync(join(cwd, STATE_DIR, "metrics.jsonl")));
});

test("objective kind: defaults satisfy, infers maximize from session metrics, explicit wins", (t) => {
  const cwd = freshCwd(t);
  assert.equal(readObjectiveKind(cwd, "s2"), "satisfy");
  writeFileSync(join(cwd, "evaluate.sh"), "#!/bin/sh\n");
  assert.equal(readObjectiveKind(cwd, "s2"), "satisfy", "a stale cwd-level harness alone must not flip a session to maximize");
  writeObjectiveKind(cwd, "s2", "satisfy");
  assert.equal(readExplicitObjectiveKind(cwd, "s2"), "satisfy");
  assert.equal(readObjectiveKind(cwd, "s2"), "satisfy");

  recordObjectiveMetric(cwd, { sessionId: "s3", metricName: "score", value: 1, source: "operator-entered" });
  assert.equal(readObjectiveKind(cwd, "s3"), "maximize");
});

test("parseMetricLine and ingest: records METRIC name=value lines only", (t) => {
  const cwd = freshCwd(t);
  assert.deepEqual(parseMetricLine("METRIC score=12.5"), { metricName: "score", value: 12.5 });
  assert.equal(parseMetricLine("not a metric"), null);
  const records = recordMetricsFromText(cwd, {
    sessionId: "s4",
    text: "hello\nMETRIC score=2\nMETRIC win-rate=0.75\n",
    source: "evaluate.sh",
  });
  assert.equal(records.length, 2);
  assert.deepEqual(readObjectiveMetrics(cwd, "s4").map((r) => r.metricName), ["score", "win-rate"]);
});

test("checkObjectivePlateau: flat/falling window arms; improving window does not", (t) => {
  const cwd = freshCwd(t);
  recordObjectiveMetric(cwd, { sessionId: "flat", metricName: "score", value: 10, source: "operator-entered" });
  recordObjectiveMetric(cwd, { sessionId: "flat", metricName: "score", value: 10, source: "operator-entered" });
  assert.equal(checkObjectivePlateau(cwd, "flat").flat, true);

  recordObjectiveMetric(cwd, { sessionId: "up", metricName: "score", value: 10, source: "operator-entered" });
  recordObjectiveMetric(cwd, { sessionId: "up", metricName: "score", value: 11, source: "operator-entered" });
  assert.equal(checkObjectivePlateau(cwd, "up").flat, false);
});

test("checkObjectivePlateau: ignores metric records from earlier work phases", (t) => {
  const cwd = freshCwd(t);
  recordObjectiveMetric(cwd, {
    sessionId: "phased",
    workPhaseId: "phase-1",
    metricName: "score",
    value: 10,
    source: "operator-entered",
  });
  recordObjectiveMetric(cwd, {
    sessionId: "phased",
    workPhaseId: "phase-2",
    metricName: "score",
    value: 10,
    source: "operator-entered",
  });

  assert.deepEqual(checkObjectivePlateau(cwd, "phased"), {
    flat: false,
    metricName: "score",
    values: [10],
  });
});

test("runMetricCli: record/show/kind/ingest", (t) => {
  const cwd = freshCwd(t);
  assert.equal(runMetricCli(["record", "--session", "cli", "--name", "score", "--value", "4", "--json"], cwd).code, 0);
  const show = runMetricCli(["show", "--session", "cli", "--json"], cwd);
  assert.equal(show.code, 0);
  assert.equal(JSON.parse(show.output).records.length, 1);

  const kind = runMetricCli(["kind", "--session", "cli", "satisfy", "--json"], cwd);
  assert.equal(kind.code, 0);
  assert.equal(JSON.parse(kind.output).kind, "satisfy");

  const ingest = runMetricCli(["ingest", "--session", "cli"], cwd, "METRIC score=5\n");
  assert.equal(ingest.code, 0);
  assert.match(ingest.output, /recorded 1/);
});

function makeRecord(overrides: Partial<RuleImpactRecord> = {}): RuleImpactRecord {
  return {
    id: "rec-1",
    ruleId: "DEV-CLASS-01",
    canonicalOwner: "dev",
    activationReason: "C2 work classified",
    violationFound: false,
    baselineMissed: false,
    addedTokenEstimate: 500,
    outcomeChanged: false,
    falseActivation: false,
    missedActivation: false,
    timestamp: "2026-08-15T00:00:00Z",
    ...overrides,
  };
}

test("impact records preserve order and recover from absent or corrupt ledgers", t => {
  const cwd = freshCwd(t);
  const path = join(cwd, "ledger.json");
  const empty = { schemaVersion: LEDGER_SCHEMA_VERSION, records: [] };
  assert.deepEqual(readLedger(path), empty);
  writeFileSync(path, "NOT JSON");
  assert.deepEqual(readLedger(path), empty);
  const rows = [makeRecord({ id: "r1" }), makeRecord({ id: "r2" })];
  for (const row of rows) {
    assert.deepEqual(validateRecord(row), []);
    appendRecord(path, row);
  }
  assert.deepEqual(readLedger(path).records, rows);
  assert.ok(validateRecord(null).length > 0);
  assert.ok(validateRecord(makeRecord({ ruleId: "" })).some(e => e.includes("ruleId")));
  assert.ok(validateRecord(makeRecord({ addedTokenEstimate: -1 })).some(e => e.includes("addedTokenEstimate")));
});

test("benchmark manifests require a supported schema and all collection fields", () => {
  const manifest = {
    schemaVersion: 1, repositories: [{ id: "ts-cli", name: "TypeScript CLI" }],
    tasks: [], harnesses: [], results: [],
  };
  assert.deepEqual(validateManifest(manifest), []);
  assert.ok(validateManifest(null).length > 0);
  assert.ok(validateManifest({ ...manifest, schemaVersion: 99 }).some(e => e.includes("schemaVersion")));
  const errors = validateManifest({ schemaVersion: MANIFEST_SCHEMA_VERSION });
  for (const key of ["repositories", "tasks", "harnesses", "results"]) assert.ok(errors.some(e => e.includes(key)));
});
