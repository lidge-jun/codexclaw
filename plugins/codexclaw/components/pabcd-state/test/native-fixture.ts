/** Shared by the hookless tests: Git worktrees, a native thread row, and cxc subprocesses. */
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { defaultState, writeState, type State } from "../src/state.ts";

export const ID = "019a0000-0000-7000-8000-000000000001";
export const OTHER = "019a0000-0000-7000-8000-000000000002";
const CLI = fileURLToPath(new URL("../src/cli.ts", import.meta.url));

export type Fixture = ReturnType<typeof nativeFixture>;

/** root/native is the session's own directory; root/feature x is a linked worktree of it. */
export function nativeFixture(t: { after: (fn: () => void) => void }) {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "cxc-hookless-")));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));
  const native = join(root, "native"), linked = join(root, "feature x");
  // HOME is empty, so the search for other copies never reads the real one.
  const home = join(root, "home"), codex = join(root, "codex");
  for (const dir of [native, home, codex]) mkdirSync(dir);
  const git = (cwd: string, ...args: string[]) => {
    const run = spawnSync("git", args, { cwd, encoding: "utf8" });
    if (run.status !== 0) throw new Error("git " + args.join(" ") + ": " + run.stderr);
  };
  git(native, "init", "-q");
  git(native, "config", "user.email", "t@example.com");
  git(native, "config", "user.name", "t");
  writeFileSync(join(native, "seed.txt"), "seed\n");
  writeFileSync(join(native, ".gitignore"), ".codexclaw/\n");
  git(native, "add", "-A");
  git(native, "commit", "-qm", "seed");
  git(native, "worktree", "add", "-q", "--detach", linked);
  const db = new DatabaseSync(join(codex, "state_5.sqlite"));
  db.exec("CREATE TABLE threads (id TEXT PRIMARY KEY, cwd TEXT, archived INTEGER, source TEXT)");
  db.prepare("INSERT INTO threads VALUES (?, ?, 0, 'cli')").run(ID, native);
  db.close();
  const base: NodeJS.ProcessEnv = { ...process.env };
  for (const key of ["CODEXCLAW_STATE_ROOT", "CODEXCLAW_STATE_MODE", "CODEXCLAW_PLANS_DIR"]) delete base[key];
  const env: NodeJS.ProcessEnv = { ...base, HOME: home, USERPROFILE: home, CODEXCLAW_HOME: join(home, "cxc"),
    CODEX_HOME: codex, CODEX_SQLITE_HOME: codex, CODEX_THREAD_ID: ID };
  const thread = (row: { archived?: number; source?: string }) => {
    const open = new DatabaseSync(join(codex, "state_5.sqlite"));
    open.prepare("UPDATE threads SET archived = ?, source = ? WHERE id = ?").run(row.archived ?? 0, row.source ?? "cli", ID);
    open.close();
  };
  const addThread = (id: string, cwd: string, source: string) => {
    const open = new DatabaseSync(join(codex, "state_5.sqlite"));
    open.prepare("INSERT INTO threads VALUES (?, ?, 0, ?)").run(id, cwd, source);
    open.close();
  };
  /** Run cxc from a directory. An override of undefined removes the variable. */
  const cxc = (cwd: string, args: string[], overrides: NodeJS.ProcessEnv = {}) => {
    const merged = { ...env, ...overrides };
    for (const key of Object.keys(merged)) if (merged[key] === undefined) delete merged[key];
    const run = spawnSync(process.execPath, ["--no-warnings", CLI, ...args], { cwd, env: merged, encoding: "utf8", timeout: 30_000 });
    return { code: run.status, out: run.stdout, err: run.stderr, all: run.stdout + run.stderr };
  };
  return { root, native, linked, home, env, thread, addThread, cxc, git };
}

/**
 * The attestation and the phase command inside a printed next step. Windows cannot pass the
 * JSON inline, so there the card writes it to a file first.
 */
export function printedPhase(next: string): { verb: string; command: string; attest: Record<string, unknown> } {
  const inline = /cxc orchestrate (\S+) --attest '(\{.*\})'.*$/.exec(next);
  const piped = /'(\{.*\})' \| Set-Content .*, then (cxc orchestrate (\S+) --attest-file .*)$/.exec(next);
  if (piped) return { verb: piped[3], command: piped[2], attest: JSON.parse(piped[1].replaceAll("''", "'")) };
  if (inline) return { verb: inline[1], command: inline[0], attest: JSON.parse(inline[2].replaceAll("'\\''", "'")) };
  throw new Error("no phase command in: " + next);
}

export const stateFile = (cwd: string, id = ID) => join(cwd, ".codexclaw", "sessions", id + ".json");
export const bytes = (path: string) => readFileSync(path, "utf8");

export function seedState(cwd: string, patch: Partial<State> = {}, id = ID): void {
  writeState(cwd, { ...defaultState(id), ...patch });
}
