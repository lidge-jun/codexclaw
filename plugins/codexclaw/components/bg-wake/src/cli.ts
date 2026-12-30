/**
 * cli.ts — `cxc bg` entry. Both dispatchers strip the leading command word, so the
 * argv this CLI receives is [<verb>, ...rest] — same shape skill-search gets.
 */
import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { argvError, wantsHelp } from "../../pabcd-state/dist/argv-check.js";
import { withCwd } from "../../pabcd-state/dist/cwd-flag.js";
import { resolveMutationSession } from "../../pabcd-state/dist/session-resolve.js";

interface ArgvSpec {
  values?: readonly string[];
  switches?: readonly string[];
  inline?: readonly string[];
  positionals?: number;
  command?: boolean;
}

type SessionResolution = { ok: true; sessionId: string | null } | { ok: false; error: string };
import {
  adopt,
  describeRecord,
  DRAIN_BATCH_LIMIT,
  listRecords,
  markDelivered,
  readRecord,
  reconcile,
  selectFromOthers,
  selectUndelivered,
  type BgRecord,
} from "./registry.ts";
import { cancel, runBackground } from "./spawn.ts";
import { outPath, readTextOrNull } from "./store.ts";

const USAGE = [
  "cxc bg run [--note \"...\"] -- <command...>   run in the background and print the job id",
  "cxc bg list [--json]                        background jobs of this directory",
  "cxc bg get <id> [--tail N]                  status and the last lines of output",
  "cxc bg cancel <id>                          stop the job",
  "cxc bg drain [--session <id>] [--cwd <dir>] [--adopt] [--json]",
  "                                            collect this session's finished jobs and mark them delivered. Omit --session",
  "                                            inside Codex. --cwd is the directory with the session state. Jobs of other",
  "                                            sessions are only counted; --adopt takes them.",
].join("\n");

const SPECS: Readonly<Record<string, ArgvSpec>> = {
  run: { values: ["--note"], switches: ["--json"], command: true },
  list: { switches: ["--json"] },
  get: { values: ["--tail"], positionals: 1 },
  cancel: { positionals: 1 },
  drain: { values: ["--session", "--cwd"], switches: ["--adopt", "--json"] },
};

/** Verbs of 0.2.48 that went away with the hooks, and what to use now. */
const REMOVED: Readonly<Record<string, string>> = {
  on: "Nothing wakes the agent now, so there is no switch; collect finished jobs with cxc bg drain.",
  off: "Nothing wakes the agent now, so there is no switch; collect finished jobs with cxc bg drain.",
  status: "Use cxc bg list for the jobs of this directory.",
  removal: "There is no hook left to remove; cxc disable turns codexclaw off.",
};

function flagValue(args: string[], name: string): string | null {
  const i = args.indexOf(name);
  if (i < 0 || i + 1 >= args.length) return null;
  return args[i + 1] ?? null;
}

function formatList(records: BgRecord[]): string {
  if (records.length === 0) return "No background jobs.";
  return records
    .map((r) => {
      const delivered = r.deliveredAt === null ? "not delivered" : "delivered";
      return describeRecord(r) + (r.status === "running" ? "" : "  [" + delivered + "]");
    })
    .join("\n");
}

/** What drain hands over. A record from another session keeps the (adopted) label. */
function completionText(records: BgRecord[], sessionId: string): string {
  const lines = records.map((r) => describeRecord(r) + (r.sessionId === sessionId ? "" : "  (adopted)"));
  return [
    "[codexclaw bg] Complete: " + records.length + ".",
    ...lines,
    "Inspect: cxc bg get <id> --tail 40; list: cxc bg list.",
  ].join("\n");
}

export function run(argv: string[], cwd: string): { out: string; code: number } {
  const verb = argv[0] ?? "";
  const args = argv.slice(1);
  if (wantsHelp(argv)) return { out: USAGE, code: 0 };
  if (Object.hasOwn(REMOVED, verb)) return { out: "cxc bg " + verb + " was removed. " + REMOVED[verb], code: 1 };
  if (Object.hasOwn(SPECS, verb)) {
    const error = argvError(args, SPECS[verb]);
    if (error !== null) return { out: "bg " + verb + ": " + error + "\n" + USAGE, code: 1 };
  }

  if (verb === "run") {
    const sep = args.indexOf("--");
    if (sep < 0 || sep === args.length - 1) return { out: USAGE, code: 1 };
    const note = flagValue(args.slice(0, sep), "--note");
    const command = args.slice(sep + 1);
    const rec = runBackground({ cwd, sessionId: process.env.CODEX_THREAD_ID ?? null, command, note });
    if (args.slice(0, sep).includes("--json")) return { out: JSON.stringify(rec), code: 0 };
    return { out: rec.id, code: 0 };
  }

  if (verb === "list") {
    const records = listRecords(cwd);
    if (args.includes("--json")) return { out: JSON.stringify(records), code: 0 };
    return { out: formatList(records), code: 0 };
  }

  if (verb === "get") {
    const id = args[0] ?? "";
    const rec = readRecord(cwd, id);
    if (rec === null) return { out: "No job with id: " + id, code: 1 };
    const fresh = reconcile(rec);
    const tailArg = flagValue(args, "--tail");
    const tail = tailArg === null ? 20 : Math.max(0, Number.parseInt(tailArg, 10) || 0);
    const body = readTextOrNull(outPath(cwd, id)) ?? "";
    const lines = body.split("\n");
    const shown = tail > 0 ? lines.slice(-tail).join("\n") : "";
    return { out: [describeRecord(fresh), "", shown].join("\n").trimEnd(), code: 0 };
  }

  if (verb === "cancel") {
    const rec = readRecord(cwd, args[0] ?? "");
    // Cancelling something already gone is not an error; contract 010 pins this to 0.
    if (rec === null) return { out: "No job with id: " + (args[0] ?? ""), code: 0 };
    const next = cancel(rec);
    return { out: next.id + " " + next.status, code: 0 };
  }

  if (verb === "drain") {
    const session = flagValue(args, "--session");
    const stateDir = flagValue(args, "--cwd");
    if ((args.includes("--session") && session === null) || (args.includes("--cwd") && stateDir === null)) {
      return { out: USAGE, code: 1 };
    }
    // Jobs stay with the directory where `bg run` was called. --cwd only names the one
    // that holds the session state. Nothing is adopted or marked before the check passes.
    const bound = resolveMutationSession({
      cwd: stateDir === null ? cwd : resolve(cwd, stateDir),
      cwdGiven: stateDir !== null,
      invokedFrom: cwd,
      explicit: session ?? undefined,
      env: process.env,
    }) as SessionResolution;
    if (!bound.ok) return { out: "bg drain: " + bound.error, code: 1 };
    if (bound.sessionId === null) return { out: USAGE, code: 1 };
    const sessionId = bound.sessionId;
    const own = selectUndelivered(cwd, sessionId);
    // Claim no more than this call hands over, so the rest stays with its session.
    const taken = args.includes("--adopt")
      ? adopt(selectFromOthers(cwd, sessionId).slice(0, DRAIN_BATCH_LIMIT - own.length), sessionId)
      : [];
    const due = [...own, ...taken];
    markDelivered(due);
    const more = selectUndelivered(cwd, sessionId, 1).length > 0;
    const others = selectFromOthers(cwd, sessionId).length;
    const json = args.includes("--json");
    const adoptCommand = others === 0 ? null
      : withCwd("cxc bg drain" + (session === null ? "" : " --session " + sessionId), stateDir ?? undefined) + " --adopt" + (json ? " --json" : "");
    const text = due.length === 0 ? "" : completionText(due, sessionId)
      + (more ? "\nMore results are waiting. Run cxc bg drain again." : "");
    if (json) return { out: JSON.stringify({ delivered: text.length > 0, text, others, adoptCommand }), code: 0 };
    const offer = adoptCommand === null ? [] : ["Not from this session: " + others + " finished. To take them: " + adoptCommand];
    return { out: [text.length > 0 ? text : "No finished jobs to deliver.", ...offer].join("\n"), code: 0 };
  }

  return { out: USAGE, code: 0 };
}

function main(): void {
  const argv = process.argv.slice(2);
  const { out, code } = run(argv, process.cwd());
  if (out.length > 0) process.stdout.write(out + "\n");
  process.exit(code);
}

// Entry guard mirrors skill-search/src/cli.ts: importing this module from a test must
// not execute main(), and a symlinked bin path must still match.
function realOrSelf(p: string): string {
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
}
const invokedPath = process.argv[1] ? realOrSelf(resolve(process.argv[1])) : "";
if (invokedPath === realOrSelf(fileURLToPath(import.meta.url))) {
  // Remove in the release after the one that drops lifecycle hooks.
  if (process.argv[2] === "hook") process.exit(0);
  main();
}
