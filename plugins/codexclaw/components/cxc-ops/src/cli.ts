/**
 * cli.ts — `cxc-ops` entry point (L20). Subcommands: doctor | reset.
 *
 * Resolves the plugin root relative to this compiled file (dist/ -> component ->
 * components -> plugin root). Operations are synchronous. Exit codes: doctor
 * FAIL -> 1; reset and successful operations -> 0. Unknown
 * subcommands print the usage line and exit 0 (informational, not an error).
 */
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { realpathSync } from "node:fs";
import { homedir } from "node:os";
import { runDoctor, renderDoctor } from "./doctor.ts";
import { parseResetScope, runReset, renderReset } from "./reset.ts";

function pluginRootFrom(metaUrl: string): string {
  // dist/cli.js -> components/cxc-ops/dist -> components/cxc-ops -> components -> <pluginRoot>
  const here = dirname(fileURLToPath(metaUrl));
  return resolve(here, "..", "..", "..");
}

const USAGE = "cxc-ops <doctor|reset [--state|--generated|--goalplans|--all]>";
const RESET_FLAGS = ["--state", "--generated", "--goalplans", "--all"];
const RESET_USAGE = [
  "cxc reset: delete codexclaw state in the .codexclaw folder of the current directory",
  "",
  "Usage:",
  "  cxc reset [--state]     session state, the ledger and interview records (the default)",
  "  cxc reset --generated   the interview freeze files",
  "  cxc reset --goalplans   the goal plans",
  "  cxc reset --all         the whole .codexclaw folder",
  "  cxc reset --help        print this text and delete nothing",
  "",
  "Files are deleted at once and cannot be restored. State kept outside the checkout stays.",
].join("\n");
const DOCTOR_USAGE = [
  "cxc doctor: check the plugin files, feature flags, session state and recall index",
  "",
  "Usage:",
  "  cxc doctor [--json] [--codex-home <path>]",
].join("\n");

interface DoctorCliOptions {
  codexHome: string;
}

function parseDoctorOptions(args: string[]): DoctorCliOptions {
  const options: DoctorCliOptions = { codexHome: process.env.CODEX_HOME ?? join(homedir(), ".codex") };
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] !== "--codex-home") throw new Error(`unknown doctor option: ${args[index]}`);
    const value = args[index + 1];
    if (!value) throw new Error("--codex-home requires a value");
    options.codexHome = resolve(value);
    index += 1;
  }
  return options;
}

export async function main(argv: string[], metaUrl: string): Promise<number> {
  const cmd = argv[0] ?? "help";
  const rest = argv.slice(1);
  if (rest.some((a) => a === "--help" || a === "-h" || a === "help")) {
    process.stdout.write(`${cmd === "reset" ? RESET_USAGE : cmd === "doctor" ? DOCTOR_USAGE : USAGE}\n`);
    return 0;
  }

  switch (cmd) {
    case "doctor": {
      const jsonMode = rest.includes("--json");
      const options = parseDoctorOptions(rest.filter(a => a !== "--json"));
      const report = runDoctor(pluginRootFrom(metaUrl), undefined, options);
      if (jsonMode) {
        process.stdout.write(JSON.stringify(report, null, 2) + "\n");
      } else {
        process.stdout.write(`${renderDoctor(report)}\n`);
      }
      return report.overall === "FAIL" ? 1 : 0;
    }
    case "reset": {
      // A flag this command does not know must not fall back to the default reset.
      const unknown = rest.find((a) => !RESET_FLAGS.includes(a));
      if (unknown !== undefined) throw new Error(`unknown reset option: ${unknown}. Nothing was removed. Run cxc reset --help.`);
      const scope = parseResetScope(rest);
      const result = runReset(process.cwd(), scope);
      process.stdout.write(`${renderReset(result)}\n`);
      return 0;
    }
    default:
      process.stdout.write(`${USAGE}\n`);
      return 0;
  }
}

// Direct-exec guard: run only when invoked as a script, not when imported by tests.
// Compare via realpath — the plugin cache reaches this file through a symlinked
// components/ dir, so a plain resolve() comparison misses real runs.
function realOrSelf(p: string): string {
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
}
const invokedPath = process.argv[1] ? realOrSelf(resolve(process.argv[1])) : "";
const selfPath = realOrSelf(fileURLToPath(import.meta.url));
if (invokedPath === selfPath) {
  // Remove in the release after the one that drops lifecycle hooks.
  if (process.argv[2] === "hook") process.exit(0);
  main(process.argv.slice(2), import.meta.url).then(
    (code) => process.exit(code),
    (err) => {
      process.stderr.write(`cxc-ops error: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exit(1);
    },
  );
}
