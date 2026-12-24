/**
 * index-isolation.test.ts: another build cannot empty this build's recall index
 * (devlog/_plan/261224_hookless_loop/010_recall_index.md).
 *
 * Builds up to 0.2.48 and sibling plugins share recall/index.sqlite and replace
 * whatever another schema wrote there. These tests run such a build next to the
 * current index, and check that opening an index never destroys one.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { IndexSchemaError, INDEX_SCHEMA_VERSION, indexPath, legacyIndexPath, openIndex, openIndexReadOnly, resetIndex } from "../src/index-db.ts";
import { ingest } from "../src/ingest.ts";
import { searchChat } from "../src/chat-search.ts";
import { checkRecallIndex } from "../../cxc-ops/src/doctor.ts";
import { buildCodexHome } from "./fixtures.ts";

function withRoot(fn: (root: string) => void | Promise<void>): () => Promise<void> {
  return async () => {
    const root = mkdtempSync(join(tmpdir(), "recall-isolation-"));
    try {
      await fn(root);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  };
}

function sha256(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

/** A foreign index file; version null leaves out the meta table. */
function writeForeignIndex(path: string, version: string | null): void {
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  if (version !== null) {
    db.exec("CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)");
    db.prepare("INSERT INTO meta VALUES ('schema_version', ?)").run(version);
  }
  db.exec("CREATE TABLE notes (body TEXT); INSERT INTO notes VALUES ('keep me')");
  db.close();
}

function counts(path: string): { schema: string; files: number; msgs: number } {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    const n = (table: string) => Number((db.prepare("SELECT COUNT(*) AS n FROM " + table).get() as { n: number }).n);
    const row = db.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get() as { value: string };
    return { schema: row.value, files: n("files"), msgs: n("msgs") };
  } finally {
    db.close();
  }
}

function fill(path: string, home: string): void {
  const db = openIndex(path);
  try {
    ingest(home, db, 0);
  } finally {
    db.close();
  }
}

test("the default index is named after its schema and is not the shared file", () => {
  const path = indexPath({ CODEXCLAW_HOME: "/store" });
  assert.ok(path.endsWith("index-v" + INDEX_SCHEMA_VERSION + ".sqlite"), path);
  assert.notEqual(path, legacyIndexPath("/store"));
  assert.equal(dirname(path), dirname(legacyIndexPath("/store")));
});

test("opening a file with any other schema throws and leaves it unchanged", withRoot((root) => {
  const cases: Array<[string, string | null, RegExp]> = [
    ["newer", "99", /newer schema 99.*left unchanged.*newer codexclaw build/],
    ["older", "2", /older schema 2.*left unchanged.*--rebuild/],
    ["words", "three", /unrecognized schema three.*left unchanged/],
    ["no-meta", null, /unrecognized schema \(none\).*left unchanged/],
  ];
  for (const [name, version, message] of cases) {
    const path = join(root, name, "index.sqlite");
    writeForeignIndex(path, version);
    const before = sha256(path);
    assert.throws(() => openIndex(path), (err: unknown) => err instanceof IndexSchemaError && message.test(err.message), name);
    assert.equal(sha256(path), before, name);
    assert.deepEqual(readdirSync(dirname(path)), ["index.sqlite"], name);
  }
}));

test("rebuild refuses a newer schema and a busy file, and replaces an older or damaged one", withRoot((root) => {
  const newer = join(root, "newer.sqlite");
  writeForeignIndex(newer, "99");
  const before = sha256(newer);
  assert.throws(() => resetIndex(newer), IndexSchemaError);
  assert.equal(sha256(newer), before);

  const older = join(root, "older.sqlite");
  writeForeignIndex(older, "2");
  const holder = new DatabaseSync(older);
  holder.exec("BEGIN EXCLUSIVE");
  try {
    assert.throws(() => resetIndex(older), /locked/, "a busy file is reported, not deleted");
  } finally {
    holder.exec("ROLLBACK");
    holder.close();
  }
  assert.equal(schemaOf(older), "2");
  resetIndex(older);
  assert.deepEqual(counts(older), { schema: INDEX_SCHEMA_VERSION, files: 0, msgs: 0 });

  const damaged = join(root, "damaged.sqlite");
  writeFileSync(damaged, "this is a text file, not a database\n".repeat(200));
  assert.throws(() => openIndex(damaged), /not a database/);
  resetIndex(damaged);
  assert.deepEqual(counts(damaged), { schema: INDEX_SCHEMA_VERSION, files: 0, msgs: 0 });
}));

function schemaOf(path: string): string {
  const db = new DatabaseSync(path, { readOnly: true });
  try {
    return (db.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get() as { value: string }).value;
  } finally {
    db.close();
  }
}

/** Reports ready, waits for its stdin to close, then opens the index once. */
const OPENER = [
  "const { openIndex } = await import(process.argv[1]);",
  "process.stdout.write('ready\\n');",
  "for await (const _ of process.stdin) { /* wait for the parent */ }",
  "try { openIndex(process.argv[2]).close(); } catch (err) { process.stderr.write(err.name + ': ' + err.message); process.exitCode = 3; }",
].join("\n");

function startOpener(path: string): { ready: Promise<void>; go: () => void; done: Promise<{ code: number | null; stderr: string }> } {
  const child = spawn(process.execPath, ["--input-type=module", "-e", OPENER, new URL("../src/index-db.ts", import.meta.url).href, path]);
  let stderr = "";
  child.stderr.on("data", (d) => { stderr += String(d); });
  const done = new Promise<{ code: number | null; stderr: string }>((res, rej) => {
    child.on("error", rej);
    child.on("close", (code) => res({ code, stderr }));
  });
  const ready = new Promise<void>((res) => {
    child.stdout.once("data", () => res());
    child.once("close", () => res()); // a child that dies early is judged by its exit code
  });
  return { ready, go: () => child.stdin.end(), done };
}

test("processes that create the same index together never meet a half-built one", withRoot(async (root) => {
  for (let round = 0; round < 3; round += 1) {
    const path = join(root, "round-" + round, "index.sqlite");
    const openers = Array.from({ length: 6 }, () => startOpener(path));
    await Promise.all(openers.map((o) => o.ready));
    for (const o of openers) o.go();
    for (const result of await Promise.all(openers.map((o) => o.done))) {
      if (result.code === 0) continue;
      // Known limit: the switch to write-ahead logging can report a lock.
      assert.match(result.stderr, /database is locked/);
      const retry = startOpener(path);
      retry.go();
      const again = await retry.done;
      assert.equal(again.code, 0, again.stderr);
    }
    assert.equal(counts(path).schema, INDEX_SCHEMA_VERSION);
    const db = openIndexReadOnly(path);
    try {
      assert.equal(Number((db.prepare("PRAGMA auto_vacuum").get() as { auto_vacuum: number }).auto_vacuum), 2);
    } finally {
      db.close();
    }
  }
}));

/** Every home variable points into the temporary root; process.env is never spread. */
function isolatedEnv(root: string, codexHome: string): Record<string, string> {
  const env: Record<string, string> = {
    PATH: process.env.PATH ?? "",
    HOME: root,
    USERPROFILE: root,
    CODEX_HOME: codexHome,
    CURSOR_HOME: codexHome,
    CODEXCLAW_HOME: join(root, "store"),
  };
  // Node cannot start on Windows without it.
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
  return env;
}

/** Shared and current index, both filled from one synthetic Codex home. */
function setUpBothIndexes(root: string): { env: Record<string, string>; home: string; shared: string; current: string } {
  const home = join(root, "codex");
  mkdirSync(home);
  buildCodexHome(home);
  const env = isolatedEnv(root, home);
  const shared = legacyIndexPath(env.CODEXCLAW_HOME);
  const current = indexPath(env);
  fill(shared, home);
  fill(current, home);
  for (const path of [shared, current]) assert.ok(counts(path).msgs > 0, "sanity: " + path + " starts with messages");
  return { env, home, shared, current };
}

/** What claudeclaw 0.1.0 does in dist/index-db.js:90-111 when it opens the shared index. */
const OLD_BUILD = [
  "import { DatabaseSync } from 'node:sqlite';",
  "import { join } from 'node:path';",
  "const db = new DatabaseSync(join(process.env.CODEXCLAW_HOME, 'recall', 'index.sqlite'));",
  "const schema = 'CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);'",
  "  + 'CREATE TABLE IF NOT EXISTS files (path TEXT PRIMARY KEY);'",
  "  + 'CREATE TABLE IF NOT EXISTS msgs (id INTEGER PRIMARY KEY, text TEXT);';",
  "db.exec(schema);",
  "const row = db.prepare(\"SELECT value FROM meta WHERE key = 'schema_version'\").get();",
  "if (row?.value !== '2') {",
  "  db.exec('DROP TRIGGER IF EXISTS msgs_ai; DROP TRIGGER IF EXISTS msgs_ad; DROP TABLE IF EXISTS msgs_fts; DROP TABLE IF EXISTS msgs_tri;');",
  "  db.exec('DROP TABLE IF EXISTS msgs; DROP TABLE IF EXISTS files; DROP TABLE IF EXISTS meta;');",
  "  db.exec(schema);",
  "  db.exec(\"INSERT INTO meta VALUES ('schema_version', '2')\");",
  "}",
  "db.close();",
].join("\n");

test("an older build empties only the shared file (self-contained copy of its behaviour)", withRoot((root) => {
  const { env, home, shared, current } = setUpBothIndexes(root);
  const nowMs = Date.now(); // relevance scores include recency
  const search = () => searchChat("trigram", { home, indexPath: current, days: 0, noRefresh: true, nowMs });
  const hits = search().hits;
  assert.ok(hits.length > 0);
  const before = sha256(current);

  const run = spawnSync(process.execPath, ["--input-type=module", "-e", OLD_BUILD], { env, encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(counts(shared), { schema: "2", files: 0, msgs: 0 }, "the fixture really destroys the shared index");

  assert.equal(sha256(current), before);
  const after = search();
  assert.equal(after.mode, "index");
  assert.deepEqual(after.hits, hits);
}));

/** Path and hash of every file below dir. */
function listing(dir: string): string[] {
  return (readdirSync(dir, { recursive: true, withFileTypes: true }))
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name))
    .map((p) => relative(dir, p) + " " + sha256(p))
    .sort();
}

const OLD_DIST = process.env.CXC_OLD_RECALL_DIST;

test("an older build empties only the shared file (real build)", {
  skip: OLD_DIST ? false : "set CXC_OLD_RECALL_DIST to the recall/dist directory of an older build",
}, async (t) => {
  await withRoot((root) => {
    const oldDist = OLD_DIST as string;
    const { env, home, shared, current } = setUpBothIndexes(root);
    const oldComponents = join(oldDist, "..", "..");
    const installed = listing(oldComponents);
    const start = { shared: counts(shared), current: counts(current) };
    const before = sha256(current);
    t.diagnostic("start " + JSON.stringify(start) + " current sha256 " + before);

    const runOld = (args: string[], input = "") => {
      const run = spawnSync(process.execPath, [join(oldDist, "cli.js"), ...args], { env, input, encoding: "utf8", cwd: root });
      assert.equal(run.status, 0, args.join(" ") + ": " + run.stderr);
      assert.equal(sha256(current), before, "current index after old " + args.join(" "));
      t.diagnostic("old " + args.join(" ") + ": exit 0, shared " + JSON.stringify(counts(shared)) + ", current sha256 unchanged");
      return run.stdout;
    };
    runOld(["hook", "session-start"], JSON.stringify({ cwd: "/proj/alpha", source: "startup" }));
    assert.deepEqual(counts(shared), { schema: "2", files: 0, msgs: 0 });
    assert.match(runOld(["chat", "search", "trigram", "--days", "0"]), /trigram/);
    runOld(["chat", "index", "--rebuild"]);
    assert.equal(counts(shared).schema, "2");

    const after = searchChat("trigram", { home, indexPath: current, days: 0, noRefresh: true });
    assert.equal(after.mode, "index");
    assert.ok(after.hits.length > 0);
    assert.deepEqual(counts(current), start.current);
    assert.deepEqual(listing(oldComponents), installed, "the installed older build was only read");
    t.diagnostic("current build search: mode " + after.mode + ", " + after.hits.length + " hits; " + installed.length + " installed files unchanged");
  })();
});

test("an empty index answers a read-only search from the raw scan, and says so", withRoot((root) => {
  const home = join(root, "codex");
  mkdirSync(home);
  buildCodexHome(home);
  const idx = join(root, "sidecar", "index.sqlite");
  openIndex(idx).close();
  const scan = searchChat("trigram", { home, indexPath: idx, days: 0, scan: true });
  assert.ok(scan.hits.length > 0);

  const readOnly = searchChat("trigram", { home, indexPath: idx, days: 0, noRefresh: true });
  assert.equal(readOnly.mode, "scan");
  assert.deepEqual(readOnly.hits, scan.hits);
  assert.match(readOnly.warnings[0] ?? "", /index is empty although \d+ session files exist.*served by scan/);
  assert.equal(counts(idx).files, 0, "a read-only search does not fill the index");

  // A read-write open that fails falls back to a read-only one: same rule.
  const holder = new DatabaseSync(idx);
  holder.exec("PRAGMA journal_mode = DELETE");
  holder.exec("BEGIN IMMEDIATE");
  try {
    const blocked = searchChat("trigram", { home, indexPath: idx, days: 0 });
    assert.equal(blocked.mode, "scan");
    assert.deepEqual(blocked.hits, scan.hits);
    assert.match(blocked.warnings[0] ?? "", /index is empty although.*opened read-only.*served by scan/);
  } finally {
    holder.exec("ROLLBACK");
    holder.close();
  }

  // Nothing to find: the empty index is the right answer.
  const bare = join(root, "bare");
  mkdirSync(bare);
  const none = searchChat("trigram", { home: bare, indexPath: idx, days: 0, noRefresh: true });
  assert.equal(none.mode, "index");
  assert.equal(none.hits.length, 0);
  assert.ok(!none.warnings.some((w) => /index is empty/.test(w)), JSON.stringify(none.warnings));
}));

test("doctor recall-index reports each state with a repair that fits it", withRoot((root) => {
  const home = join(root, "codex");
  mkdirSync(home);
  buildCodexHome(home);
  const bare = join(root, "bare");
  mkdirSync(bare);
  let n = 0;
  /** A new store whose current index is prepared by the callback. */
  const store = (prepare?: (idx: string) => void): string => {
    const dir = join(root, "store-" + n++);
    mkdirSync(join(dir, "recall"), { recursive: true });
    prepare?.(indexPath({ CODEXCLAW_HOME: dir }));
    return dir;
  };
  const expect = (dir: string, codexHome: string, severity: string, evidence: RegExp, repair?: string) => {
    const check = checkRecallIndex(dir, codexHome);
    assert.equal(check.name, "recall-index");
    assert.equal(check.severity, severity, check.evidence);
    assert.match(check.evidence, evidence);
    assert.equal(check.repair, repair);
  };
  const empty = (idx: string) => openIndex(idx).close();

  const absent = store();
  expect(absent, bare, "PASS", /^unused: no index and no Codex sessions under /);
  expect(absent, home, "PASS", /^not built yet: 4 session files available; the first cxc chat search builds .*index-v\d+\.sqlite$/);
  assert.equal(existsSync(indexPath({ CODEXCLAW_HOME: absent })), false, "doctor never creates the index");
  expect(store(empty), bare, "PASS", /^unused: index exists, no Codex sessions to index$/);
  expect(store(empty), home, "WARN", /^index is empty although 4 session files exist \(last ingest never\)$/, "cxc chat index");
  expect(store((idx) => {
    fill(idx, home);
    const db = openIndex(idx);
    db.exec("DELETE FROM msgs");
    db.close();
  }), home, "WARN", /^index lists 4 sessions but holds no messages$/, "cxc chat index --rebuild");
  expect(store((idx) => writeForeignIndex(idx, "99")), home, "WARN", /has newer schema 99; left unchanged$/, "update codexclaw");
  expect(store((idx) => writeForeignIndex(idx, "2")), home, "WARN", /has older schema 2; left unchanged$/, "cxc chat index --rebuild");
  expect(store((idx) => writeForeignIndex(idx, null)), home, "WARN", /has unrecognized schema \(none\); left unchanged$/, "cxc chat index --rebuild");
  expect(store((idx) => writeFileSync(idx, "not a database ".repeat(100))), home, "WARN", /not a database \(SQLite code 26\)$/, "cxc chat index --rebuild");
  expect(store((idx) => {
    empty(idx);
    const bytes = readFileSync(idx);
    bytes.fill(0xff, 100, 4096); // page 1 after the file header: the schema table itself
    writeFileSync(idx, bytes);
  }), home, "WARN", /cannot be read: .* \(SQLite code 11\)$/, "cxc chat index --rebuild");
  const ready = store((idx) => fill(idx, home));
  expect(ready, home, "PASS", /^4 sessions, \d+ messages, last ingest \d{4}-/);

  // The old shared file is mentioned in every state, and never changes the verdict.
  const oldNote = /Old shared index .*index\.sqlite \(0\.0 MB\) is no longer used by this build; older codexclaw builds and sibling plugins may still use it\.$/;
  for (const dir of [absent, ready]) {
    writeForeignIndex(legacyIndexPath(dir), "2");
    const before = sha256(legacyIndexPath(dir));
    expect(dir, home, "PASS", oldNote);
    assert.equal(sha256(legacyIndexPath(dir)), before);
  }
  assert.equal(checkRecallIndex(absent, home, null).severity, "PASS");
}));

const RETRY = "check access to the file and its directory, then retry: cxc doctor";

/** A store with a filled, healthy index, and the path of that index. */
function filledStore(root: string): { home: string; store: string; idx: string } {
  const home = join(root, "codex");
  mkdirSync(home);
  buildCodexHome(home);
  const store = join(root, "store");
  const idx = indexPath({ CODEXCLAW_HOME: store });
  fill(idx, home);
  return { home, store, idx };
}

test("doctor does not recommend a rebuild for a locked index", withRoot((root) => {
  const { home, store, idx } = filledStore(root);
  const holder = new DatabaseSync(idx);
  try {
    holder.exec("PRAGMA journal_mode = DELETE");
    holder.exec("BEGIN EXCLUSIVE");
    const check = checkRecallIndex(store, home);
    assert.equal(check.severity, "WARN", check.evidence);
    assert.match(check.evidence, /cannot be read: database is locked \(SQLite code 5\)$/);
    assert.equal(check.repair, RETRY);
    holder.exec("ROLLBACK");
  } finally {
    holder.close();
  }
  assert.equal(checkRecallIndex(store, home).severity, "PASS", "the index was healthy all along");
}));

// Windows ignores directory modes, and root bypasses them.
const NO_MODES = process.platform === "win32" || process.getuid?.() === 0;

test("doctor does not recommend a rebuild for a read-only or forbidden index", {
  skip: NO_MODES ? "file modes are not enforced here" : false,
}, withRoot((root) => {
  const { home, store, idx } = filledStore(root);
  const dir = dirname(idx);
  const expectRetry = (evidence: RegExp) => {
    const check = checkRecallIndex(store, home);
    assert.equal(check.severity, "WARN", check.evidence);
    assert.match(check.evidence, evidence);
    assert.equal(check.repair, RETRY);
  };
  try {
    chmodSync(dir, 0o500); // WAL needs to create its -shm file next to the index
    expectRetry(/cannot be read: .*readonly database \(SQLite code 8\)$/);
    chmodSync(dir, 0o700);
    chmodSync(idx, 0o000);
    expectRetry(/cannot be read: unable to open database file \(SQLite code 14\)$/);
  } finally {
    chmodSync(dir, 0o700);
    chmodSync(idx, 0o600);
  }
  assert.equal(checkRecallIndex(store, home).severity, "PASS", "the index was healthy all along");
}));

test("doctor accepts sessions that contain no messages", withRoot((root) => {
  const home = join(root, "codex");
  const day = join(home, "sessions", "2026", "01", "02");
  mkdirSync(day, { recursive: true });
  const id = "0199aaaa-0000-7000-8000-000000000001";
  writeFileSync(
    join(day, "rollout-2026-01-02T01-00-00-" + id + ".jsonl"),
    JSON.stringify({ timestamp: "2026-01-02T01:00:00.000Z", type: "session_meta", payload: { id, cwd: "/proj/alpha" } }) + "\n",
  );
  const store = join(root, "store");
  const idx = indexPath({ CODEXCLAW_HOME: store });
  fill(idx, home);
  assert.deepEqual(counts(idx), { schema: INDEX_SCHEMA_VERSION, files: 1, msgs: 0 });
  const check = checkRecallIndex(store, home);
  assert.equal(check.severity, "PASS", check.evidence);
  assert.equal(check.evidence, "1 sessions indexed, none contains messages");
}));
