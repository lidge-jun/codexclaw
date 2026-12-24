# 010 wp1: give the recall index its own file

Implements D6 in [000_plan.md](000_plan.md). Line numbers refer to commit `e8ce9d2f`. Paths starting with `recall/`
mean `plugins/codexclaw/components/recall/`, and `cxc-ops/` means `plugins/codexclaw/components/cxc-ops/`.

## Problem

Every recall build, old or new, opens `$CODEXCLAW_HOME/recall/index.sqlite` (default `~/.codexclaw`). Each build treats
any schema version other than its own as disposable. An older build therefore drops a newer index, and the current
build deletes whatever the older one wrote.

Evidence collected on 2026-12-24:

| Observation | Result |
|---|---|
| Live shared file, read-only | schema 2, 0 files, 0 messages, 4,406 free pages, 18,149,376 bytes |
| Current source | schema 3 at `recall/src/index-db.ts:25`, path at `:32-34`, delete and rebuild on any mismatch at `:203-225` and `:237-254` |
| claudeclaw 0.1.0 `dist/index-db.js:18,25-27,103-111` | schema 2, same path, drops every table on mismatch |
| claudeclaw 0.1.0 SessionStart hook against a schema 3 file in a temporary home | exit 0, file left at schema 2 with 0 files and 0 messages |
| claudeclaw 0.1.0 search and rebuild with a second file `index-v3.sqlite` beside the shared one | shared file rewritten, SHA-256 of `index-v3.sqlite` unchanged |

The last two rows were run with Node 24.17.0 and 26.15.1.

**Which build emptied the live file is not proven.** The live `files` table has a `repo_key` column and
`idx_files_repo_key`. A file dropped by claudeclaw 0.1.0 has neither. The live shape matches later schema 2 builds,
such as the backed-up codexclaw 0.2.42 or the cursorclaw build in the `lidgeclaw` checkout. The fix covers all of them
because they all use the same shared path.

## Behaviour after this phase

1. The index lives at `recall/index-v<schema>.sqlite`, today `index-v3.sqlite`. The name is derived from
   `INDEX_SCHEMA_VERSION`, so the next schema change gets a new file without further work.
2. **Opening an index never drops, deletes or downgrades it.** A file with a newer, older or unrecognized schema makes
   `openIndex` throw and stays as it was.
3. **An index with a newer schema is never dropped, even by `cxc chat index --rebuild`.** Rebuild still replaces a
   current, older, unversioned or corrupt file, because the user asked for that explicitly.
4. The old `recall/index.sqlite` is not opened, migrated, renamed or deleted. Its size is read for doctor output.
5. The new index is built by the first `cxc chat search` without `--no-refresh`, or by `cxc chat index`. Hooks still
   never build it.

Rule 2 makes in-place migration unreachable on the default path, so the migration code is deleted.

## First-run cost

Measured with the current build, the real `~/.codex` as a read-only source and a temporary `CODEXCLAW_HOME`:

| Measure | Value |
|---|---|
| Session files | 1,222 (`~/.codex/sessions` is 22 GB) |
| Parsed before the 48 MB budget was full | 163 |
| Recorded as metadata only | 1,099 trimmed in total, including evictions after parsing |
| Ingest time, wall time | 9.1 s, 9.2 s |
| Index size | 37.0 MB |
| Peak resident memory | 1.7 GB |

This is one run on one machine. The cost is paid once per `CODEXCLAW_HOME` and schema version. The existing message at
`recall/src/chat-search.ts:227-231` already tells the user that the first build is running. The memory peak is existing
behaviour, since ingest reads a whole session file at `recall/src/ingest.ts:332`. This phase does not change it.

Until the first build, `--no-refresh` searches use the raw scan with an "index unavailable" warning
(the `catch` in `searchChat`, `recall/src/chat-search.ts`). Session start does the same, limited to 7 days
(`recall/src/hook.ts:531-545`), until wp3 removes that hook.

## Changes

### MODIFY `recall/src/index-db.ts`

**Path, lines 25-34.**

```ts
// before
return join(codexclawHome(env), "recall", "index.sqlite");

// after
/** One file per schema: a build with another schema can never open this one by default. */
export function indexPath(env: Record<string, string | undefined> = process.env): string {
  return join(codexclawHome(env), "recall", `index-v${INDEX_SCHEMA_VERSION}.sqlite`);
}

/** The file every build up to 0.2.48 shares. Reported by doctor, never opened or removed. */
export function legacyIndexPath(root: string = codexclawHome()): string {
  return join(root, "recall", "index.sqlite");
}
```

**DELETE** `IndexMigrationPendingError` (105-111), `OpenIndexOptions` (113-120), `hasUserTables` (131-134),
`lockPath` and `acquireMigrationLock` (170-193), and `migrate` (195-225). Keep `storedVersion` (122-129) for
`indexStatus`, which must tolerate a missing table. Keep `readAllHitCounts` and `restoreHitCounts` for `resetIndex`.

**ADD** a strict schema read. Unlike `storedVersion`, it lets SQLite errors through, so a locked or damaged file is
never mistaken for an empty one.

```ts
export type SchemaRelation = "empty" | "current" | "older" | "newer" | "unrecognized";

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

export class IndexSchemaError extends Error {
  constructor(path: string, relation: SchemaRelation, found: string | null) {
    super(
      `recall index at ${path} has ${relation} schema ${found ?? "(none)"}, this build uses ${INDEX_SCHEMA_VERSION}; left unchanged. ` +
        (relation === "newer" ? "Use the newer codexclaw build" : "cxc chat index --rebuild replaces it"),
    );
    this.name = "IndexSchemaError";
  }
}
```

**`initFresh`, lines 162-168.** Create all tables and the version row in one transaction. Today a crash or a second
process can see tables without a version. The old code answered that by deleting the file. The new code would refuse it,
so the half-built state must not exist.

```ts
function initFresh(db: RwDb): void {
  db.exec("PRAGMA auto_vacuum = INCREMENTAL"); // only effective before the first table
  db.exec("BEGIN IMMEDIATE");
  try {
    if (readSchema(db).relation === "empty") { // another process may have finished first
      db.exec(SCHEMA);
      db.prepare("INSERT INTO meta (key, value) VALUES ('schema_version', ?)").run(INDEX_SCHEMA_VERSION);
    }
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
```

**`openIndex`, lines 228-262.** The options parameter goes away.

```ts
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
  // the existing chmod loop over path, -wal and -shm stays here
  return db;
}
```

**`resetIndex`, lines 265-276.** Check before deleting. SQLite codes 11 (corrupt) and 26 (not a database) are the only
read failures that allow a rebuild. Any other read error is reported to the user. This does not detect other processes
using the index: under write-ahead logging a read succeeds while another process writes, and the file is then replaced.

```ts
let hits: HitRow[] = [];
if (existsSync(path)) {
  const db = openDbReadWrite(path);
  try {
    db.exec("PRAGMA busy_timeout = 5000");
    const { relation, found } = readSchema(db);
    if (relation === "newer") throw new IndexSchemaError(path, relation, found);
    hits = readAllHitCounts(db);
  } catch (err) {
    const code = (err as { errcode?: number }).errcode;
    if (code !== 11 && code !== 26) throw err;
  } finally {
    db.close();
  }
}
// the existing file removal, openIndex and restoreHitCounts follow unchanged
```

Update the header comment (4-18) and the `openIndexReadOnly` comment (288-294), which describe the shared name and
reading an unmigrated schema 2 file.

### MODIFY `recall/src/chat-search.ts`

An empty index currently answers a read-only search with zero hits, which looks like "nothing was said". In
`searchViaIndex`, insert this as the first statement of the `try` at 222, before `let refreshed = 0`. `listRolloutFiles`
is already imported at 18.

```ts
if (readOnly) { // set for --no-refresh and for a failed read-write open
  const files = Number((db.prepare("SELECT COUNT(*) AS n FROM files").get() as { n: number }).n);
  const sources = files === 0 ? listRolloutFiles(shared.home, 0).length : 0;
  if (sources > 0) {
    throw new Error(
      `index is empty although ${sources} session files exist; cxc chat index fills it${roWarning ? `; ${roWarning}` : ""}`,
    );
  }
}
```

The existing `finally` closes the database. The existing `catch` in `searchChat` (175-181) runs the raw scan with the same
filters and puts `index unavailable (index is empty although N session files exist; ...) — served by scan` first in
`warnings`. Text output prints it, and `--json` carries it with `mode: "scan"`. With no session files, the empty index
still answers. The rollout listing runs only when the index has zero files.

### MODIFY `recall/src/hook.ts`

At 299-301, replace `openIndex(path, { migrate: false })` with `openIndex(path)` and remove the migration comment. The
`existsSync` guard at 298 still prevents a hook from creating the index.

### MODIFY `recall/src/maintenance.ts`

The stamp and lock also have shared names today, so an older build can mark maintenance as done for the new index. At
45-48, derive both from the index path.

```ts
return { index: indexPathValue, stamp: `${indexPathValue}.maintenance.json`, lock: `${indexPathValue}.maintenance.lock`, root: codexclawHome(env) };
```

Correct the header at 11-15 and "migrate an older index" at 20.

### MODIFY `recall/src/index-budget.ts`

Add a content check after `recallIndexHealth` (142-153), which stays a size-only read. Import `existsSync`,
`openIndexReadOnly`, `readSchema`, `indexStatus` and `listRolloutFiles`. `rollout.ts` does not import this module, so
there is no import cycle.

```ts
export interface RecallIndexInspection {
  state: "absent" | "empty" | "ready" | "schema" | "unreadable";
  path: string;
  sourceFiles: number;
  files: number;
  msgs: number;
  lastIngestAt: string | null;
  filesWithMessages: number; // file rows with last_ord > 0 or evicted = 1
  detail: string; // schema relation and version, or the SQLite error
  sqliteCode: number | null; // primary SQLite code of a failed read
  damaged: boolean; // that code is 11 or 26
}

export function inspectRecallIndex(path: string, home: string): RecallIndexInspection {
  const base = {
    path, sourceFiles: listRolloutFiles(home, 0).length, files: 0, msgs: 0, filesWithMessages: 0,
    lastIngestAt: null, detail: "", sqliteCode: null, damaged: false,
  };
  if (!existsSync(path)) return { ...base, state: "absent" };
  try {
    const db = openIndexReadOnly(path);
    try {
      const schema = readSchema(db);
      if (schema.relation === "empty") return { ...base, state: "empty" };
      if (schema.relation !== "current") {
        return { ...base, state: "schema", detail: `${schema.relation} schema ${schema.found ?? "(none)"}` };
      }
      const s = indexStatus(db, path);
      const filesWithMessages = Number(
        (db.prepare("SELECT COUNT(*) AS n FROM files WHERE last_ord > 0 OR evicted = 1").get() as { n: number }).n,
      );
      return { ...base, state: s.msgs === 0 ? "empty" : "ready", files: s.files, msgs: s.msgs, filesWithMessages, lastIngestAt: s.lastIngestAt };
    } finally { db.close(); }
  } catch (err) {
    const sqliteCode = sqlitePrimaryCode(err);
    return {
      ...base, state: "unreadable", detail: err instanceof Error ? err.message : String(err),
      sqliteCode, damaged: isDamagedFileCode(sqliteCode),
    };
  }
}
```

### MODIFY `cxc-ops/src/doctor.ts`

**New check `recall-index`**, called beside `checkMemoryFootprint()` in `runDoctor` and written as
`checkRecallIndex(root, home, mod)`. Load `inspectRecallIndex` from the `recall/dist/index-budget.js` import that
already exists at 36-42, and `indexPath`, `legacyIndexPath` and `indexDiskBytes` from `recall/dist/index-db.js` in the
same optional way. A payload without recall reports PASS with "recall component not present".

| State | Severity | Evidence | Repair |
|---|---|---|---|
| No file, no session files | PASS | `unused: no index and no Codex sessions under <home>` | none |
| No file, N session files | PASS | `not built yet: N session files available; the first cxc chat search builds <path>` | none |
| No messages, no session files | PASS | `unused: index exists, no Codex sessions to index` | none |
| No messages, no file rows, N session files | WARN | `index is empty although N session files exist (last ingest <time or never>)` | `cxc chat index` |
| No messages, F file rows, some had messages or were evicted | WARN | `index lists F sessions but holds no messages` | `cxc chat index --rebuild` |
| No messages, F file rows, none ever had messages | PASS | `F sessions indexed, none contains messages` | none |
| Newer schema | WARN | `<path> has newer schema 4; left unchanged` | `update codexclaw` |
| Older or unrecognized schema | WARN | same form | `cxc chat index --rebuild` |
| Unreadable, SQLite code 11 or 26 (damaged) | WARN | SQLite error and primary code | `cxc chat index --rebuild` |
| Unreadable, any other error (locked, read-only, no permission) | WARN | SQLite error and primary code | `check access to the file and its directory, then retry: cxc doctor` |
| Messages present | PASS | `F sessions, M messages, last ingest <time>` | none |

The fifth row needs a rebuild because ingest skips a file whose size and time have not changed (`ingest.ts:293`). A
missing index stays PASS because it is normal after an install or upgrade, and doctor cannot tell whether a file once
existed. If the old shared file exists, add this sentence to the evidence for every state.

```text
Old shared index <path> (17.3 MB) is no longer used by this build; older codexclaw builds and sibling plugins may still use it.
```

**`checkMemoryFootprint`, lines 65-90.** The old and new files together can exceed the 56 MB recall limit, and
`--compact` cannot shrink the old one. Subtract the old file before the budget comparison, and keep it in the total.

```ts
// new fourth parameter
legacyBytes: number = indexModule ? indexModule.indexDiskBytes(indexModule.legacyIndexPath(root)) : 0,

// before
const recall = fp.areas["recall"] ?? 0;
// after
const recall = Math.max(0, (fp.areas["recall"] ?? 0) - legacyBytes);
```

When the total is over 100 MiB, recall is the largest area and `legacyBytes > recall`, the repair text becomes
`remove <old path> once no older codexclaw build or sibling plugin uses it`. Doctor never removes it.

**`DoctorOptions`, lines 116-131.** Add `codexclawHome?: string` and pass it to both checks. Without it, the "healthy
report" test at `cxc-ops/test/cxc-ops.test.ts:139` would depend on the developer's own index.

### MODIFY documentation

| File | Change |
|---|---|
| `plugins/codexclaw/skills/recall/references/commands.md:20` | new file name |
| `plugins/codexclaw/skills/recall/references/index-and-injection.md:5,16-17` | new file, stamp and lock names; newer schemas are never replaced; the old file is left alone |
| `structure/INDEX.md:121` | new file name; replace "version drift drops and rebuilds" and "schema v3 migrates by recreating the file" |
| `recall/src/chat-search.ts:83` | comment with the default path |
| `CHANGELOG.md`, Unreleased | one Fixed entry with the one-time rebuild and the leftover file |

Run the build and commit the generated `recall/dist` and `cxc-ops/dist` files. They are tracked, and CI compares them.

## Every consumer of the path

| Consumer | Effect |
|---|---|
| `recall/src/chat-search.ts:200-220` | Follows `indexPath()`. If a schema is refused, the existing fallback opens the file read-only or scans |
| `recall/src/cwd-context.ts:105` | Follows `indexPath()`. A missing file returns `null` as today |
| `recall/src/hook.ts:297-301` | Call changes as above |
| `recall/src/cli.ts:279-286` (`chat index`) | Follows. `--index-path` still overrides the default |
| `recall/src/cli.ts:329-331` (`memory status`) | Follows. Prints "not built" before the first build |
| `recall/src/cli.ts:367,374` (maintenance) | Follows, with separate stamp and lock |
| `recall/src/cli.ts:433,469` (session notices) | Follows. A missing index stays silent |
| `recall/src/memory-search.ts` | Reaches the index only through the injected `searchChat` |
| `recall/src/footprint.ts` | Walks the directory by area. No change |
| `cxc-ops/src/doctor.ts:65-90` | Changes as above |
| `gui/src/server/middleware.ts:46`, `gui/test/project-root.test.ts:63` | Comments about `~/.codexclaw` only. The GUI never opens the index |
| `messenger-bridge/src/db.ts:10` | Comment only. It uses its own database |
| `bin/cxc.mjs:60-61` | Routes commands and holds no path |

Tests pass explicit paths, so names such as `sidecar/index.sqlite` keep working and need no mass rename.

## Tests

| File | Action |
|---|---|
| `recall/test/index-budget.test.ts:13,191-240` | Delete the migration test, `writeV2Index` and the error import. Remove imports left unused |
| `recall/test/index-isolation.test.ts` | NEW, with the cases below |
| `recall/test/maintenance.test.ts:129-154` | Add the old-file footprint cases. Existing scheduling tests use `paths.stamp` and `paths.lock` |
| `cxc-ops/test/cxc-ops.test.ts:126-131` | Pass a temporary `codexclawHome`. Assert `recall-index` is present and PASS |
| `recall/test/hit-count.test.ts:262-338` | No change. It guards the version, vacuum mode and table restoration |

Cases in `index-isolation.test.ts`:

1. **Path.** `indexPath({ CODEXCLAW_HOME: root })` ends in `index-v${INDEX_SCHEMA_VERSION}.sqlite` and differs from `legacyIndexPath(root)`.
2. **Refusal.** For schema 99, schema 2, a non-numeric version and tables without `meta`, `openIndex` throws
   `IndexSchemaError` and the SHA-256 is unchanged.
3. **Rebuild.** `resetIndex` refuses schema 99 with the hash unchanged. It replaces schema 2 and a text file.
4. **Concurrent creation.** Several child processes open one new path. No process sees an unversioned file, and the
   result has schema 3 and `auto_vacuum = 2`. A "database is locked" exit is retried once.
5. **Old build, self-contained.** Runs in CI, see below.
6. **Old build, real.** Runs when `CXC_OLD_RECALL_DIST` is set, otherwise skips with that name in the message.
7. **Empty index, read-only search.** Build a home with `buildCodexHome` and an index with `openIndex(idx).close()`, so it
   has zero files. `searchChat("trigram", { home, indexPath: idx, days: 0, noRefresh: true })` must return the same hits as
   `scan: true`, with `mode: "scan"` and `warnings[0]` matching `/index is empty although \d+ session files exist.*served by scan/`.
   The index must still have zero files. Repeat with a home that has no session files and assert `mode: "index"`, zero
   hits and no such warning. Repeat for a failed read-write open: hold `BEGIN IMMEDIATE` in a second connection to a
   zero-file index in rollback-journal mode, omit `noRefresh`, and assert the scan result includes "opened read-only".
8. **Doctor.** One assertion for each row of the state table, plus the old-file sentence.

### Fixture for CI

A child process runs a short inline script that copies the behaviour of claudeclaw 0.1.0 `dist/index-db.js:90-111`. It
opens `$CODEXCLAW_HOME/recall/index.sqlite`, creates `meta`, `files` and `msgs` if missing, drops them when the version
is not 2, and writes version 2. It needs no installed sibling.

1. Build a Codex home with `buildCodexHome` from `recall/test/fixtures.ts:85`.
2. Fill both the old shared path and `indexPath(env)` with `openIndex` and `ingest`. Close them and hash the new file.
3. Run the script. Assert that the shared file now has schema 2 and 0 rows. This proves the fixture really destroys data.
4. Assert that the new file has the same hash, then that a `noRefresh` search returns the same hits with `mode: "index"`.

### Fixture with the real older build

Same steps, with `node "$CXC_OLD_RECALL_DIST/cli.js"` in place of the script. Run `hook session-start` with
`{"cwd":"/proj/alpha","source":"startup"}` on stdin, then `chat search trigram --days 0`, then `chat index --rebuild`.
After the hook the shared file must have schema 2 and 0 rows. The new file's hash must match after every command.

Pass a new environment object and never spread `process.env`. It contains `PATH`, `HOME`, `USERPROFILE`, `CODEX_HOME`,
`CURSOR_HOME` and `CODEXCLAW_HOME`, all except `PATH` inside the temporary root. `CURSOR_HOME` matters because the
sibling prefers it over `CODEX_HOME` (`dist/paths.js`). Run it in place, since `hook.js` imports a neighbouring
component. Compare a hash listing of the sibling directory before and after to show that it was only read.

## Commands

From the worktree root, with Node 24 as in CI:

```sh
npm run build
node --test plugins/codexclaw/components/recall/test/*.test.ts plugins/codexclaw/components/cxc-ops/test/*.test.ts
CXC_OLD_RECALL_DIST=/Users/jun/.claude/plugins/cache/lidgeclaw/claudeclaw/0.1.0/components/recall/dist \
  node --test plugins/codexclaw/components/recall/test/index-isolation.test.ts
npm test
npm run gate
git grep -nE 'IndexMigrationPendingError|migrate: false|migrate\.lock' -- plugins/codexclaw/components
```

The last command must print nothing.

## Acceptance

| ID | Trigger | Observation |
|---|---|---|
| R1 | `cxc chat index` with a temporary `CODEXCLAW_HOME` | `recall/index-v3.sqlite` exists and no `index.sqlite` is created |
| R2 | Same, with an existing schema 2 `index.sqlite` | Its SHA-256 is unchanged |
| R3 | Real sibling: session-start hook, search, rebuild | Shared file is emptied, new file hash is unchanged, search still returns hits |
| R4 | CI fixture | Same result without a sibling installed |
| R5 | `chat index` and `chat index --rebuild` with `--index-path` on a schema 99 file | Both exit 1 with "left unchanged", hash unchanged |
| R6 | `cxc doctor --json` with no index, with and without session files | `recall-index` is PASS with "not built yet" and "unused" |
| R7 | Same, with an index whose rows were deleted | WARN, "index is empty although", repair `cxc chat index` |
| R8 | Follow the repair in R7, then run doctor again | PASS with a message count above 0 |
| R9 | 48 MB old file beside a 40 MB new one | `memory-footprint` is PASS, total includes both |
| R10 | `cxc chat search trigram --days 0 --no-refresh` on a zero-file index with session files | Hits are returned, and the output says "index is empty although" and "served by scan" |
| R11 | Commands above | All exit 0. The report states whether the real sibling test ran or was skipped |

## Disclosed losses and limits

- The first search after an upgrade rebuilds the index once, at the cost measured above.
- Session-start rotation counts in the old file are not copied. Rotation restarts from newest first. wp3 removes that use.
- The old file stays on disk. A future schema change will leave `index-v3.sqlite` behind too, up to about 48 MB plus
  its write-ahead log. Doctor reports only `index.sqlite` until that change extends the check.
- Older builds sharing `index.sqlite` still overwrite each other. Released builds cannot be fixed from here.
- Two builds with the same schema version still share one file. That is intended, and any change to table layout must
  raise `INDEX_SCHEMA_VERSION`.
- Simultaneous first opens can fail with "database is locked" while SQLite switches to write-ahead logging. A prototype
  of the new creation step had 2 and 3 failures on Node 26 and 24, and 0 on a second Node 26 run, each out of 240 opens with six processes per
  file. No process saw a half-built index. A search that hits this and finds zero files falls back to the raw scan and says so. If another
  process has indexed only some files, the search can return partial results with a "refresh skipped" warning.
- The raw scan is slower than the index. Memory search with no hits of its own calls chat search with `noRefresh` over
  its own window, which defaults to full history (`recall/src/memory-search.ts:625-650`). Until the first build it can
  scan every session file, as it already does when the index is missing. `cxc chat index` ends this.

## Handover to other phases

- **wp2** can use the `recall-index` result as is. `DoctorOptions.codexclawHome` is the test hook for it.
- **wp3** removes SessionStart, the only caller of `scheduleMaintenance` (`recall/src/cli.ts:371-378,500`). The 12-hour
  pass then never runs. `030` should delete the scheduler, `chat maintain`, the stamp output in `memory status` and
  `CODEXCLAW_RECALL_MAINTENANCE`, or name a new caller. The size budget still holds on every refreshing search and
  `cxc chat index`.
- **wp3** also decides whether `recall_hit_counts` has any remaining reader. Removing the table is a schema change.
- **wp6** checks `docs-site/src/content/docs/reference/commands.md` and adds the new doctor finding there.
