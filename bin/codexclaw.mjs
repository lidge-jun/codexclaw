#!/usr/bin/env node
/**
 * codexclaw CLI entry.
 *
 * Commands:
 *   codexclaw enable              activate declared codex feature flags (config-guard)
 *   codexclaw uninstall|disable   revert flags codexclaw enabled (config-guard)
 *   codexclaw status              show declared feature-flag state (config-guard)
 *   codexclaw doctor              run plugin health checks (cxc-ops)
 *   codexclaw reset               remove scoped .codexclaw state/generated files (cxc-ops)
 *   codexclaw orchestrate         drive IPABCD state with agent-gated attest evidence
 *   codexclaw freeze              freeze the interview plan + surface the goal-activation handoff
 *   codexclaw metric              record/show objective metrics for emergence-harness loops
 *   codexclaw divergence          record divergence mode + candidate archive state
 *   codexclaw loop                full project-local goalplan verb set
 *   codexclaw goalplan            (deprecated alias for loop)
 *   codexclaw serve               run the bridge server (GUI static + API + messenger bots)
 *   codexclaw service             install/uninstall/status the serve daemon (launchd)
 *   codexclaw gui                 launch the codexclaw web dashboard
*   codexclaw subagents           read/write per-role subagent model+prompt config
 *   codexclaw map                 list files with the symbols they define (repo-map skill, python3)
 *   codexclaw provider            show read-only opencodex (ocx) provider status
 *   codexclaw chat search         read-only recall search over ~/.codex rollouts (recall)
 *   codexclaw memory search       read-only search over ~/.codex memories (recall)
 *   codexclaw skill search|show   remote dormant-skill search over cli-jaw-skills/hermes/clawhub/gh (skill-search)
 *
 * This file is a thin delegator over compiled component CLIs; provider detection is
 * read-only and does not toggle or ensure opencodex.
 */
import { spawnSync } from "node:child_process";
import { delimiter, dirname, isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { repoMapVenvPython, runRepoMap, selectRepoMapCommand } from "../plugins/codexclaw/bin/repo-map.mjs";

// Tests import the ladder helpers from here.
export { repoMapVenvPython, selectRepoMapCommand };

const here = dirname(fileURLToPath(import.meta.url));
const configGuardCli = join(
  here,
  "..",
  "plugins",
  "codexclaw",
  "components",
  "config-guard",
  "dist",
  "cli.js",
);

const cxcOpsCli = join(
  here,
  "..",
  "plugins",
  "codexclaw",
  "components",
  "cxc-ops",
  "dist",
  "cli.js",
);

const pabcdStateCli = join(
  here,
  "..",
  "plugins",
  "codexclaw",
  "components",
  "pabcd-state",
  "dist",
  "cli.js",
);

const subagentConfigCli = join(
  here,
  "..",
  "plugins",
  "codexclaw",
  "components",
  "subagent-config",
  "dist",
  "cli.js",
);

const recallCli = join(
  here,
  "..",
  "plugins",
  "codexclaw",
  "components",
  "recall",
  "dist",
  "cli.js",
);

const providerBridgeCli = join(
  here,
  "..",
  "plugins",
  "codexclaw",
  "components",
  "provider-bridge",
  "dist",
  "cli.js",
);

const messengerBridgeCli = join(
  here,
  "..",
  "plugins",
  "codexclaw",
  "components",
  "messenger-bridge",
  "dist",
  "cli.js",
);

const skillSearchCli = join(
  here,
  "..",
  "plugins",
  "codexclaw",
  "components",
  "skill-search",
  "dist",
  "cli.js",
);

/**
 * Windows spawn helpers, inlined.
 *
 * bin/codexclaw.mjs is plain ESM with no build step, so it cannot import the TS
 * win-exec module the components use; it carries the same three rules here.
 *
 *  1. npm-installed CLIs are .cmd shims, and Node refuses shell-less .cmd spawns
 *     after the CVE-2024-27980 hardening (measured here as EINVAL, not ENOENT).
 *  2. A bare command name skips PATHEXT resolution, so spawnSync("npm") ENOENTs
 *     even with npm.cmd on PATH.
 *  3. shell:true is NOT the fix: Node does not escape cmd metacharacters there,
 *     and guiDir can contain spaces or an ampersand.
 */

/** Case-insensitive env lookup: a child can arrive with Path, PATH, or both. */
export function envValue(env, name) {
  const direct = env[name];
  if (direct !== undefined) return direct;
  const lower = name.toLowerCase();
  for (const key of Object.keys(env)) {
    if (key.toLowerCase() === lower) return env[key];
  }
  return undefined;
}

const DEFAULT_PATHEXT = ".COM;.EXE;.BAT;.CMD";

/** Resolve command against PATH x PATHEXT. Returns the input when nothing matches. */
export function resolveWindowsCommand(command, env) {
  if (command.includes("/") || command.includes("\\") || isAbsolute(command)) return command;
  const exts = (envValue(env, "PATHEXT") ?? DEFAULT_PATHEXT).split(";").filter((e) => e.length > 0);
  const dirs = (envValue(env, "PATH") ?? "").split(delimiter).filter((d) => d.length > 0);
  for (const dir of dirs) {
    for (const ext of exts) {
      const candidate = join(dir, command + ext);
      if (existsSync(candidate)) return candidate;
      // Case-sensitive filesystems (WSL, Linux CI): PATHEXT spells ".EXE" but
      // real shims are "npm.cmd" / "gh.exe", so retry the lowercased extension
      // before giving up. On win32 this second stat is a no-op hit anyway.
      const lowered = join(dir, command + ext.toLowerCase());
      if (existsSync(lowered)) return lowered;
    }
  }
  return command;
}

/** cross-spawn's escaping: double backslashes before quotes, quote, then caret. */
function escapeCmdArg(arg) {
  let out = arg.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\*)$/, "$1$1");
  out = `"${out}"`;
  return out.replace(/[()%!^"<>&|;, ]/g, "^$&");
}

function escapeCmdCommand(command) {
  return command.replace(/[()%!^"<>&|;, ]/g, "^$&");
}

/**
 * Build the spawn shape for command. POSIX is a passthrough; win32 resolves
 * PATHEXT and routes only .cmd/.bat through cmd.exe.
 */
export function commandInvocation(command, args, platform = process.platform, env = process.env) {
  if (platform !== "win32") return { file: command, args: [...args], options: {} };
  const resolved = resolveWindowsCommand(command, env);
  if (!/\.(cmd|bat)$/i.test(resolved)) return { file: resolved, args: [...args], options: {} };
  const line = [escapeCmdCommand(resolved), ...args.map(escapeCmdArg)].join(" ");
  return {
    file: envValue(env, "ComSpec") ?? "cmd.exe",
    args: ["/d", "/s", "/c", `"${line}"`],
    options: { windowsVerbatimArguments: true },
  };
}

/**
 * Delegate to the compiled config-guard CLI; returns its exit code.
 * Takes an ARRAY: `config set <key> <value>` has to keep its arguments.
 */
function runConfigGuard(args) {
  const res = spawnSync(process.execPath, [configGuardCli, ...args], { stdio: "inherit" });
  return typeof res.status === "number" ? res.status : 1;
}

/** Delegate to the compiled cxc-ops CLI (doctor/reset); returns its exit code. */
function runCxcOps(args) {
  const res = spawnSync(process.execPath, [cxcOpsCli, ...args], { stdio: "inherit" });
  return typeof res.status === "number" ? res.status : 1;
}

/** Delegate to the compiled pabcd-state CLI. argv: [kind, ...rest]. */
function runPabcdState(args) {
  const res = spawnSync(process.execPath, [pabcdStateCli, ...args], { stdio: "inherit" });
  return typeof res.status === "number" ? res.status : 1;
}

/** Delegate to the compiled subagent-config CLI. argv: ["subagents", ...rest]. */
function runSubagents(args) {
  const dispatch = args[1] === "dispatch";
  const entry = dispatch ? subagentConfigCli.replace(/cli\.js$/, "fallback-dispatch-cli.js") : subagentConfigCli;
  const res = spawnSync(process.execPath, [entry, ...(dispatch ? args.slice(2) : args)], { stdio: "inherit" });
  return typeof res.status === "number" ? res.status : 1;
}

/** Delegate to the compiled recall CLI. argv: [kind, "search", ...rest], kind ∈ chat|memory. */
function runRecall(args) {
  const res = spawnSync(process.execPath, [recallCli, ...args], { stdio: "inherit" });
  return typeof res.status === "number" ? res.status : 1;
}

/** Delegate to the compiled skill-search CLI. argv: ["search"|"show", ...rest]. */
function runSkillSearch(args) {
  const res = spawnSync(process.execPath, [skillSearchCli, ...args], { stdio: "inherit" });
  return typeof res.status === "number" ? res.status : 1;
}

/** Delegate to the compiled messenger-bridge CLI. argv: ["serve", ...rest]. */
function runMessengerBridge(args) {
  const res = spawnSync(process.execPath, [messengerBridgeCli, ...args], { stdio: "inherit" });
  return typeof res.status === "number" ? res.status : 1;
}

/** Delegate to the compiled bg-wake CLI (background task registry). */
function runBgWake(args) {
  // providerBridgeCli ends in .../components/provider-bridge/dist/cli.js, so two levels
  // up is components/. One was missing here and every root "cxc bg" call failed to spawn.
  const cli = join(dirname(providerBridgeCli), "..", "..", "bg-wake", "dist", "cli.js");
  const res = spawnSync(process.execPath, [cli, ...args], { stdio: "inherit" });
  return res.status ?? 1;
}

/** Delegate to the compiled provider-bridge CLI in detect mode (read-only status). */
function runProvider(args) {
  const res = spawnSync(process.execPath, [providerBridgeCli, "detect", ...args], { stdio: "inherit" });
  return typeof res.status === "number" ? res.status : 1;
}

const TOP_LEVEL_HELP = [
  "cxc — codexclaw operator CLI",
  "",
  "Usage:",
  "  cxc <command> [args]",
  "  cxc --help",
  "",
  "Core:",
  "  enable                         activate declared Codex feature flags",
  "  disable | uninstall            revert flags codexclaw enabled when safe",
  "  status                         show declared feature-flag state",
  "  doctor                         run plugin health checks",
  "  reset                          remove scoped .codexclaw state/generated files",
  "  lint                           zero-dep discipline lint & shrink-only size ratchet",
  "  correct                        verify promoted /correct red/green fixture pairs",
  "",
  "PABCD / loop:",
  "  session current|bind           verify native identity or recover missing FSM state",
  "  orchestrate <verb>             drive IPABCD state (try: cxc orchestrate --help)",
  "  freeze                         freeze the interview plan and show goal handoff",
  "  loop <verb>                     manage the full project-local goalplan verb set",
  "  loop status | loop finish       where the loop stands and what is next / is it complete",
  "  goalplan <verb>                 deprecated alias for loop <verb>",
  "  plan init <slug> [--phases N]   scaffold a plan unit under the resolved devlog (cxc devlog path)",
  "  state path|sync|migrate         where durable state lives; sync/migrate the external root",
  "  devlog path                     print the resolved devlog directory",
  "  receipt test -- <command>       produce the test receipt a bound C>D requires",
  "  scan record|show                record interview coverage and contradiction scans",
  "  metric                         record/show objective metrics",
  "  divergence                     record divergence mode and candidate archive state",
  "",
  "Workspace intelligence:",
  "  map [dir]                      list the files of a folder with the symbols they define",
  "  chat search \"query\"             search Codex chat history",
  "  memory search \"query\"           search Codex memories",
  "  skill search|show              search and display dormant skills",
  "",
  "Operations:",
  "  subagents                      read/write per-role subagent model+prompt config",
  "  provider                       show read-only opencodex provider status",
  "  pr-wait <pr>                   wait for PR checks/readiness/change via gh (head-bound)",
  "  bg run|list|get|cancel|drain   background tasks; drain collects this session's results",
  "  serve                          run the bridge server",
  "  service                        install/uninstall/status the serve daemon",
  "  gui                            launch the web dashboard",
  "",
  "Agent notes:",
  "  Inside Codex omit --session; PABCD commands verify the session and create its state.",
  "  In a plain terminal pass --session cli to a PABCD command.",
  "  Every --attest object names the edge it advances: {\"from\":\"<phase>\",\"to\":\"<phase>\",\"did\":\"...\"}",
  "  plus that edge's keys. Run cxc orchestrate --help for the per-edge examples.",
  "  Use --json only on subcommands that document it, such as orchestrate status --json.",
  "  Every command takes --help or -h, prints its usage and changes nothing.",
].join("\n");

function renderTopLevelHelp() {
  return TOP_LEVEL_HELP;
}

function renderUnknownTopLevelCommand(cmd) {
  return `codexclaw: unknown command '${cmd}'\nRun \`cxc --help\` for usage.`;
}

// Only dispatch when executed directly; the ladder helpers are importable for tests.
// Compare via realpath: npm global installs and the plugin cache reach this file
// through symlinks, so a plain resolve() comparison misses real CLI runs.
function realOrSelf(p) {
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
}
const isMain = Boolean(
  process.argv[1] &&
    realOrSelf(fileURLToPath(import.meta.url)) === realOrSelf(resolve(process.argv[1])),
);
const cmd = process.argv[2] ?? "help";
if (isMain) switch (cmd) {
  case "help":
  case "--help":
  case "-h":
    console.log(renderTopLevelHelp());
    process.exit(0);
    break;
  // #47: `cxc --version` was an unknown command, so the only way to learn which
  // payload was live was to read the cache directory name.
  case "version":
  case "--version":
  case "-v": {
    try {
      const manifestPath = join(here, "..", "plugins", "codexclaw", ".codex-plugin", "plugin.json");
      console.log(JSON.parse(readFileSync(manifestPath, "utf8")).version ?? "unknown");
      process.exit(0);
    } catch (err) {
      console.error(`cxc --version: could not read the plugin manifest (${err.code ?? err.message})`);
      process.exit(1);
    }
    break;
  }
  case "enable":
    process.exit(runConfigGuard(["enable", ...process.argv.slice(3)]));
    break;
  case "uninstall":
  case "disable":
    // The verb is rewritten to `disable`, then the REST of argv is appended.
    // Forwarding slice(2) verbatim would send a raw `uninstall` token, which
    // config-guard main() has no case for: it would hit the switch default and
    // print a usage error instead of disabling.
    process.exit(runConfigGuard(["disable", ...process.argv.slice(3)]));
    break;
  case "status":
    process.exit(runConfigGuard(["status", ...process.argv.slice(3)]));
    break;
  case "config":
    // The managed ~/.codex/config.toml keys are owned by config-guard.
    process.exit(runConfigGuard(process.argv.slice(2)));
    break;
  case "doctor":
  case "reset":
    process.exit(runCxcOps(process.argv.slice(2)));
    break;
  case "session":
  case "orchestrate":
    // pabcd-state CLI expects argv as [kind, ...rest]; kind === "orchestrate".
    process.exit(runPabcdState(process.argv.slice(2)));
    break;
  case "freeze":
    // pabcd-state CLI expects argv as [kind, ...rest]; kind === "freeze".
    // Surfaces the goal-activation handoff (GOAL_ACTIVATION_DIRECTIVE) to the
    // operator/main session when the interview is ready; codexclaw never writes
    // the goal DB itself.
    process.exit(runPabcdState(process.argv.slice(2)));
    break;
  case "metric":
    // pabcd-state CLI expects argv as [kind, ...rest]; kind === "metric".
    process.exit(runPabcdState(process.argv.slice(2)));
    break;
  case "divergence":
    // pabcd-state CLI expects argv as [kind, ...rest]; kind === "divergence".
    process.exit(runPabcdState(process.argv.slice(2)));
    break;
  case "loop":
  case "goalplan":
    // pabcd-state CLI expects argv as [kind, ...rest]; kind === "loop" or "goalplan".
    // Full project-local goalplan verb set; never writes the host goal DB.
    process.exit(runPabcdState(process.argv.slice(2)));
    break;
  case "plan":
    // pabcd-state CLI expects argv as [kind, ...rest]; kind === "plan".
    // Scaffolds devlog/_plan/YYMMDD_slug/ for the P>A plan-artifact gate (260714 wp2).
    process.exit(runPabcdState(process.argv.slice(2)));
    break;
  case "state":
  case "devlog":
    // pabcd-state CLI expects argv as [kind, ...rest]; kind === "state" or "devlog".
    // Resolved durable state root: path / sync / migrate (261020 external state root).
    process.exit(runPabcdState(process.argv.slice(2)));
    break;
  case "release":
    // pabcd-state CLI expects argv as [kind, ...rest]; kind === "release".
    // Release-candidate manifest producer + fail-closed verifier (260815 wp3).
    process.exit(runPabcdState(process.argv.slice(2)));
    break;
  case "receipt":
    // pabcd-state CLI expects argv as [kind, ...rest]; kind === "receipt".
    // Runs a command and records the observed exit for the C>D gate (075).
    process.exit(runPabcdState(process.argv.slice(2)));
    break;
  case "scan":
    // pabcd-state CLI expects argv as [kind, ...rest]; kind === "scan".
    // Records an interview contradiction-scan round (H4, 260724): ledger event +
    // tracker counters, so the I->P readiness gate is passable without override.
    process.exit(runPabcdState(process.argv.slice(2)));
    break;
  case "serve":
  case "service":
    // messenger-bridge CLI expects argv as ["serve"|"service", ...rest].
    process.exit(runMessengerBridge(process.argv.slice(2)));
    break;
  case "gui": {
    const guiArgs = process.argv.slice(3);
    if (guiArgs.length > 0) {
      const help = guiArgs.some((a) => a === "--help" || a === "-h");
      if (!help) console.error("codexclaw gui: unexpected argument '" + guiArgs[0] + "'");
      console.log("Usage: cxc gui\n  Starts the local dashboard with Vite. It takes no flags.");
      process.exit(help ? 0 : 1);
    }
    const guiDir = join(here, "..", "plugins", "codexclaw", "gui");
    // npm workspaces hoist deps to the repo root, so check either location.
    const guiVite = join(guiDir, "node_modules", "vite");
    const rootVite = join(here, "..", "node_modules", "vite");
    if (!existsSync(guiVite) && !existsSync(rootVite)) {
      // Name the real directory rather than a POSIX-looking relative path.
      console.log(`codexclaw gui: dependencies not installed. Run \`npm install\` in ${guiDir} first.`);
      process.exit(1);
    }
    console.log("codexclaw gui: starting the dashboard (Vite will print the local URL)...");
    // npm on PATH is a .cmd shim Node refuses to exec shell-less, and a bare "npm"
    // skips PATHEXT, so this ENOENTs on Windows even though npm works in the same
    // shell. shell:true is NOT the fix - guiDir may contain spaces and Node does
    // not escape cmd metacharacters under shell:true.
    const inv = commandInvocation("npm", ["run", "dev"]);
    const res = spawnSync(inv.file, inv.args, { cwd: guiDir, stdio: "inherit", ...inv.options });
    if (res.error) {
      const hint =
        res.error.code === "ENOENT"
          ? "npm was not found on PATH; install Node.js/npm and retry"
          : `npm could not be launched: ${res.error.message}`;
      console.error(`codexclaw gui: ${hint}`);
      process.exit(1);
    }
    process.exit(typeof res.status === "number" ? res.status : 1);
    break;
  }
  case "chat":
  case "memory":
    // recall CLI expects argv as [kind, "search", ...rest]; read-only over ~/.codex.
    process.exit(runRecall(process.argv.slice(2)));
    break;
  case "skill":
    // skill-search CLI: remote dormant-skill search/show (jaw/hermes/clawhub/gh).
    process.exit(runSkillSearch(process.argv.slice(3)));
    break;
  case "subagents":
    process.exit(runSubagents(process.argv.slice(2)));
    break;
  case "map":
    process.exit(runRepoMap(process.argv.slice(3), commandInvocation));
    break;
  case "lint": {
    const { runLintCli } = await import("../plugins/codexclaw/scripts/lint-discipline.mjs");
    process.exit(runLintCli(process.argv.slice(3)));
    break;
  }
  case "correct": {
    const { runCorrectCli } = await import("../plugins/codexclaw/scripts/check-corrections.mjs");
    process.exit(runCorrectCli(process.argv.slice(3)));
    break;
  }
  case "pr-wait": {
    const { runPrWaitCli } = await import("../plugins/codexclaw/scripts/pr-wait.mjs");
    process.exit(await runPrWaitCli(process.argv.slice(3)));
    break;
  }
  case "provider":
    process.exit(runProvider(process.argv.slice(3)));
    break;
  case "bg":
    process.exit(runBgWake(process.argv.slice(3)));
    break;
  default:
    console.error(renderUnknownTopLevelCommand(cmd));
    process.exit(1);
}
