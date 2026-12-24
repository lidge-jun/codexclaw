// Thin CLI wrapper. This is the ONLY layer that resolves the real `codex` binary and the real
// codexHome — the lib layers (features/activate/deactivate) take everything injected so tests
// can never reach ~/.codex.

import { spawnSync } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { readDeclaredState, SOFT_FEATURE_IMPACT,                  } from "./features.js";
import { activate,                 } from "./activate.js";
import { deactivate } from "./deactivate.js";
import { applyManagedKey, readManagedState, resolveManagedKey } from "./config-set.js";
import { CONFIG_MANAGED_KEYS, findManagedKey, managedKeyId } from "./managed-keys.js";

const CONFIG_USAGE = [
  "Usage:",
  "  cxc config list                          managed keys, their live values and side effects",
  "  cxc config get <table.key>",
  "  cxc config set <table.key> <true|false>",
  "  cxc config unset <table.key>             restore the value from before codexclaw set it",
  "",
  "Only whitelisted keys can be set; 'config list' shows them. Installation writes just the",
  "ones marked auto-enable in managed-keys.ts, records the pre-install value, and 'cxc",
  "disable' restores it; the rest stay an explicit choice. (Separate vocabulary: the",
  "[features] flags codexclaw needs to run are turned on by 'cxc enable'; see cxc",
  "doctor's `features` check.)",
].join("\n");

const FEATURE_USAGE = [
  "Usage:",
  "  cxc enable                         activate declared Codex feature flags",
  "  cxc disable | uninstall            revert flags codexclaw enabled when safe",
  "  cxc status                         show declared feature-flag state",
  "",
  "  --help / -h / help in any argument position prints this text and writes nothing.",
  "  enable writes $CODEX_HOME/config.toml and a timestamped .bak; disable/uninstall revert.",
].join("\n");

function runConfig(argv                   , codexHome        )         {
  const configPath = join(codexHome, "config.toml");
  const action = argv[0];

  if (action === undefined || action === "help" || argv.some((a) => a === "--help" || a === "-h")) {
    process.stdout.write(`${CONFIG_USAGE}\n`);
    return action === undefined ? 2 : 0;
  }

  const allowed                         = { list: 1, get: 2, set: 3, unset: 2 };
  if (Object.hasOwn(allowed, action) && argv.length > allowed[action]) {
    process.stderr.write(`config ${action}: unexpected argument '${argv[allowed[action]]}'. Nothing was written.\n${CONFIG_USAGE}\n`);
    return 2;
  }

  if (action === "list") {
    for (const { entry, value } of readManagedState(configPath)) {
      process.stdout.write(`${managedKeyId(entry)} = ${value ?? "(unset)"}\n  ${entry.caution}\n`);
    }
    if (CONFIG_MANAGED_KEYS.length === 0) process.stdout.write("(no managed keys)\n");
    return 0;
  }

  const id = argv[1];
  if (!id) {
    process.stderr.write(`config ${action}: a <table.key> argument is required\n${CONFIG_USAGE}\n`);
    return 2;
  }

  if (action === "get") {
    const resolved = resolveManagedKey(id);
    if ("error" in resolved) {
      process.stderr.write(`${resolved.error}\n`);
      return 2;
    }
    const found = readManagedState(configPath).find((s) => managedKeyId(s.entry) === id);
    process.stdout.write(`${id} = ${found?.value ?? "(unset)"}\n`);
    return 0;
  }

  if (action === "set" || action === "unset") {
    let value                 = null;
    if (action === "set") {
      const raw = argv[2];
      if (raw !== "true" && raw !== "false") {
        process.stderr.write(`config set: the value must be true or false, got '${raw ?? ""}'\n`);
        return 2;
      }
      value = raw === "true";
      const resolved = resolveManagedKey(id);
      if ("error" in resolved) {
        process.stderr.write(`${resolved.error}\n`);
        return 2;
      }
      // The side effect is shown BEFORE the write, so the decision is made with it in view.
      process.stdout.write(`Note: ${resolved.caution}\n`);
    }
    const res = applyManagedKey({ codexHome }, id, value);
    if (!res.ok) {
      process.stderr.write(`config ${action}: ${res.reason}\n`);
      return 1;
    }
    const from = res.priorValue ?? "(unset)";
    process.stdout.write(
      `${id}: ${from} -> ${res.appliedValue}${res.changed ? "" : " (already set; recorded)"}\n` +
        (res.backupPath ? `backup: ${res.backupPath}\n` : ""),
    );
    return 0;
  }

  process.stderr.write(`config: unknown action '${action}'\n${CONFIG_USAGE}\n`);
  return 2;
}

export function resolveCodexHome(env                    = process.env)         {
  const fromEnv = env.CODEX_HOME?.trim();
  return fromEnv && fromEnv.length > 0 ? fromEnv : join(homedir(), ".codex");
}

/**
 * The warning text for a soft flag that could not be enabled. PURE so the wording is
 * testable: main() only writes what this returns.
 *
 * The old surface was a parenthetical on the success line -- (soft-failed: x) -- which
 * read as a footnote to a success rather than as a feature the user just lost.
 */
export function renderSoftFailureWarning(key        , rec                        )         {
  const impact = SOFT_FEATURE_IMPACT[key] ?? "Features that depend on this flag stay off.";
  const lines = [
    `codexclaw: warning: could not enable '${key}'${rec?.failure ? ` (exit ${rec.failure.exitCode})` : ""}`,
    `  effect: ${impact}`,
  ];
  if (rec?.failure?.message) lines.push(`  codex: ${rec.failure.message}`);
  lines.push(`  check: codex features list | grep ${key}`);
  lines.push(`  by hand: codex features enable ${key}`);
  return `${lines.join("\n")}\n`;
}

export function makeRealRunner()              {
  return (args) => {
    const res = spawnSync("codex", [...args], { encoding: "utf8" });
    return {
      stdout: res.stdout ?? "",
      stderr: res.stderr ?? (res.error ? String(res.error.message) : ""),
      exitCode: typeof res.status === "number" ? res.status : 1,
    };
  };
}

function main(argv                   )         {
  const cmd = argv[0];
  // Same class of bug as freeze-cli.ts:61-65, where `cxc freeze --help` used to WRITE
  // freeze.json. Help is position-independent and runs BEFORE the action: once the
  // dispatcher forwards ["enable", "--help"], argv[0] is "enable" and runConfig's
  // first-argument help check at :41 never sees the flag.
  // Do not steal `config --help` (that is CONFIG_USAGE via runConfig). Empty argv still
  // falls to the switch default and exits 2 — unlike freeze, a bare invocation here is not mutating.
  if (
    cmd !== "config" &&
    argv.some((a) => a === "help" || a === "--help" || a === "-h")
  ) {
    process.stdout.write(`${FEATURE_USAGE}\n`);
    return 0;
  }
  if ((cmd === "enable" || cmd === "disable" || cmd === "status") && argv.length > 1) {
    process.stderr.write(`${cmd}: unexpected argument '${argv[1]}'. Nothing was written.\n${FEATURE_USAGE}\n`);
    return 2;
  }
  const run = makeRealRunner();
  const codexHome = resolveCodexHome();

  switch (cmd) {
    case "enable": {
      const m = activate({ run, codexHome });
      const turnedOn = Object.entries(m.flags)
        .filter(([, r]) => r.enabledByCodexclaw)
        .map(([k]) => k);
      const failed = Object.entries(m.flags)
        .filter(([, r]) => r.enableFailed)
        .map(([k]) => k);
      // Keys installation wrote itself. Printed with their caution because the user did
      // not type this write: `cxc config set` shows the side effect before asking, and an
      // auto-enabled key owes the same disclosure after the fact.
      const keysSet = Object.entries(m.tableKeys ?? {})
        .filter(([, r]) => r.setByCodexclaw)
        .map(([id]) => id);
      process.stdout.write(
        `codexclaw: enabled [${turnedOn.join(", ") || "none"}]` +
          (keysSet.length > 0 ? `\nconfig keys: ${keysSet.join(", ")}` : "") +
          keysSet
            .map((id) => {
              const caution = findManagedKey(id)?.caution;
              return caution ? `\n  ${caution}` : "";
            })
            .join("") +
          (m.backupPath ? `\nbackup: ${m.backupPath}` : "") +
          "\n",
      );
      // stderr, not stdout: this is a warning about a capability the user asked for,
      // and it must not read as part of the success line. Exit stays 0 — activation
      // itself succeeded.
      for (const key of failed) process.stderr.write(renderSoftFailureWarning(key, m.flags[key]));
      return 0;
    }
    case "disable": {
      const r = deactivate({ run, codexHome });
      if (r.noManifest) {
        process.stdout.write("codexclaw: no install manifest; nothing to revert\n");
      } else {
        const lines = [
          `codexclaw: disabled [${r.disabled.join(", ") || "none"}]; kept pre-existing [${r.skippedPreExisting.join(", ") || "none"}]`,
        ];
        if (r.restoredKeys.length > 0) lines.push(`restored keys: ${r.restoredKeys.join(", ")}`);
        if (r.skippedExternal.length > 0) {
          const detail = r.skippedExternal.map((s) => `${s.target} (${s.reason})`).join(", ");
          lines.push(`left to their current owner: ${detail}`);
        }
        // Reported, never a gate: the file changing since install is normal, because
        // codexclaw is not its only writer.
        if (r.fileDrifted) lines.push("note: config.toml changed since activation; reverted per key");
        if (r.featuresStateUnavailable) {
          lines.push("note: could not read 'codex features list'; reverted flags from the manifest alone");
        }
        process.stdout.write(`${lines.join("\n")}\n`);
      }
      return 0;
    }
    case "status": {
      const state = readDeclaredState(run);
      for (const [k, v] of state) process.stdout.write(`${k}: ${v ? "enabled" : "disabled"}\n`);
      return 0;
    }
    case "config":
      return runConfig(argv.slice(1), codexHome);
    default:
      process.stderr.write("usage: config-guard <enable|disable|status|config>\n");
      return 2;
  }
}

// Realpath both sides: symlinked installs (plugin cache, npm global) otherwise miss.
const isDirect = (() => {
  try {
    if (process.argv[1] === undefined) return false;
    const self = realpathSync(fileURLToPath(import.meta.url));
    let invoked = process.argv[1];
    try {
      invoked = realpathSync(invoked);
    } catch {
      /* keep unresolved */
    }
    return self === invoked;
  } catch {
    return false;
  }
})();
if (isDirect) {
  // Remove in the release after the one that drops lifecycle hooks.
  if (process.argv[2] === "hook") process.exit(0);
  process.exit(main(process.argv.slice(2)));
}
