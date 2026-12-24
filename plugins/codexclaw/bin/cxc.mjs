#!/usr/bin/env node
/**
 * Payload-resident `cxc` dispatcher (260724 fresh-install stabilization, WP1).
 *
 * WHY: the marketplace payload is only `plugins/codexclaw/` — the repo-root
 * `bin/codexclaw.mjs` (the PATH-level `cxc` for repo checkouts) never ships.
 * This file gives every install a runnable command surface:
 *
 *   node "<payloadRoot>/bin/cxc.mjs" orchestrate status --session <id>
 *
 * Injected directives resolve to exactly that invocation when `cxc` is not on
 * PATH (components/cxc-ops/src/cxc-resolve.ts). Command set mirrors the root
 * dispatcher's payload-servable subset; a parity test pins the two tables
 * against each other (plugins/codexclaw/test/payload-bin.test.mjs).
 *
 * Not here (repo-checkout-only, by design): `gui` (needs node_modules) and
 * `map` (root bin owns the python bootstrap ladder; the repo-map skill docs
 * the payload path). Both print a pointer instead of failing cryptically.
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
  // `config` splits by subcommand: `interview` belongs to pabcd-state (which owns
  // codexclaw.json), everything else to config-guard (which owns ~/.codex/config.toml).
  config: "config-guard",
  doctor: "cxc-ops",
  reset: "cxc-ops",
  hooks: "cxc-ops",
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
  evidence: "pabcd-state",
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
  "  config                         managed config.toml keys + interview policy",
  "  doctor | reset | hooks         plugin health / state reset / hook re-trust",
  "",
  "Workspace intelligence:",
  '  chat search "q" | memory search "q"   recall over ~/.codex artifacts',
  "  memory allow-write --session <id>     grant one cwd-scoped memory write",
  "  skill search|show              dormant-skill discovery",
  "",
  "Operations:",
  "  subagents | provider | serve | service",
  "  bg run|list|get|off            background tasks + completion wake (cxc bg removal to uninstall)",
  "",
  "Repo-checkout only (not in the payload dispatcher):",
  "  gui, map — use a git checkout of codexclaw (README: Development)",
  "",
  "Agent notes:",
  "  Inside Codex omit --session; PABCD commands verify the session and create its state.",
  "  In a plain terminal pass --session <id>.",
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
  // #47: `cxc --version` was reported as an unknown command, so the only way to
  // learn which payload was installed was to read the cache path.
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
  if (cmd === "gui" || cmd === "map") {
    console.log(
      `cxc ${cmd}: available from a repo checkout only (github.com/lidge-jun/codexclaw — see README Development section).`,
    );
    process.exit(1);
  }
  const component = COMMAND_TABLE[cmd];
  if (!component) {
    console.error(`cxc: unknown command '${cmd}'\nRun with --help for usage.`);
    process.exit(1);
  }
  // Component CLI argv contracts (mirror root bin):
  //   config-guard feature verbs: [disable-rewritten-verb, ...rest]. `uninstall` is
  //     rewritten to `disable` because config-guard main() has no uninstall case: a raw
  //     token hits the switch default and does not disable. `config` still forwards its
  //     full argv so `config set <key> <value>` keeps its arguments;
  //     skill-search: [search|show, ...] (drop the "skill" verb);
  //   provider-bridge: ["detect"]; everything else: [cmd, ...rest] verbatim.
  if (component === "config-guard") {
    if (cmd === "config") {
      // `config interview` is owned by pabcd-state; the rest by config-guard.
      const target = process.argv[3] === "interview" ? "pabcd-state" : "config-guard";
      process.exit(delegate(target, process.argv.slice(2)));
    }
    process.exit(delegate(component, [
      cmd === "uninstall" ? "disable" : cmd,
      ...process.argv.slice(3),
    ]));
  } else if (cmd === "memory" && process.argv[3] === "allow-write") {
    // `memory search` is recall's; `memory allow-write` records the
    // MEMORY-WRITE-GATE-01 grant in the pabcd-state session file that owns it.
    process.exit(delegate("pabcd-state", process.argv.slice(2)));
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
    process.exit(delegate(component, ["detect"]));
  } else {
    process.exit(delegate(component, process.argv.slice(2)));
  }
}
