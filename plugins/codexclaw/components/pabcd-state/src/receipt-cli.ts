import { ensureDurableDir } from "./codexclaw-dir.ts";
import { DurableStateDisabledError, evidenceDir } from "./state-root.ts";
/**
 * receipt-cli.ts — `cxc receipt test` (075).
 *
 * Runs a command and records what happened. The point is that the agent does not
 * choose the numbers: exitCode and command are observed here rather than typed
 * into an attestation. That only holds for receipts this producer wrote — the gate
 * cannot authenticate provenance, so a hand-written file is still possible.
 *
 * Source identity is captured before AND after the run with the same exclusion the
 * C>D gate uses. Capturing once would mark the receipt stale the moment it is
 * written, and a command that rewrites tracked files (a formatter, a snapshot
 * update) has no business closing a check with the tree it just changed.
 */
import { spawnSync } from "node:child_process";
import { withCwd } from "./cwd-flag.ts";
import { commandInvocation } from "./win-exec.ts";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readState } from "./state.ts";
import { compareSource, gitEnv } from "./source-identity.ts";
import { resolveSessionSource } from "./session-source.ts";
import { captureSessionSourceIdentity } from "./session-source-identity.ts";
import { sanitizeKey } from "./state.ts";

export interface ReceiptCliArgs {
  verb: "test" | "help";
  cwd: string;
  session?: string;
  command: string[];
  /** --cwd as typed, repeated in printed advice. */
  cwdFlag?: string;
  /** #49: repo-relative paths the check command is expected to rewrite. */
  generated?: string[];
}

export interface ReceiptCliParseError { error: string }

/** Everything after `--` is the command; nothing before it is. */
export function parseReceiptCliArgs(argv: string[], cwd: string): ReceiptCliArgs | ReceiptCliParseError {
  const verb = (argv[0] ?? "").toLowerCase();
  // #47: --help was reported as an unknown verb, so the flags could only be learned
  // from rejections.
  if (verb === "help" || verb === "--help" || verb === "-h") {
    return { verb: "help", cwd, command: [] };
  }
  if (verb !== "test") {
    return { error: `unknown receipt verb '${argv[0] ?? ""}' (expected test); run cxc receipt --help` };
  }
  const out: ReceiptCliArgs = { verb: "test", cwd, command: [] };
  let i = 1;
  for (; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") { i++; break; }
    if (a === "--session") out.session = argv[++i];
    else if (a === "--cwd") { out.cwdFlag = argv[++i]; out.cwd = out.cwdFlag ?? cwd; }
    else if (a === "--generated") {
      const v = argv[++i];
      if (typeof v !== "string" || v.length === 0) {
        return { error: "receipt test: --generated needs a repo-relative path" };
      }
      out.generated = [...(out.generated ?? []), v.replace(/\\/g, "/").replace(/^\.\//, "")];
    }
    else return { error: `unexpected argument '${a}' before --` };
  }
  out.command = argv.slice(i).filter((a) => typeof a === "string" && a.length > 0);
  return out;
}

/** One receipt per session, at a fixed name, so a failed re-run cannot leave an
 *  earlier success behind under a different filename. */
export function receiptPathFor(cwd: string, sessionId: string): string {
  return join(evidenceDir(cwd), sanitizeKey(sessionId), "test-receipt.json");
}

export interface ReceiptCliResult { output: string; code: number }

export function runReceiptCli(args: ReceiptCliArgs): ReceiptCliResult {
  try {
    return runReceiptCliInner(args);
  } catch (err) {
    if (err instanceof DurableStateDisabledError) return { output: `receipt: ${err.message}`, code: 1 };
    throw err;
  }
}

function runReceiptCliInner(args: ReceiptCliArgs): ReceiptCliResult {
  if (args.verb === "help") {
    return {
      output: [
        "cxc receipt — record a check receipt that binds a command's result to a source tree",
        "",
        "Usage:",
        "  cxc receipt test [--session <id>] [--cwd <path>] [--generated <path>]... -- <command> [args...]",
        "  cxc receipt --help",
        "",
        "Notes:",
        "  Everything after `--` is the command; nothing before it is.",
        "  Omit --session inside Codex; a plain terminal must pass it.",
        "  The session must be at phase C — a receipt is produced during Check.",
        "  The receipt is written to <evidence root>/<session>/test-receipt.json (<cwd>/.codexclaw/evidence",
        "  in repo mode; cxc state path prints the root)",
        "  and is refused if the command changes the source while it runs.",
        "  --generated declares paths the check REGENERATES by design (a validator that",
        "  rebuilds its own artifacts). Repeatable. Undeclared rewrites are still refused.",
        "",
        "Example:",
        "  cxc receipt test -- npm test",
      ].join("\n"),
      code: 0,
    };
  }
  const session = (args.session ?? "").trim();
  if (session.length === 0) return { output: "receipt test: --session <id> is required outside a Codex session", code: 1 };
  if (args.command.length === 0) {
    return { output: `receipt test: a command is required after \`--\`, e.g. \`${withCwd("cxc receipt test -- npm test", args.cwdFlag)}\``, code: 1 };
  }
  const state = readState(args.cwd, session);
  if (state.phase !== "C") {
    return { output: `receipt test: session is at ${state.phase}, not C — a check receipt is produced during Check`, code: 1 };
  }
  if (!state.checkEpoch) {
    return {
      output: `receipt test: no check binding on this session. Step back with \`${withCwd("cxc orchestrate B", args.cwdFlag)}\` and re-enter \`${withCwd("cxc orchestrate C", args.cwdFlag)}\` to mint one (this cycle predates CHECK-BINDING-01).`,
      code: 1,
    };
  }

  const path = receiptPathFor(args.cwd, session);
  // 261020: validate the durable root BEFORE touching anything under it, so a disabled or
  // redirected root never has a file removed (security review r2).
  ensureDurableDir(args.cwd);
  // Clear first: a stale success must not survive a failing re-run.
  rmSync(path, { force: true });

  let sourceCwd: string;
  try { sourceCwd = resolveSessionSource(args.cwd, session); }
  catch (err) { return { code: 1, output: `receipt test: SOURCE-ROOT: ${err instanceof Error ? err.message : String(err)}` }; }

  const capture = {
    excludeCodexclawArtifacts: true,
    ...(args.generated && args.generated.length > 0 ? { generatedPaths: args.generated } : {}),
  };
  const before = captureSessionSourceIdentity(args.cwd, session, capture);
  const [bin, ...rest] = args.command;
  // Issue #40: `npm` is the command people actually pass here, and a bare
  // shell-less spawn of it cannot work on Windows - the name alone skips PATHEXT
  // (ENOENT) and the resolved `npm.cmd` is refused outright (EINVAL). Resolving
  // through win-exec routes only .cmd/.bat via a caret-escaped ComSpec line, so
  // shell:false still holds and the recorded command stays the argv the user gave.
  const invocation = commandInvocation(bin, rest);
  // The check command runs in the bound source tree, so Git inside it must resolve that
  // tree from cwd alone: inherited GIT_DIR/GIT_WORK_TREE would let a clean native checkout
  // certify a dirty bound worktree (reviewer probe, wp4 round 2).
  const run = spawnSync(invocation.file, invocation.args, {
    cwd: sourceCwd,
    stdio: "inherit",
    shell: false,
    ...invocation.options,
    env: gitEnv(),
  });
  let after;
  try { after = captureSessionSourceIdentity(args.cwd, session, capture); }
  catch (err) { return { code: 1, output: `receipt test: SOURCE-ROOT: ${err instanceof Error ? err.message : String(err)}; no receipt written` }; }

  if (run.error || typeof run.status !== "number") {
    return { output: `receipt test: the command did not run to completion (${run.error?.message ?? "terminated by signal"}); no receipt written`, code: 1 };
  }
  if (run.status !== 0) {
    return { output: `receipt test: the command exited ${run.status}; no receipt written`, code: run.status };
  }
  const cmp = compareSource(before, after);
  if (cmp.kind === "different") {
    return {
      output: [
        `receipt test: the command changed the source while running (${cmp.detail}); no receipt written — a check cannot certify a tree it rewrote.`,
        "If the check REGENERATES artifacts by design, declare them:",
        `  ${withCwd("cxc receipt test --generated <path> -- <command>", args.cwdFlag)}`,
        "(repeatable; a path covers that file or that directory. Undeclared rewrites are still refused.)",
      ].join("\n"),
      code: 1,
    };
  }
  if (cmp.kind === "unavailable") {
    return { output: `receipt test: git could not resolve the source identity (${cmp.reason}); no receipt written`, code: 1 };
  }

  const receipt = {
    kind: "test" as const,
    sourceIdentity: after,
    command: args.command.join(" "),
    exitCode: run.status,
    createdAt: new Date().toISOString(),
    ownerSessionId: session,
    checkEpoch: state.checkEpoch,
    // Recorded so a reader can see WHICH rewrites the check was allowed to make.
    ...(args.generated && args.generated.length > 0 ? { generatedPaths: args.generated } : {}),
  };
  ensureDurableDir(args.cwd);
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, `${JSON.stringify(receipt, null, 2)}\n`);
  return { output: path, code: 0 };
}
