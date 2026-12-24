/**
 * index-db.ts — sidecar FTS index for instant full-history chat recall.
 *
 * The index is a rebuildable DERIVED CACHE owned by codexclaw. It lives outside
 * ~/.codex (source of truth, never written) at $CODEXCLAW_HOME ?? ~/.codexclaw,
 * under recall/index-v<schema>.sqlite. Deleting it costs only a rebuild.
 *
 * One file per schema: every build up to 0.2.48, and sibling plugins, share
 * recall/index.sqlite and replace whatever another schema wrote there. This build
 * never opens that file. Opening an index never drops, deletes or downgrades it:
 * a file with any other schema is refused and left unchanged. Only an explicit
 * rebuild replaces a file, and even that refuses a newer schema.
 *
 * Sync model: msgs is the content table; msgs_fts (unicode61) and msgs_tri
 * (trigram, CJK-capable) are external-content FTS5 tables kept in lockstep by
 * triggers — the documented FTS5 pattern that cannot desync on plain
 * INSERT/DELETE (verified with integrity-check in the WP2 spike).
 *
 * Size (261022 memory size budget): the index is held under a byte budget
 * (index-budget.ts). Schema v3 records per-file text bytes and an eviction flag,
 * and is created with auto_vacuum=INCREMENTAL so pages freed by eviction are
 * returned to the filesystem instead of sitting in the freelist forever. Both FTS
 * tables stay detail=full: the trigram lane answers multi-character substring
 * queries, which FTS5 refuses as phrase queries under detail=column/none.
 */
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { chmodSync, mkdirSync, existsSync, rmSync, statSync } from "node:fs";
import { openDbReadOnly, openDbReadWrite, type RwDb } from "./sqlite.ts";

export const INDEX_SCHEMA_VERSION = "3";

export function codexclawHome(env: Record<string, string | undefined> = process.env): string {
  const fromEnv = env["CODEXCLAW_HOME"];
  return fromEnv && fromEnv.trim() !== "" ? fromEnv : join(homedir(), ".codexclaw");
}

/** One file per schema: a build with another schema can never open this one by default. */
export function indexPath(env: Record<string, string | undefined> = process.env): string {
  return join(codexclawHome(env), "recall", `index-v${INDEX_SCHEMA_VERSION}.sqlite`);
}

/** The file every build up to 0.2.48 shares. Reported by doctor, never opened or removed. */
export function legacyIndexPath(root: string = codexclawHome()): string {
  return join(root, "recall", "index.sqlite");
}

/**
 * How often a thread has already been auto-injected into a session. Written and
 * read by the hook path ALONE (hook.ts) so explicit `cxc chat/memory search`
 * stays deterministic; nothing in the search core touches this table.
 */
const HIT_COUNTS_DDL = `
CREATE TABLE IF NOT EXISTS recall_hit_counts (
  ref TEXT PRIMARY KEY,
  hit_count INTEGER NOT NULL DEFAULT 0,
  last_hit_at TEXT NOT NULL
);
`;

/**
 * files.text_bytes is the UTF-8 size of the text this file contributed to msgs;
 * files.evicted marks a session whose messages were dropped by the size budget.
 * An evicted row keeps its metadata (cwd, thread, date, fingerprint) so the
 * SessionStart session list and freshness checks still see it, and so an
 * unchanged evicted file is not parsed again on the next refresh.
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS files (
  path TEXT PRIMARY KEY,
  mtime_ms INTEGER NOT NULL,
  size INTEGER NOT NULL,
  thread_id TEXT,
  cwd TEXT,
  source TEXT NOT NULL,
  date TEXT NOT NULL,
  bytes_ingested INTEGER NOT NULL DEFAULT 0,
  last_ord INTEGER NOT NULL DEFAULT 0,
  repo_key TEXT,
  text_bytes INTEGER NOT NULL DEFAULT 0,
  evicted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_files_repo_key ON files(repo_key);
CREATE INDEX IF NOT EXISTS idx_files_evict ON files(evicted, mtime_ms);
CREATE TABLE IF NOT EXISTS msgs (
  id INTEGER PRIMARY KEY,
  path TEXT NOT NULL,
  ord INTEGER NOT NULL,
  ts TEXT NOT NULL,
  role TEXT NOT NULL,
  match_field TEXT NOT NULL,
  synthetic INTEGER NOT NULL,
  text TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_msgs_path ON msgs(path);
CREATE INDEX IF NOT EXISTS idx_msgs_ts ON msgs(ts DESC);
CREATE VIRTUAL TABLE IF NOT EXISTS msgs_fts USING fts5(
  text, content='msgs', content_rowid='id', tokenize='unicode61'
);
CREATE VIRTUAL TABLE IF NOT EXISTS msgs_tri USING fts5(
  text, content='msgs', content_rowid='id', tokenize='trigram'
);
CREATE TRIGGER IF NOT EXISTS msgs_ai AFTER INSERT ON msgs BEGIN
  INSERT INTO msgs_fts(rowid, text) VALUES (new.id, new.text);
  INSERT INTO msgs_tri(rowid, text) VALUES (new.id, new.text);
END;
CREATE TRIGGER IF NOT EXISTS msgs_ad AFTER DELETE ON msgs BEGIN
  INSERT INTO msgs_fts(msgs_fts, rowid, text) VALUES ('delete', old.id, old.text);
  INSERT INTO msgs_tri(msgs_tri, rowid, text) VALUES ('delete', old.id, old.text);
END;
${HIT_COUNTS_DDL}`;

/** WAL is truncated back to this after each checkpoint, so it cannot keep a burst's size. */
export const WAL_SIZE_LIMIT_BYTES = 4 * 1024 * 1024;

export type SchemaRelation = "empty" | "current" | "older" | "newer" | "unrecognized";

/**
 * Strict schema read. Unlike storedVersion it lets SQLite errors through, so a
 * locked or damaged file is never mistaken for an empty one.
 */
export function readSchema(db: RwDb): { relation: SchemaRelation; found: string | null } {
  const tables = (db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table'").all() as Array<{ name: string }>)
    .map((t) => t.name);
  if (tables.length === 0) return { relation: "empty", found: null };
  const row = tables.includes("meta")
    ? db.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get() as { value?: unknown } | undefined
    : undefined;
  const found = row ? String(row.value) : null;
  if (found === INDEX_SCHEMA_VERSION) return { relation: "current", found };
  if (found === null || !/^\d+$/.test(found)) return { relation: "unrecognized", found };
  return { relation: Number(found) > Number(INDEX_SCHEMA_VERSION) ? "newer" : "older", found };
}

/** Thrown when a file holds a schema this build must not touch. */
export class IndexSchemaError extends Error {
  constructor(path: string, relation: SchemaRelation, found: string | null) {
    super(
      `recall index at ${path} has ${relation} schema ${found ?? "(none)"}, this build uses ${INDEX_SCHEMA_VERSION}; left unchanged. ` +
        (relation === "newer" ? "Use the newer codexclaw build" : "cxc chat index --rebuild replaces it"),
    );
    this.name = "IndexSchemaError";
  }
}

function storedVersion(db: RwDb): string | null {
  try {
    const row = db.prepare("SELECT value FROM meta WHERE key = 'schema_version'").get() as { value?: unknown } | undefined;
    return row && typeof row.value === "string" ? row.value : null;
  } catch {
    return null; // no meta table: a brand-new or foreign file
  }
}

type HitRow = { ref: string; hit_count: number; last_hit_at: string };

function readAllHitCounts(db: RwDb): HitRow[] {
  try {
    return (db.prepare("SELECT ref, hit_count, last_hit_at FROM recall_hit_counts").all() as Array<Record<string, unknown>>).map((r) => ({
      ref: String(r.ref),
      hit_count: Number(r.hit_count),
      last_hit_at: String(r.last_hit_at),
    }));
  } catch {
    return [];
  }
}

function restoreHitCounts(db: RwDb, rows: HitRow[]): void {
  if (rows.length === 0) return;
  const stmt = db.prepare("INSERT OR REPLACE INTO recall_hit_counts (ref, hit_count, last_hit_at) VALUES (?, ?, ?)");
  db.exec("BEGIN");
  try {
    for (const r of rows) stmt.run(r.ref, r.hit_count, r.last_hit_at);
    db.exec("COMMIT");
  } catch {
    db.exec("ROLLBACK");
  }
}

/**
 * Create every table and the version row in one transaction, so no process can
 * see tables without a version: openIndex would refuse such a file.
 */
function initFresh(db: RwDb): void {
  // auto_vacuum only takes effect when set before the first table exists.
  db.exec("PRAGMA auto_vacuum = INCREMENTAL");
  db.exec("BEGIN IMMEDIATE");
  try {
    // Another process may have finished first.
    if (readSchema(db).relation === "empty") {
      db.exec(SCHEMA);
      db.prepare("INSERT INTO meta (key, value) VALUES ('schema_version', ?)").run(INDEX_SCHEMA_VERSION);
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

/**
 * Open (creating directories/schema as needed) the sidecar index read-write.
 * Throws IndexSchemaError, leaving the file as it was, for any other schema.
 */
export function openIndex(path: string): RwDb {
  const dir = dirname(path);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  try { chmodSync(dir, 0o700); } catch { /* non-POSIX filesystem */ }
  const db = openDbReadWrite(path);
  try {
    db.exec("PRAGMA busy_timeout = 5000");
    if (readSchema(db).relation === "empty") initFresh(db);
    const { relation, found } = readSchema(db);
    if (relation !== "current") throw new IndexSchemaError(path, relation, found);
    db.exec("PRAGMA journal_mode = WAL");
    db.exec(`PRAGMA journal_size_limit = ${WAL_SIZE_LIMIT_BYTES}`);
    db.exec(SCHEMA); // restores a dropped recall_hit_counts table
  } catch (err) {
    db.close();
    throw err;
  }
  for (const file of [path, `${path}-wal`, `${path}-shm`]) {
    try { chmodSync(file, 0o600); } catch { /* sidecar absent or non-POSIX */ }
  }
  return db;
}

/** SQLite primary result codes that mean the file itself is damaged or not a database. */
const SQLITE_CORRUPT = 11;
const SQLITE_NOTADB = 26;

/** Primary SQLite result code of an error, or null when it did not come from SQLite. */
export function sqlitePrimaryCode(err: unknown): number | null {
  const code = (err as { errcode?: unknown } | null)?.errcode;
  // node:sqlite reports extended codes; the low byte is the primary one.
  return typeof code === "number" ? code & 0xff : null;
}

/** Only a damaged file is fixed by a rebuild; a locked or read-only one is healthy. */
export function isDamagedFileCode(code: number | null): boolean {
  return code === SQLITE_CORRUPT || code === SQLITE_NOTADB;
}

/**
 * Delete the index outright (cxc chat index --rebuild); the next open starts empty.
 * Refuses a newer schema, and rethrows any read error other than a damaged file
 * instead of deleting. This does not detect other users of the index: under WAL a
 * read succeeds while another process reads or writes, and the file is then replaced.
 */
export function resetIndex(path: string): void {
  let hits: HitRow[] = [];
  if (existsSync(path)) {
    const db = openDbReadWrite(path);
    try {
      db.exec("PRAGMA busy_timeout = 5000");
      const { relation, found } = readSchema(db);
      if (relation === "newer") throw new IndexSchemaError(path, relation, found);
      hits = readAllHitCounts(db);
    } catch (err) {
      if (!isDamagedFileCode(sqlitePrimaryCode(err))) throw err;
    } finally {
      db.close();
    }
  }
  for (const file of [`${path}-wal`, `${path}-shm`, path]) rmSync(file, { force: true });
  const fresh = openIndex(path);
  try {
    restoreHitCounts(fresh, hits);
  } finally {
    fresh.close();
  }
}

/** Whether the files table already carries `name` (false on any read failure). */
export function filesHasColumn(db: RwDb, name: string): boolean {
  try {
    const cols = db.prepare("PRAGMA table_info(files)").all() as Array<{ name?: unknown }>;
    return cols.some((c) => String(c.name) === name);
  } catch {
    return false;
  }
}

/**
 * Open an EXISTING index strictly read-only — no mkdir, no schema writes, no
 * WAL pragma. This is the path for `--no-refresh` queries, `--status`, and
 * read-only filesystems (sandboxes): a queryable stale index beats a raw scan.
 * It does not check the schema: a file openIndex refuses can still be queried this
 * way, so every reader must tolerate the v3 columns being absent.
 */
export function openIndexReadOnly(path: string): RwDb {
  if (!existsSync(path)) throw new Error(`no index at ${path}`);
  return openDbReadOnly(path);
}

export type IndexStatus = {
  path: string;
  files: number;
  msgs: number;
  lastIngestAt: string | null;
  /** Sessions whose messages the size budget dropped (metadata kept). */
  evictedFiles: number;
  /** Live database bytes: (page_count - freelist_count) * page_size. */
  dbBytes: number;
  /** What the file, WAL and shm occupy on disk right now. */
  diskBytes: number;
  schemaVersion: string | null;
};

// ─── recall_hit_counts accessors ────────────────────────────────────────────

/** Stable ref for a chat hit: its thread when known, else its rollout file. */
export function hitCountRef(threadId: string | null, file: string): string {
  return threadId ? `thread:${threadId}` : `file:${file}`;
}

/** Injection counts for the given refs; refs never injected are simply absent. */
export function readHitCounts(db: RwDb, refs: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  if (refs.length === 0) return counts;
  try {
    const holes = refs.map(() => "?").join(",");
    const rows = db
      .prepare(`SELECT ref, hit_count FROM recall_hit_counts WHERE ref IN (${holes})`)
      .all(...refs) as Array<{ ref: string; hit_count: number }>;
    for (const row of rows) counts.set(String(row.ref), Number(row.hit_count));
  } catch {
    // Table absent (pre-existing index opened read-only) — no history, no penalty.
  }
  return counts;
}

/** Increment the injection count for each ref, stamping when it last happened. */
export function bumpHitCounts(db: RwDb, refs: string[], atIso: string): void {
  if (refs.length === 0) return;
  const stmt = db.prepare(
    `INSERT INTO recall_hit_counts (ref, hit_count, last_hit_at) VALUES (?, 1, ?)
     ON CONFLICT(ref) DO UPDATE SET hit_count = hit_count + 1, last_hit_at = excluded.last_hit_at`,
  );
  for (const ref of refs) stmt.run(ref, atIso);
}

/** Live bytes the database holds, excluding free pages. */
export function usedDbBytes(db: RwDb): number {
  const pages = Number((db.prepare("PRAGMA page_count").get() as { page_count: number }).page_count);
  const free = Number((db.prepare("PRAGMA freelist_count").get() as { freelist_count: number }).freelist_count);
  const size = Number((db.prepare("PRAGMA page_size").get() as { page_size: number }).page_size);
  return Math.max(0, pages - free) * size;
}

/** Bytes the index occupies on disk (main file + WAL + shm); 0 when absent. */
export function indexDiskBytes(path: string): number {
  let total = 0;
  for (const file of [path, `${path}-wal`, `${path}-shm`]) {
    try {
      total += statSync(file).size;
    } catch {
      /* absent */
    }
  }
  return total;
}

export function indexStatus(db: RwDb, path: string): IndexStatus {
  const files = (db.prepare("SELECT COUNT(*) AS n FROM files").get() as { n: number }).n;
  const msgs = (db.prepare("SELECT COUNT(*) AS n FROM msgs").get() as { n: number }).n;
  const last = db.prepare("SELECT value FROM meta WHERE key = 'last_ingest_at'").get() as
    | { value: string }
    | undefined;
  const evictedFiles = filesHasColumn(db, "evicted")
    ? Number((db.prepare("SELECT COUNT(*) AS n FROM files WHERE evicted = 1").get() as { n: number }).n)
    : 0;
  let dbBytes = 0;
  try {
    dbBytes = usedDbBytes(db);
  } catch {
    dbBytes = 0;
  }
  return {
    path,
    files,
    msgs,
    lastIngestAt: last?.value ?? null,
    evictedFiles,
    dbBytes,
    diskBytes: indexDiskBytes(path),
    schemaVersion: storedVersion(db),
  };
}
