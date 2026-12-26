/**
 * repo-map.mjs - runs `cxc map` for both dispatchers: bin/cxc.mjs in the plugin payload and
 * bin/codexclaw.mjs in a repository checkout.
 */
import { spawnSync } from "node:child_process";
import { existsSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

/**
 * Pick the interpreter command for the vendored repo-map script (bootstrap ladder).
 *
 * Rungs, highest priority first (SOT: pabcd repo-map-capability.md packaging note):
 *   0. `--help`/`-h` anywhere in args -> bare python3 (dep-free help contract).
 *   1. CODEXCLAW_PYTHON env override -> that interpreter, verbatim.
 *   2. `uv` on PATH -> `uv run --with-requirements <reqs> python -B script ...`
 *      (deps resolve into uv's own rebuildable cache; no venv to manage).
 *   3. existing venv at $CODEXCLAW_HOME|~/.codexclaw/venvs/repomap -> its python.
 *      The venv is only auto-created when CODEXCLAW_MAP_BOOTSTRAP=1 (opt-in network).
 *   4. bare python3 -> repomap.py itself degrades to an exit-3 install hint.
 *
 * Pure helper (no spawning) so packaging tests can assert the ladder offline.
 */
export function selectRepoMapCommand(args, env, deps, platform = process.platform) {
  const { scriptPath, reqsPath, venvPython, hasUv, hasVenv } = deps;
  const wantsHelp = args.some((a) => a === "--help" || a === "-h");
  if (!wantsHelp && env.CODEXCLAW_PYTHON && env.CODEXCLAW_PYTHON.trim()) {
    return { cmd: env.CODEXCLAW_PYTHON, args: ["-B", scriptPath, ...args] };
  }
  if (!wantsHelp && hasUv) {
    return {
      cmd: "uv",
      args: ["run", "--quiet", "--with-requirements", reqsPath, "python", "-B", scriptPath, ...args],
    };
  }
  if (!wantsHelp && hasVenv) {
    return { cmd: venvPython, args: ["-B", scriptPath, ...args] };
  }
  // On Windows, bare "python3" resolves to the Microsoft Store stub at
  // %LOCALAPPDATA%\Microsoft\WindowsApps\python3.exe - a real executable that
  // exits 9009 without running Python, so it is not even an ENOENT. The py
  // launcher ships with every python.org install at C:\Windows\py.exe.
  if (platform === "win32" && !(env.CODEXCLAW_PYTHON && env.CODEXCLAW_PYTHON.trim())) {
    return { cmd: "py", args: ["-3", "-B", scriptPath, ...args] };
  }
  return { cmd: env.CODEXCLAW_PYTHON || "python3", args: ["-B", scriptPath, ...args] };
}

/**
 * Locate the user-level rebuildable repomap venv (philosophy derived-cache rule).
 *
 * Windows venvs put the interpreter at Scripts\python.exe, never bin/python3. With
 * the POSIX-only path, hasVenv was always false on Windows, so every
 * CODEXCLAW_MAP_BOOTSTRAP=1 run created a venv, failed to find its pip, and
 * rmSync'd the venv it had just built.
 *
 * platform is a parameter so the packaging test can assert both shapes from one OS.
 */
export function repoMapVenvPython(env, home, platform = process.platform) {
  const base = env.CODEXCLAW_HOME && env.CODEXCLAW_HOME.trim() !== "" ? env.CODEXCLAW_HOME : join(home, ".codexclaw");
  return platform === "win32"
    ? join(base, "venvs", "repomap", "Scripts", "python.exe")
    : join(base, "venvs", "repomap", "bin", "python3");
}

/**
 * Run the vendored repo-map Python script (skill-owned, no dist build). argv: [...rest].
 * commandInvocation comes from the caller: the checkout bin works without a build and has its own copy.
 */
export function runRepoMap(args, commandInvocation) {
  const scriptsDir = join(here, "..", "skills", "repo-map", "scripts");
  const scriptPath = join(scriptsDir, "repomap.py");
  const reqsPath = join(scriptsDir, "requirements.txt");
  const venvPython = repoMapVenvPython(process.env, homedir());
  let hasVenv = existsSync(venvPython);

  // Opt-in one-time venv bootstrap (network): CODEXCLAW_MAP_BOOTSTRAP=1.
  const help = args.some((a) => a === "--help" || a === "-h");
  if (!help && !hasVenv && process.env.CODEXCLAW_MAP_BOOTSTRAP === "1" && !process.env.CODEXCLAW_PYTHON) {
    const venvDir = dirname(dirname(venvPython));
    console.error(`codexclaw map: bootstrapping venv at ${venvDir} (one-time)...`);
    // Same Store-stub reason as the ladder below: bare python3 exits 9009 here.
    const bootstrapBin = process.platform === "win32" ? "py" : "python3";
    const bootstrapArgs =
      process.platform === "win32" ? ["-3", "-m", "venv", venvDir] : ["-m", "venv", venvDir];
    const mk = spawnSync(bootstrapBin, bootstrapArgs, { stdio: "inherit" });
    if (mk.status === 0) {
      const pip = spawnSync(venvPython, ["-m", "pip", "install", "-q", "-r", reqsPath], { stdio: "inherit" });
      hasVenv = pip.status === 0;
      if (!hasVenv) {
        console.error("codexclaw map: venv bootstrap failed; falling back.");
        rmSync(venvDir, { recursive: true, force: true });
      }
    }
  }

  const uvRes = help ? null : spawnSync("uv", ["--version"], { stdio: "ignore" });
  const hasUv = uvRes !== null && !uvRes.error && uvRes.status === 0;
  const sel = selectRepoMapCommand(args, process.env, { scriptPath, reqsPath, venvPython, hasUv, hasVenv });
  const inv = commandInvocation(sel.cmd, sel.args);
  const res = spawnSync(inv.file, inv.args, { stdio: "inherit", ...inv.options });
  // 9009 is cmd.exe's "command not recognized" and the Store stub's exit code;
  // 127 is the POSIX equivalent. Neither sets res.error, so the ENOENT-only guard
  // let "cxc map" exit silently with no diagnostic at all.
  const notFound =
    (res.error && res.error.code === "ENOENT") || res.status === 9009 || res.status === 127;
  if (notFound) {
    console.error(
      `codexclaw map: ${sel.cmd} could not be run (exit ${res.status ?? "spawn error"}).` +
        (process.platform === "win32"
          ? " Install Python 3.9+ from python.org (the Microsoft Store alias exits 9009 without running), or set CODEXCLAW_PYTHON."
          : " Install Python 3.9+ or set CODEXCLAW_PYTHON."),
    );
    return 1;
  }
  return typeof res.status === "number" ? res.status : 1;
}
