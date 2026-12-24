#!/usr/bin/env node
/**
 * pabcd-state — entry of every `cxc` verb that reads or moves loop state.
 *
 * State lives in files (no orchestrator server):
 *  - .codexclaw/sessions/<session>.json  (per-session phase)
 *  - .codexclaw/ledger.jsonl             (transition audit trail)
 *
 * argv: [node, cli.ts, kind, ...rest] e.g. ["...", "...", "orchestrate", "status"].
 * Each verb module is loaded with import() in its own branch, so a command only pays for
 * what it runs.
 */
import { readSync } from "node:fs";
import { wantsHelp } from "./argv-check.ts";

const MAX_STDIN_BYTES = 4 * 1024 * 1024;

interface StdinRead {
  raw: string;
  overflow: boolean;
}

function readStdin(): StdinRead {
  try {
    const chunks: Buffer[] = [];
    let total = 0;
    for (;;) {
      const buffer = Buffer.allocUnsafe(Math.min(64 * 1024, MAX_STDIN_BYTES + 1 - total));
      const read = readSync(0, buffer, 0, buffer.length, null);
      if (read === 0) break;
      total += read;
      if (total > MAX_STDIN_BYTES) return { raw: "", overflow: true };
      chunks.push(buffer.subarray(0, read));
    }
    return { raw: Buffer.concat(chunks, total).toString("utf8"), overflow: false };
  } catch {
    return { raw: "", overflow: false };
  }
}

function loopLabel(kind: string): string {
  return kind === "goalplan" ? "goalplan (deprecated, use 'loop')" : "loop";
}

async function main(): Promise<void> {
  const kind = process.argv[2];

  // Session identity for every verb that takes one.
  let argv = process.argv.slice(3);
  // Help and unknown flags come first: binding a session may create its state file.
  const help = wantsHelp(argv) || argv[0] === "help";
  if (help) argv = ["--help"];
  if (kind !== undefined) {
    const { verbFlagError } = await import("./verb-flags.ts");
    const refused = help ? null : verbFlagError(kind, argv);
    if (refused !== null) {
      process.stderr.write(`${refused}\n`);
      process.exit(1);
    }
    if (kind === "loop" || kind === "goalplan") {
      const { parseGoalplanCliArgs } = await import("./goalplan-cli.ts");
      const parsed = parseGoalplanCliArgs(argv, process.cwd());
      if ("error" in parsed) {
        process.stderr.write(`${loopLabel(kind)}: ${parsed.error}\n`);
        process.exit(1);
      }
    }
    const { withSessionArg } = await import("./session-resolve.ts");
    const bound = withSessionArg(kind, argv, process.cwd(), process.env);
    if (!bound.ok) {
      process.stderr.write(`${kind}: ${bound.error}\n`);
      process.exit(1);
    }
    argv = bound.argv;
  }

  if (kind === "session") {
    const { runSessionCli } = await import("./session-cli.ts");
    const result = runSessionCli(argv, process.cwd());
    process.stdout.write(`${result.output}\n`);
    process.exit(result.code);
  }

  // `freeze` command path (L10.3 runtime wiring): build/preview the freeze
  // manifest + run a stale check.
  if (kind === "freeze") {
    try {
      const { parseFreezeArgs, requireKnownSession, runFreeze } = await import("./freeze-cli.ts");
      const args = parseFreezeArgs(argv);
      requireKnownSession(args, process.env);
      const out = runFreeze(args);
      process.stdout.write(`${out}\n`);
      process.exit(0);
    } catch (err) {
      process.stderr.write(`freeze failed: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exit(1);
    }
  }

  // `orchestrate` command path (L4): drive the FSM from the terminal (agent-gated).
  if (kind === "orchestrate") {
    const { parseOrchestrateCliArgs, renderOrchestrateParseError, runOrchestrateCli } = await import("./orchestrate-cli.ts");
    const parsed = parseOrchestrateCliArgs(argv, process.cwd());
    if ("error" in parsed) {
      process.stderr.write(`${renderOrchestrateParseError(parsed)}\n`);
      process.exit(1);
    }
    const result = runOrchestrateCli(parsed, {}, process.env);
    process.stdout.write(`${result.output}\n`);
    process.exit(result.code);
  }

  // `metric` command path (emergence harness): record/show true-objective metrics.
  if (kind === "metric") {
    const stdin = argv[0] === "ingest" ? readStdin() : { raw: "", overflow: false };
    if (stdin.overflow) {
      process.stderr.write(`metric: stdin exceeds ${MAX_STDIN_BYTES} bytes\n`);
      process.exit(1);
    }
    const { runMetricCli } = await import("./metric-cli.ts");
    const result = runMetricCli(argv, process.cwd(), stdin.raw);
    process.stdout.write(`${result.output}\n`);
    process.exit(result.code);
  }

  // `loop` command path: the full project-local goalplan verb set.
  // `goalplan` is a deprecated alias for `loop`.
  if (kind === "loop" || kind === "goalplan") {
    const label = loopLabel(kind);
    const { parseGoalplanCliArgs, runGoalplanCli } = await import("./goalplan-cli.ts");
    const parsed = parseGoalplanCliArgs(argv, process.cwd());
    if ("error" in parsed) {
      process.stderr.write(`${label}: ${parsed.error}\n`);
      process.exit(1);
    }
    const result = runGoalplanCli(parsed, process.env);
    process.stdout.write(`${result.output}\n`);
    process.exit(result.code);
  }

  // `divergence` command path (emergence harness): project-local mode + candidate archive.
  if (kind === "divergence") {
    const { runDivergenceCli } = await import("./divergence-cli.ts");
    const result = runDivergenceCli(argv, process.cwd());
    process.stdout.write(`${result.output}\n`);
    process.exit(result.code);
  }

  // `release` command path (260815 wp3): assemble and verify the release candidate
  // manifest. release-gate.ts shipped the schema but nothing produced a manifest, so
  // the gate could not refuse anything; this is the producer.
  if (kind === "release") {
    const { runReleaseCli } = await import("./release-cli.ts");
    const result = runReleaseCli(argv, process.cwd());
    process.stdout.write(`${result.output}\n`);
    process.exit(result.code);
  }

  // `state` / `devlog` (261020): inspect, sync and migrate the resolved state root.
  if (kind === "state" || kind === "devlog") {
    const { runDevlogCli, runStateCli } = await import("./state-cli.ts");
    const result = kind === "state" ? runStateCli(argv, process.cwd()) : runDevlogCli(argv, process.cwd());
    (result.code === 0 ? process.stdout : process.stderr).write(`${result.output}\n`);
    process.exit(result.code);
  }

  // `plan` command path (260714 wp2): scaffold the devlog/_plan unit the P>A
  // plan-gate verifies.
  if (kind === "plan") {
    const { parsePlanCliArgs, runPlanCli } = await import("./plan-cli.ts");
    const parsed = parsePlanCliArgs(argv, process.cwd());
    if ("error" in parsed) {
      process.stderr.write(`plan: ${parsed.error}\n`);
      process.exit(1);
    }
    const result = runPlanCli(parsed);
    process.stdout.write(`${result.output}\n`);
    process.exit(result.code);
  }

  // `receipt` command path (075): run a command and record what happened, so the
  // C>D gate reads an observation instead of a claim.
  if (kind === "receipt") {
    const { parseReceiptCliArgs, runReceiptCli } = await import("./receipt-cli.ts");
    const parsed = parseReceiptCliArgs(argv, process.cwd());
    if ("error" in parsed) {
      process.stderr.write(`receipt: ${parsed.error}\n`);
      process.exit(1);
    }
    const result = runReceiptCli(parsed);
    process.stdout.write(`${result.output}\n`);
    process.exit(result.code);
  }

  // `scan` command path (260724 WP1): record interview questions, answers and a
  // contradiction-scan round: interview ledger event + tracker counters.
  if (kind === "scan") {
    const { parseScanCliArgs, runScanCli } = await import("./scan-cli.ts");
    const parsed = parseScanCliArgs(argv, process.cwd());
    if ("error" in parsed) {
      process.stderr.write(`scan: ${parsed.error}\n`);
      process.exit(1);
    }
    const result = runScanCli(parsed);
    process.stdout.write(`${result.output}\n`);
    process.exit(result.code);
  }

  process.stderr.write("pabcd-state: unknown command '" + (kind ?? "") + "'\n");
  process.exit(2);
}

// Remove in the release after the one that drops lifecycle hooks.
if (process.argv[2] === "hook") process.exit(0);
void main();
