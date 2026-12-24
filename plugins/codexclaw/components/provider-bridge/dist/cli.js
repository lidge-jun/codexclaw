#!/usr/bin/env node
/**
 * provider-bridge — detect-only status of opencodex (`ocx`) (L23).
 *
 * `detect` prints one status line for `cxc provider`, the catalog (L25) and the GUI (L27).
 * DETECT-ONLY (Q-P2-2): never runs `ocx ensure`, never mutates codex config, never vendors
 * opencodex. A missing or broken ocx is reported in the line, not in the exit code.
 */
import { spawnSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { detectOcx, renderStatusLine,                 } from "./detect.js";
import { commandInvocation, resolveWindowsCommand } from "./win-exec.js";

/**
 * Resolve `ocx` to a spawnable path.
 *
 * #131: on win32 an npm global install lays down BOTH an extensionless sh shim and
 * a `.cmd` launcher, and `where ocx` lists the extensionless one FIRST. That file is
 * not an executable image, so spawning it fails with ENOENT and detect reports
 * `ocx status exited null`. Resolve PATH+PATHEXT directly instead of picking a line
 * out of `where` stdout: resolveWindowsCommand reads PATH/PATHEXT case-insensitively
 * (a child can arrive with `Path`, `PATH`, or both), splits PATH on a literal `;`
 * rather than node:path's host-dependent delimiter, and retries the lowercased
 * extension for case-sensitive filesystems. POSIX keeps `command -v`.
 */
function whichOcx(cmd        )                {
  if (process.platform === "win32") {
    const resolved = resolveWindowsCommand(cmd, process.env);
    // resolveWindowsCommand returns its input unchanged when nothing matched.
    return resolved === cmd ? null : resolved;
  }
  try {
    const res = spawnSync("command", ["-v", cmd], { encoding: "utf8", shell: true });
    if (res.status === 0 && typeof res.stdout === "string") {
      const path = res.stdout.split(/\r?\n/)[0]?.trim();
      return path && path.length > 0 ? path : null;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Real ocx status reader (detect-only — `status --json` is read-only; never
 * `ensure`/`sync`, which would mutate codex config).
 *
 * #131 second half: after the CVE-2024-27980 hardening (Node 18.20.2 / 20.12.2)
 * a shell-less `.cmd` spawn fails with EINVAL. commandInvocation routes only
 * `.cmd`/`.bat` through ComSpec and escapes cmd metacharacters; `shell: true` would
 * not escape them, so a launcher path containing `&` or `^` would be an injection.
 */
function runOcxStatus(ocxPath        )                                            {
  const inv = commandInvocation(ocxPath, ["status", "--json"]);
  const res = spawnSync(inv.file, inv.args, { encoding: "utf8", timeout: 8000, ...inv.options });
  return { status: res.status, stdout: typeof res.stdout === "string" ? res.stdout : "" };
}

export function runBridge(deps             = { which: whichOcx, runStatus: runOcxStatus })         {
  const status = detectOcx(deps);
  process.stdout.write(`${renderStatusLine(status)}\n`);
  return 0; // always 0: the line carries the status.
}

function realOrSelf(p        )         {
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
}

function main()         {
  const args = process.argv.slice(3);
  if (args.some((a) => a === "--help" || a === "-h")) {
    process.stdout.write("Usage: cxc provider\n  Prints the opencodex (ocx) provider status and changes nothing.\n");
    return 0;
  }
  if (args.length > 0) {
    process.stderr.write("cxc provider: unexpected argument '" + args[0] + "'\n");
    return 1;
  }
  if (process.argv[2] === "detect") return runBridge();
  return 0;
}

// Direct-exec guard: importing this module from a test must not exit.
const invokedPath = process.argv[1] ? realOrSelf(resolve(process.argv[1])) : "";
if (invokedPath === realOrSelf(fileURLToPath(import.meta.url))) {
  // Remove in the release after the one that drops lifecycle hooks.
  if (process.argv[2] === "hook") process.exit(0);
  process.exit(main());
}
