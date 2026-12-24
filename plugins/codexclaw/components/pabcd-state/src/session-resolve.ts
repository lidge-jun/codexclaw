/**
 * session-resolve.ts: which session a cxc command acts for, and where its state lives.
 *
 * Inside Codex the identity comes from CODEX_THREAD_ID and is checked against the native
 * thread database on every use. A verb that writes creates a missing IDLE state itself,
 * after looking for work this session already has in another directory. In a plain
 * terminal the caller still names a session explicitly.
 */
import { execFileSync } from "node:child_process";
import { closeSync, constants, fstatSync, lstatSync, openSync, readdirSync, readFileSync, realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { quotePath } from "./cwd-flag.ts";
import { resolveNativeThread, wrongDirectory } from "./session-binding.ts";
import { gitEnv } from "./source-identity.ts";
import {
  ALL_PHASES,
  ensureState,
  findForeignSessionCopies,
  isCanonicalSessionId,
  SESSIONS_SUBDIR,
  STATE_DIR,
  type Phase,
} from "./state.ts";

export type StateCheck =
  | { ok: true; stateExists: boolean; phase: Phase | null; slug: string; hasWork: boolean }
  | { ok: false; error: string };

const NO_STATE: StateCheck = { ok: true, stateExists: false, phase: null, slug: "", hasWork: false };

/** Read raw identity before any defaulting/normalization by readState. */
export function inspectState(cwd: string, sessionId: string): StateCheck {
  const root = join(cwd, STATE_DIR);
  const dir = join(root, SESSIONS_SUBDIR);
  const path = join(dir, `${sessionId}.json`);
  try {
    for (const directory of [root, dir]) {
      let stat;
      try { stat = lstatSync(directory); }
      catch (err) {
        if ((err as NodeJS.ErrnoException).code === "ENOENT") return NO_STATE;
        throw err;
      }
      if (!stat.isDirectory() || stat.isSymbolicLink()) {
        return { ok: false, error: "State directories must be real directories, not symlinks or non-directory files." };
      }
    }
    let stat;
    try { stat = lstatSync(path); }
    catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return NO_STATE;
      throw err;
    }
    if (!stat.isFile() || stat.isSymbolicLink()) {
      return { ok: false, error: "State must be a regular file, not a symlink or directory." };
    }
    // Recheck the opened file so a replaced symlink/FIFO cannot redirect/block
    // this read. Parent-directory tampering by a hostile same-user is out of scope.
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    let parsed: unknown;
    try {
      if (!fstatSync(fd).isFile()) return { ok: false, error: "State must be a regular file." };
      parsed = JSON.parse(readFileSync(fd, "utf8"));
    } finally { closeSync(fd); }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, error: "State JSON is corrupt; existing bytes were preserved." };
    }
    const state = parsed as Record<string, unknown>;
    if (state.sessionId !== sessionId) {
      return { ok: false, error: "State sessionId does not match the native session; existing bytes were preserved." };
    }
    if (typeof state.phase !== "string" || !ALL_PHASES.includes(state.phase as Phase)) {
      return { ok: false, error: "State phase is invalid; existing bytes were preserved." };
    }
    const slug = typeof state.slug === "string" ? state.slug : "";
    return {
      ok: true, stateExists: true, phase: state.phase as Phase, slug,
      // A blank IDLE file is not work: older versions left one in many native directories.
      hasWork: state.phase !== "IDLE" || slug !== "" || Boolean(state.interview) || Boolean(state.dcloseRecovery),
    };
  } catch {
    return { ok: false, error: "State is unreadable or corrupt; existing bytes were preserved. Inspect the state file before retrying." };
  }
}

export function sameDirectory(a: string, b: string): boolean {
  try { return realpathSync.native(a) === realpathSync.native(b); }
  catch { return false; }
}

/**
 * #48: candidate trees to check for the SAME session id. Deliberately shallow: the
 * immediate children of $HOME plus the parent of cwd, never a filesystem crawl.
 */
export function siblingRoots(cwd: string): string[] {
  const roots: string[] = [];
  try {
    const home = homedir();
    for (const entry of readdirSync(home, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      // Skip the noisy ones a workspace never lives in.
      if (entry.name === "node_modules" || entry.name === "AppData") continue;
      roots.push(join(home, entry.name));
    }
  } catch {
    return roots; // an unreadable home is not an error for a search path
  }
  const parent = resolve(cwd, "..");
  if (parent !== resolve(cwd)) roots.push(parent);
  return roots;
}

function gitWorktrees(cwd: string): string[] {
  try {
    return execFileSync("git", ["worktree", "list", "--porcelain"], {
      cwd, env: gitEnv(), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"],
    }).split(/\r?\n/).filter((line) => line.startsWith("worktree ")).map((line) => line.slice("worktree ".length));
  } catch {
    return []; // not a repository, or no git
  }
}

export interface WorkCopy {
  dir: string;
  /** null when the state file there cannot be read; it still counts as work. */
  phase: Phase | null;
  slug: string;
}

/** Every searched directory where this session has work, the target included. */
export function findWork(input: { cwd: string; sessionId: string; roots: string[] }): WorkCopy[] {
  const { cwd, sessionId } = input;
  const near = [cwd, ...input.roots];
  const files = findForeignSessionCopies(cwd, sessionId, [...near, ...near.flatMap(gitWorktrees), ...siblingRoots(cwd)]);
  const copies: WorkCopy[] = [];
  const seen = new Set<string>();
  // <dir>/.codexclaw/sessions/<id>.json
  for (const dir of [resolve(cwd), ...files.map((file) => dirname(dirname(dirname(file))))]) {
    let key = dir;
    try { key = realpathSync.native(dir); } catch { /* compare the path as written */ }
    if (seen.has(key)) continue;
    seen.add(key);
    const state = inspectState(dir, sessionId);
    if (!state.ok) copies.push({ dir, phase: null, slug: "" });
    else if (state.hasWork) copies.push({ dir, phase: state.phase, slug: state.slug });
  }
  return copies;
}

export function describeCopies(copies: WorkCopy[], advice: "flag" | "directory" = "flag"): string {
  const where = copies.map((copy) => `${quotePath(copy.dir)} (${copy.phase === null ? "state is unreadable" : `phase ${copy.phase}, plan ${copy.slug || "none"}`})`);
  const flags = copies.map((copy) => `--cwd ${quotePath(copy.dir)}`);
  const how = advice === "directory"
    ? "Run the command from that directory instead."
    : copies.length === 1
      ? `Continue there: add ${flags[0]} to the command.`
      : `Continue in one of them: add ${flags.join(" or ")} to the command.`;
  return `this session already has work in ${where.join(" and in ")}. Nothing was written. ${how}`;
}

export type BoundSession =
  | { ok: true; sessionId: string; cwd: string; dbPath: string; phase: Phase | null; created: boolean }
  | { ok: false; error: string };

/**
 * Verify the native thread, then use its state in cwd or create it.
 *
 * A directory that is not the native one is accepted only when it already holds this
 * session's work and the caller chose it, by --cwd or by running there for session verbs.
 */
export function bindNativeSession(cwd: string, env: NodeJS.ProcessEnv, at: {
  chosen: boolean;
  invokedFrom: string;
  advice?: "flag" | "directory";
} = { chosen: true, invokedFrom: cwd, advice: "directory" }): BoundSession {
  // Always verified: database row, not archived, root source.
  const thread = resolveNativeThread(env);
  if (!thread.ok) return thread;
  const { sessionId, dbPath } = thread;
  let target: string;
  try { target = realpathSync.native(cwd); }
  catch { return { ok: false, error: "Cannot resolve the working directory. Run from the native session's directory." }; }
  const here = inspectState(target, sessionId);
  if (!here.ok) return here;
  const isNative = target === thread.cwd;
  if (here.hasWork && (isNative || at.chosen)) {
    return { ok: true, sessionId, cwd: target, dbPath, phase: here.phase, created: false };
  }
  const copies = findWork({ cwd: target, sessionId, roots: [at.invokedFrom, thread.cwd] });
  if (copies.length > 0) return { ok: false, error: describeCopies(copies, at.advice) };
  if (!isNative) return { ok: false, error: wrongDirectory(thread.cwd) };

  let created: boolean;
  try {
    created = ensureState(target, sessionId);
  } catch {
    return { ok: false, error: "Could not create session state exclusively. Check state directory access and retry; no existing state was reset." };
  }
  // A concurrent creator may have won. Validate its bytes too; do not report
  // success merely because ensureState returned false for an existing path.
  const after = inspectState(target, sessionId);
  if (!after.ok) return after;
  if (!after.stateExists) return { ok: false, error: "Session state disappeared during bind. Retry after the concurrent operation finishes." };
  return { ok: true, sessionId, cwd: target, dbPath, phase: after.phase, created };
}

export type SessionResolution =
  | { ok: true; sessionId: string | null }
  | { ok: false; error: string };

export interface SessionRequest {
  /** --cwd when given, else the invoking directory. */
  cwd: string;
  cwdGiven: boolean;
  invokedFrom: string;
  explicit?: string;
  env: NodeJS.ProcessEnv;
}

/** What an explicit id decides alone; null leaves the native thread to be verified. */
function resolveExplicit({ cwd, explicit, env }: SessionRequest): SessionResolution | null {
  const native = env.CODEX_THREAD_ID;
  if (explicit !== undefined) {
    if (!isCanonicalSessionId(explicit)) {
      return { ok: false, error: `--session ${JSON.stringify(explicit)} is not a canonical session id. Nothing was written.` };
    }
    if (native !== undefined && explicit !== native) {
      return { ok: false, error: `--session ${explicit} is not this Codex session (${native}). Omit --session. Nothing was written.` };
    }
  }
  if (native !== undefined) return null;
  if (explicit === undefined) return { ok: true, sessionId: null };
  const state = inspectState(cwd, explicit);
  return state.ok ? { ok: true, sessionId: explicit } : state;
}

/** The same rules as a write, for a preview that must create nothing. */
export function resolvePreviewSession(input: SessionRequest): SessionResolution {
  return resolveExplicit(input) ?? resolveReadSession(input, false);
}

/** null means "plain terminal, no --session": the verb keeps its own rule. */
export function resolveMutationSession(input: SessionRequest): SessionResolution {
  const decided = resolveExplicit(input);
  if (decided) return decided;
  const { cwd, cwdGiven, invokedFrom, env } = input;
  const bound = bindNativeSession(cwd, env, { chosen: cwdGiven, invokedFrom });
  return bound.ok ? { ok: true, sessionId: bound.sessionId } : bound;
}

/** The id for a read without --session. Creates nothing. */
export function resolveReadSession(input: SessionRequest, reportsCopies: boolean): SessionResolution {
  const { cwd, cwdGiven, invokedFrom, env } = input;
  if (env.CODEX_THREAD_ID === undefined) return { ok: true, sessionId: null };
  const thread = resolveNativeThread(env);
  if (!thread.ok) return thread;
  const { sessionId } = thread;
  const here = inspectState(cwd, sessionId);
  if (!here.ok) return reportsCopies ? { ok: true, sessionId } : here;
  const isNative = sameDirectory(cwd, thread.cwd);
  if (here.hasWork && (isNative || cwdGiven)) return { ok: true, sessionId };
  const copies = findWork({ cwd, sessionId, roots: [invokedFrom, thread.cwd] });
  if (copies.length > 0) return reportsCopies ? { ok: true, sessionId } : { ok: false, error: describeCopies(copies) };
  return isNative ? { ok: true, sessionId } : { ok: false, error: wrongDirectory(thread.cwd) };
}

const LOOP_VERBS = {
  writes: ["init", "steer", "add-criterion", "add-work-phase", "add-task", "complete-task", "meet-criterion",
    "ask", "decide", "link-criterion", "cycle-work-phase", "pr-record", "finish"],
  reads: ["show", "validate", "ready", "status"],
};
/** Verbs that take a session. "finish" writes nothing, but it must not certify another session. */
const SESSION_VERBS: Readonly<Record<string, { writes: string[]; reads: string[] }>> = {
  orchestrate: { writes: ["i", "p", "a", "b", "c", "d", "reset"], reads: [] },
  loop: LOOP_VERBS,
  goalplan: LOOP_VERBS,
  scan: { writes: ["record"], reads: [] },
  receipt: { writes: ["test"], reads: [] },
  metric: { writes: ["record", "ingest", "kind"], reads: ["show"] },
  divergence: { writes: ["mode on", "mode off", "candidate add"], reads: ["mode", "candidate list"] },
};
const CASE_INSENSITIVE = new Set(["orchestrate", "loop", "goalplan", "receipt"]);
const BOOLEAN_FLAGS = new Set(["--json", "--derive", "--dry-run"]);

/**
 * argv with a verified --session added, so no verb parser changes its session handling.
 * Only tokens before a bare -- are read: a receipt's command may carry its own --session.
 */
export function withSessionArg(
  kind: string,
  argv: string[],
  invokedFrom: string,
  env: NodeJS.ProcessEnv,
): { ok: true; argv: string[] } | { ok: false; error: string } {
  const untouched = { ok: true as const, argv };
  // freeze has no verb word; --dry-run makes it a preview.
  const freeze = kind === "freeze";
  const preview = freeze && argv.includes("--dry-run");
  const verbs = freeze ? { writes: [], reads: [] } : Object.hasOwn(SESSION_VERBS, kind) ? SESSION_VERBS[kind] : undefined;
  if (!verbs) return untouched;
  const first = CASE_INSENSITIVE.has(kind) ? (argv[0] ?? "").toLowerCase() : argv[0] ?? "";
  const pair = `${first} ${argv[1] ?? ""}`;
  const listed = (names: string[]) => names.includes(first) || names.includes(pair);
  const writes = freeze ? !preview : listed(verbs.writes);
  if (!writes && !freeze && !listed(verbs.reads)) return untouched;

  const separator = argv.indexOf("--");
  const head = separator < 0 ? argv : argv.slice(0, separator);
  const tail = separator < 0 ? [] : argv.slice(separator);
  const out: string[] = [];
  const values = new Map<string, string>();
  const flags = new Set<string>();
  for (let i = 0; i < head.length; i++) {
    const token = head[i];
    const short = token === "-s" && (kind === "metric" || kind === "divergence");
    if (token === "--help" || token === "-h") return untouched;
    if (kind === "orchestrate" && token === "help") return untouched;
    if (!token.startsWith("--") && !short) { out.push(token); continue; }
    const eq = short ? -1 : token.indexOf("=");
    const name = short ? "--session" : eq < 0 ? token : token.slice(0, eq);
    flags.add(name);
    if (name !== "--session" && name !== "--cwd") {
      out.push(token);
      // The next token is this flag's value, whatever it looks like.
      if (eq < 0 && !BOOLEAN_FLAGS.has(name) && i + 1 < head.length) out.push(head[++i]);
      continue;
    }
    const value = eq < 0 ? head[++i] : token.slice(eq + 1);
    if (value === undefined || value === "" || value.startsWith("--")) return { ok: false, error: `${name} requires a value` };
    if (values.has(name)) return { ok: false, error: `${name} may be provided only once` };
    values.set(name, value);
    // Written in the one form every parser here reads.
    out.push(name, value);
  }

  const cwdFlag = values.get("--cwd");
  const explicit = values.get("--session");
  const request: SessionRequest = {
    cwd: cwdFlag === undefined ? invokedFrom : resolve(invokedFrom, cwdFlag),
    cwdGiven: cwdFlag !== undefined, invokedFrom, explicit, env,
  };
  let session: SessionResolution;
  if (writes) session = resolveMutationSession(request);
  else if (preview) session = resolvePreviewSession(request);
  else if (explicit !== undefined || flags.has("--slug") || flags.has("--objective")) session = { ok: true, sessionId: null };
  else session = resolveReadSession(request, first === "status");
  if (!session.ok) return session;
  if (session.sessionId !== null && explicit === undefined) out.push("--session", session.sessionId);
  return { ok: true, argv: [...out, ...tail] };
}
