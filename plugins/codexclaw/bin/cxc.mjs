#!/usr/bin/env node
/**
 * Payload-resident `cxc` dispatcher shipped inside `plugins/codexclaw/`.
 * Command set mirrors root `bin/codexclaw.mjs` (verified by payload-bin.test.mjs).
 */
import { spawnSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import { dirname, join, resolve as resolvePath } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const payloadRoot = join(here, "..");

const componentCli = (name) => join(payloadRoot, "components", name, "dist", "cli.js");

/**
 * Verb -> component routing table. EXPORTED for the parity test that pins this
 * dispatcher against the repo-root bin (M2 anti-drift guard).
 */
export const COMMAND_TABLE = Object.freeze({
  enable: "config-guard",
  disable: "config-guard",
  uninstall: "config-guard",
  status: "config-guard",
  config: "config-guard",
  doctor: "cxc-ops",
  reset: "cxc-ops",
  session: "pabcd-state",
  orchestrate: "pabcd-state",
  freeze: "pabcd-state",
  metric: "pabcd-state",
  divergence: "pabcd-state",
  loop: "pabcd-state",
  goalplan: "pabcd-state",
  plan: "pabcd-state",
  state: "pabcd-state",
  devlog: "pabcd-state",
  scan: "pabcd-state",
  receipt: "pabcd-state",
  release: "pabcd-state",
  chat: "recall",
  memory: "recall",
  skill: "skill-search",
  subagents: "subagent-config",
  serve: "messenger-bridge",
  service: "messenger-bridge",
  provider: "provider-bridge",
  bg: "bg-wake",
});

const HELP = [
  "cxc (payload dispatcher) — codexclaw operator CLI",
  "",
  "Usage:",
  '  node "<payloadRoot>/bin/cxc.mjs" <command> [args]',
  "",
  "PABCD / loop:",
  "  session current|bind|source   verify native identity / bind a source worktree",
  "  orchestrate <verb>             drive IPABCD state (try: orchestrate --help)",
  "  freeze | metric | divergence   interview freeze / metrics / divergence state",
  "  loop <verb>                    manage the project-local goalplan; run loop --help for the exact flag table",
  "  loop status | loop finish      where the loop stands and what is next / is it complete",
  "  plan init <slug>               scaffold a plan unit under the resolved devlog (cxc devlog path)",
  "  state path|sync|migrate        where durable state lives; sync/migrate the external root",
  "  devlog path                    print the resolved devlog directory",
  "  scan record                    record interview questions, answers and contradiction scans",
  "  receipt test -- <cmd>          run a check and record it for the C>D gate",
  "",
  "Core:",
  "  enable | disable | status      declared Codex feature flags",
  "  config                         managed config.toml keys",
  "  doctor | reset                 plugin health / state reset",
  "  lint | correct                 zero-dep discipline lint, shrink-only ratchets & /correct fixtures",
  "",
  "Workspace intelligence:",
  "  map [dir]                      list the files of a folder with the symbols they define",
  '  chat search "q" | memory search "q"   recall over ~/.codex artifacts',
  "  skill search|show              dormant-skill discovery",
  "",
  "Operations:",
  "  subagents | provider | serve | service",
  "  pr-wait <pr>                   wait for PR checks/readiness/change via gh (head-bound)",
  "  bg run|list|get|cancel|drain   background tasks; drain collects this session's results",
  "",
  "Repo-checkout only (not in the payload dispatcher):",
  "  gui — use a git checkout of codexclaw (README: Development)",
  "",
  "Agent notes:",
  "  Every command takes --help or -h, prints its usage and changes nothing.",
  "  Inside Codex omit --session; PABCD commands verify the session and create its state.",
  "  In a plain terminal pass --session cli to a PABCD command.",
].join("\n");

function delegate(component, args) {
  const res = spawnSync(process.execPath, [componentCli(component), ...args], {
    stdio: "inherit",
  });
  return typeof res.status === "number" ? res.status : 1;
}

// Dispatch only when executed directly; COMMAND_TABLE stays importable for tests.
function real(p) {
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
}
const isMain = Boolean(
  process.argv[1] && real(fileURLToPath(import.meta.url)) === real(resolvePath(process.argv[1])),
);

if (isMain) {
  const cmd = process.argv[2] ?? "help";
  if (cmd === "help" || cmd === "--help" || cmd === "-h") {
    console.log(HELP);
    process.exit(0);
  }
  if (cmd === "version" || cmd === "--version" || cmd === "-v") {
    try {
      const manifest = JSON.parse(
        readFileSync(join(payloadRoot, ".codex-plugin", "plugin.json"), "utf8"),
      );
      console.log(manifest.version ?? "unknown");
      process.exit(0);
    } catch (err) {
      console.error(`cxc --version: could not read the plugin manifest (${err.code ?? err.message})`);
      process.exit(1);
    }
  }
  if (cmd === "map") {
    const { runRepoMap } = await import("./repo-map.mjs");
    const { commandInvocation } = await import("../components/cxc-ops/dist/win-exec.js");
    process.exit(runRepoMap(process.argv.slice(3), commandInvocation));
  }
  if (cmd === "lint") {
    const { runLintCli } = await import("../scripts/lint-discipline.mjs");
    process.exit(runLintCli(process.argv.slice(3)));
  }
  if (cmd === "correct") {
    const { runCorrectCli } = await import("../scripts/check-corrections.mjs");
    process.exit(runCorrectCli(process.argv.slice(3)));
  }
  if (cmd === "pr-wait") {
    const { runPrWaitCli } = await import("../scripts/pr-wait.mjs");
    process.exit(await runPrWaitCli(process.argv.slice(3)));
  }
  if (cmd === "gui") {
    console.log(
      `cxc gui: available from a repo checkout only (github.com/lidge-jun/codexclaw — see README Development section).`,
    );
    process.exit(process.argv.slice(3).some((a) => a === "--help" || a === "-h") ? 0 : 1);
  }
  const component = COMMAND_TABLE[cmd];
  if (!component) {
    console.error(`cxc: unknown command '${cmd}'\nRun with --help for usage.`);
    process.exit(1);
  }
  // config-guard rewrites `uninstall` -> `disable` while preserving `config` args;
  // skill-search/bg-wake drop the leading verb; provider-bridge prefixes "detect".
  if (component === "config-guard") {
    if (cmd === "config") {
      process.exit(delegate(component, process.argv.slice(2)));
    }
    process.exit(delegate(component, [
      cmd === "uninstall" ? "disable" : cmd,
      ...process.argv.slice(3),
    ]));
  } else if (cmd === "subagents" && process.argv[3] === "dispatch") {
    const entry = componentCli(component).replace(/cli\.js$/, "fallback-dispatch-cli.js");
    const result = spawnSync(process.execPath, [entry, ...process.argv.slice(4)], { stdio: "inherit" });
    process.exit(typeof result.status === "number" ? result.status : 1);
  } else if (component === "skill-search" || component === "bg-wake") {
    // These two take the verb as argv[0] of their own CLI, so the leading command word
    // is dropped here rather than re-parsed downstream. Everything else still receives
    // [cmd, ...rest] verbatim.
    process.exit(delegate(component, process.argv.slice(3)));
  } else if (component === "provider-bridge") {
    process.exit(delegate(component, ["detect", ...process.argv.slice(3)]));
  } else {
    process.exit(delegate(component, process.argv.slice(2)));
  }
}
