import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { openDbReadWrite } from "../src/sqlite.ts";
import {
  collectMemoryStatus,
  classifyMemoryError,
  formatMemoryStatus,
  type MemoryStatus,
} from "../src/memory-status.ts";

function makeHome(rows: Array<Record<string, unknown>> | null, opts: { columns?: string[] } = {}): string {
  const home = mkdtempSync(join(tmpdir(), "cxc-memstatus-"));
  if (rows === null) return home; // no store at all
  const db = openDbReadWrite(join(home, "memories_1.sqlite"));
  const columns = opts.columns ?? [
    "kind TEXT NOT NULL",
    "job_key TEXT NOT NULL",
    "status TEXT NOT NULL",
    "finished_at INTEGER",
    "retry_remaining INTEGER NOT NULL",
    "last_error TEXT",
  ];
  db.exec("CREATE TABLE jobs (" + columns.join(", ") + ")");
  for (const row of rows) {
    const keys = Object.keys(row);
    db.prepare(
      "INSERT INTO jobs (" + keys.join(", ") + ") VALUES (" + keys.map(() => "?").join(", ") + ")",
    ).run(...keys.map((k) => row[k] as never));
  }
  db.close();
  return home;
}

function assertObservationLimits(status: MemoryStatus): void {
  assert.equal(status.observationSource, "jobs-db");
  assert.equal(status.effectiveExtractionRoute, "unknown");
  assert.equal(status.startupGuardDecision, "unknown");
}

const observationCases = [
  { name: "empty", state: "ok", exit: 0 },
  { name: "success", state: "ok", exit: 0 },
  { name: "quota", state: "ok", exit: 0 },
  { name: "missing", state: "unavailable", exit: 1 },
  { name: "unsupported", state: "unsupported", exit: 0 },
  { name: "corrupt", state: "unsupported", exit: 0 },
  { name: "open-failure", state: "unavailable", exit: 1 },
] as const;

for (const scenario of observationCases) {
  test(`#191: ${scenario.name} jobs-db snapshot preserves unknown route/guard through the source CLI`, () => {
    const rows = scenario.name === "success"
      ? [{ kind: "memory_stage1", job_key: "a", status: "done", finished_at: 2000, retry_remaining: 3, last_error: null }]
      : scenario.name === "quota"
        ? [{ kind: "memory_stage1", job_key: "a", status: "error", finished_at: 2000, retry_remaining: 0, last_error: "429 quota exceeded" }]
        : [];
    const noDatabase = scenario.name === "missing" || scenario.name === "corrupt" || scenario.name === "open-failure";
    const home = makeHome(noDatabase ? null : rows,
      scenario.name === "unsupported" ? { columns: ["kind TEXT", "status TEXT"] } : {});
    try {
      const store = join(home, "memories_1.sqlite");
      if (scenario.name === "corrupt") writeFileSync(store, "this is not a database");
      if (scenario.name === "open-failure") mkdirSync(store);
      const beforeFiles = readdirSync(home).sort();
      const beforeStore = scenario.name === "missing" || scenario.name === "open-failure" ? null : readFileSync(store);
      const status = collectMemoryStatus(home);
      assert.equal(status.state, scenario.state);
      assertObservationLimits(status);
      if (scenario.name === "quota") assert.deepEqual(status.exhaustedByCause, { capacity: 1 });

      const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
      for (const json of [true, false]) {
        const child = spawnSync(process.execPath, [cli, "memory", "status", "--home", home, ...(json ? ["--json"] : [])], {
          cwd: home,
          env: { ...process.env, CODEX_HOME: home },
          encoding: "utf8",
          timeout: 10_000,
        });
        assert.ifError(child.error);
        assert.equal(child.status, scenario.exit, child.stderr);
        if (json) {
          const output = JSON.parse(child.stdout);
          assert.equal(output.state, scenario.state);
          assertObservationLimits(output);
          // The CLI adds the recall index size metric next to the host snapshot.
          const { recallIndex, footprint, ...snapshot } = output;
          assert.deepEqual(snapshot, status);
          assert.equal(typeof recallIndex.diskBytes, "number");
          assert.equal(typeof recallIndex.budgetBytes, "number");
          assert.equal(typeof footprint.totalBytes, "number");
        } else {
          assert.match(child.stdout, /observation: jobs-db; effective extraction route: unknown; startup guard decision: unknown/);
          assert.match(child.stdout, /job history does not establish the current route or guard decision/);
          if (scenario.state !== "ok") assert.match(child.stdout, new RegExp(`memory pipeline: ${scenario.state}`));
          if (scenario.name === "empty") assert.match(child.stdout, /jobs: none recorded/);
        }
      }
      assert.deepEqual(readdirSync(home).sort(), beforeFiles, "status must not create files");
      if (beforeStore) assert.deepEqual(readFileSync(store), beforeStore, "status must not modify the store");
    } finally {
      rmSync(home, { recursive: true, force: true });
    }
  });
}

test("#187: a healthy store reports per-kind counts and the newest success", () => {
  const home = makeHome([
    { kind: "memory_stage1", job_key: "a", status: "done", finished_at: 1000, retry_remaining: 3, last_error: null },
    { kind: "memory_stage1", job_key: "b", status: "done", finished_at: 2000, retry_remaining: 3, last_error: null },
    { kind: "memory_consolidate_global", job_key: "c", status: "done", finished_at: 1500, retry_remaining: 3, last_error: null },
  ]);
  try {
    const status = collectMemoryStatus(home);
    assert.equal(status.state, "ok");
    assert.equal(status.exhausted, 0);
    assert.equal(status.lastSuccessAt, 2000);
    assert.deepEqual(
      status.jobs.map((j) => j.kind + "/" + j.status + "=" + j.count).sort(),
      ["memory_consolidate_global/done=1", "memory_stage1/done=2"],
    );
    assert.match(status.storePath ?? "", /memories_1\.sqlite$/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("#187: only retry_remaining=0 errors count as exhausted, bucketed by cause", () => {
  const home = makeHome([
    { kind: "memory_stage1", job_key: "a", status: "error", finished_at: 10, retry_remaining: 0, last_error: "context window exceeded" },
    { kind: "memory_stage1", job_key: "b", status: "error", finished_at: 11, retry_remaining: 0, last_error: "429 rate limit" },
    { kind: "memory_stage1", job_key: "c", status: "error", finished_at: 12, retry_remaining: 2, last_error: "transient" },
  ]);
  try {
    const status = collectMemoryStatus(home, 12);
    assert.equal(status.exhausted, 2, "the retryable error must not be counted");
    assert.deepEqual(status.exhaustedByCause, { "context-window": 1, capacity: 1 });
    assert.match(formatMemoryStatus(status), /exhausted \(host will not retry\): 2/);
    assert.equal(status.exhaustedRecent, 2);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("a standing exhausted pile is split into recent and inert in the status", () => {
  const day = 86_400;
  const now = 200 * day;
  const rows = [];
  for (let i = 0; i < 298; i += 1) {
    // Most of the pile is months old; three jobs failed this week.
    const finished = i < 3 ? now - day : now - (100 + (i % 50)) * day;
    rows.push({ kind: "memory_stage1", job_key: "t" + i, status: "error", finished_at: finished, retry_remaining: 0, last_error: "context window exceeded" });
  }
  rows.push({ kind: "memory_stage1", job_key: "ok", status: "done", finished_at: now - 3600, retry_remaining: 3, last_error: null });
  const home = makeHome(rows);
  try {
    const status = collectMemoryStatus(home, now);
    assert.equal(status.exhausted, 298);
    assert.equal(status.exhaustedRecent, 3);
    assert.equal(status.exhaustedInert, 295);
    const text = formatMemoryStatus(status, now);
    assert.match(text, /exhausted \(host will not retry\): 298/);
    assert.match(text, /inert \(stage-1, finished over 90 days ago\): 295/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("#187: a missing store is unavailable, not an empty pipeline", () => {
  const home = makeHome(null);
  try {
    const status = collectMemoryStatus(home);
    assert.equal(status.state, "unavailable");
    assert.equal(status.storePath, null);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("#187: an unfamiliar schema reports unsupported instead of guessing", () => {
  const home = makeHome([], { columns: ["kind TEXT NOT NULL", "status TEXT NOT NULL"] });
  try {
    const status = collectMemoryStatus(home);
    assert.equal(status.state, "unsupported");
    assert.match(status.detail, /missing column\(s\)/);
    assert.match(status.detail, /retry_remaining/);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("#187: a corrupt store file is unavailable, never a throw", () => {
  const home = mkdtempSync(join(tmpdir(), "cxc-memstatus-bad-"));
  writeFileSync(join(home, "memories_1.sqlite"), "this is not a database");
  try {
    const status = collectMemoryStatus(home);
    assert.ok(status.state !== "ok", "a corrupt store must not report ok");
    assert.equal(status.exhausted, 0);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("#187: error classification is coarse and falls through rather than asserting a cause", () => {
  assert.equal(classifyMemoryError("context window exceeded"), "context-window");
  assert.equal(classifyMemoryError("input context length is too long"), "context-window");
  assert.equal(classifyMemoryError("429 Too Many Requests"), "capacity");
  assert.equal(classifyMemoryError("over quota"), "capacity");
  assert.equal(classifyMemoryError("incomplete response from model"), "incomplete-response");
  assert.equal(classifyMemoryError("stream closed before completion"), "stream-closed");
  assert.equal(classifyMemoryError("something nobody has seen"), "other");
  assert.equal(classifyMemoryError(null), "unknown");
  assert.equal(classifyMemoryError(""), "unknown");
});

