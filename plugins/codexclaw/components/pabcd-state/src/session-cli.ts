import { join } from "node:path";
import { wantsHelp } from "./argv-check.ts";
import { bindSessionSource, resolveSessionSource } from "./session-source.ts";
import { captureSessionSourceIdentity } from "./session-source-identity.ts";
import { resolveNativeSession } from "./session-binding.ts";
import { bindNativeSession, inspectState, type BoundSession } from "./session-resolve.ts";
import { SESSIONS_SUBDIR, STATE_DIR } from "./state.ts";

const USAGE = "Usage: cxc session current [--json] | cxc session bind [--json] | cxc session source <absolute-worktree> [--json]";

/** Read-only: identity from the native directory, and whatever state exists there. */
function currentSession(cwd: string, env: NodeJS.ProcessEnv): BoundSession {
  const identity = resolveNativeSession(cwd, env);
  if (!identity.ok) return identity;
  const state = inspectState(identity.cwd, identity.sessionId);
  if (!state.ok) return state;
  return { ...identity, phase: state.phase, created: false };
}

export function runSessionCli(argv: string[], cwd: string, env: NodeJS.ProcessEnv = process.env): { code: number; output: string } {
  if (wantsHelp(argv)) return { code: 0, output: USAGE };
  const json = argv.includes("--json");
  const fail = (error: string) => ({
    code: 1,
    output: json ? JSON.stringify({ ok: false, error }) : error,
  });
  const [command, ...flags] = argv;
  const sourceCommand = command === "source";
  const validFlags = sourceCommand
    ? (flags.length === 1 || (flags.length === 2 && flags[1] === "--json")) && !flags[0].startsWith("-")
    : flags.length === 0 || (flags.length === 1 && flags[0] === "--json");
  if (!["current", "bind", "source"].includes(command) || !validFlags) {
    return fail(USAGE);
  }
  // bind and source create a missing state; current writes nothing.
  const identity = command === "current" ? currentSession(cwd, env) : bindNativeSession(cwd, env);
  if (!identity.ok) return fail(identity.error);
  let sourceCwd: string;
  let sourceIdentity;
  try {
    sourceCwd = sourceCommand
      ? bindSessionSource(identity.cwd, identity.sessionId, flags[0])
      : resolveSessionSource(identity.cwd, identity.sessionId);
    if (sourceCwd !== identity.cwd) sourceIdentity = captureSessionSourceIdentity(identity.cwd, identity.sessionId);
  } catch (err) { return fail(`SOURCE-ROOT: ${err instanceof Error ? err.message : String(err)}`); }
  const output = {
    ok: true,
    sessionId: identity.sessionId,
    cwd: identity.cwd,
    sourceCwd,
    ...(sourceIdentity ? { sourceIdentity } : {}),
    source: "CODEX_THREAD_ID",
    dbPath: identity.dbPath,
    statePath: join(identity.cwd, STATE_DIR, SESSIONS_SUBDIR, `${identity.sessionId}.json`),
    stateExists: identity.phase !== null,
    phase: identity.phase,
    created: identity.created,
  };
  return {
    code: 0,
    output: json ? JSON.stringify(output) : Object.entries(output).map(([key, value]) => `${key}: ${value}`).join("\n"),
  };
}
