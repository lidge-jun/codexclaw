#!/usr/bin/env node
/**
 * cli.ts — `cxc subagents` operator surface (L9.3 / 093).
 *
 * Read/write the SAME `.codexclaw/subagents.json` store the MCP server and GUI use,
 * so the terminal, the dashboard, and MCP all roundtrip one source of truth. Pure
 * arg parsing + a thin runner; the store owns validation (validateRolePatch) and the
 * atomic write. Zero third-party deps (node:* only) per the build constraint.
 *
 * Usage:
 *   subagents               list all role configs (JSON)
 *   subagents get <role>    show one role config (JSON)
 *   subagents set <role> --mode default|model [--model <id>] [--effort <level>|--clear-effort]
 *                        [--prompt <text>|--clear-prompt]
 */
import { readConfig, setRole, resetRole, type ConfigScope, projectConfigTrustToken, ROLES, EFFORTS, type RoleName, type RolePatch, type EffortName } from "./store.ts";
import { registerRole, resolveNativeRoleHome } from "./role-registration.ts";
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

export interface ParsedSubagentsArgs {
  action: "list" | "get" | "set" | "reset" | "register" | "trust-token" | "help";
  role?: RoleName;
  scope?: ConfigScope;
  patch?: RolePatch;
  error?: string;
}

function isRole(v: string | undefined): v is RoleName {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}

/** Pure structural parse of the `subagents` argv (excluding the leading verb). */
export function parseSubagentsArgs(argv: string[]): ParsedSubagentsArgs {
  // Register rejects extra flags, including trailing --global, before scope stripping.
  if (argv[0] === "register") {
    return argv.length === 2 && (argv[1] === "executor" || argv[1] === "architect")
      ? { action: "register", role: argv[1] }
      : { action: "register", error: "usage: subagents register executor|architect" };
  }
  // Scope is an explicit trailing selector, so prompt/model values stay literal.
  if (argv.at(-1) === "--global" && !["--prompt", "--model", "--fallback-model"].includes(argv.at(-2) ?? "")) {
    return { ...parseProjectArgs(argv.slice(0, -1)), scope: "global" };
  }
  return parseProjectArgs(argv);
}

function parseProjectArgs(argv: string[]): ParsedSubagentsArgs {
  const sub = argv[0];
  const flag = sub === "get" || sub === "reset" ? argv.find((a) => a.startsWith("--")) : undefined;
  if (flag !== undefined) return { action: "help", error: `${sub}: unknown flag '${flag}'` };
  const extra = sub === undefined || sub === "list" || sub === "trust-token" ? argv[1] : sub === "get" ? argv[2] : undefined;
  if (extra !== undefined) return { action: "help", error: `${sub}: unexpected argument '${extra}'` };
  if (sub === undefined || sub === "list") return { action: "list" };
  if (sub === "help" || sub === "--help" || sub === "-h") return { action: "help" };
  if (sub === "trust-token") return { action: "trust-token" };

  if (sub === "reset") {
    if (!isRole(argv[1]) || argv.length !== 2) return { action: "reset", error: "reset requires exactly one valid role" };
    return { action: "reset", role: argv[1] };
  }
  if (sub === "get") {
    if (!isRole(argv[1])) return { action: "get", error: `unknown role '${argv[1] ?? ""}' (expected ${ROLES.join("|")})` };
    return { action: "get", role: argv[1] };
  }

  if (sub === "set") {
    if (!isRole(argv[1])) return { action: "set", error: `unknown role '${argv[1] ?? ""}' (expected ${ROLES.join("|")})` };
    const role = argv[1];
    const patch: RolePatch = {};
    let clearFallback = false;
    let setFallback = false;
    for (let i = 2; i < argv.length; i++) {
      const a = argv[i];
      if (a === "--mode") {
        const v = argv[++i];
        if (v !== "default" && v !== "model") return { action: "set", role, error: `--mode must be default|model (got '${v ?? ""}')` };
        patch.mode = v;
      } else if (a === "--model") {
        patch.model = argv[++i] ?? "";
      } else if (a === "--fallback-model") {
        const model = argv[++i];
        if (!model?.trim()) return { action: "set", role, error: "--fallback-model requires a model id" };
        patch.fallback = { ...patch.fallback, model }; setFallback = true;
      } else if (a === "--fallback-effort") {
        const value = argv[++i];
        if (value !== "inherit" && !(EFFORTS as readonly string[]).includes(value ?? "")) return { action: "set", role, error: "invalid --fallback-effort" };
        patch.fallback = { ...patch.fallback, effort: value === "inherit" ? null : value as EffortName }; setFallback = true;
      } else if (a === "--clear-fallback") {
        clearFallback = true; patch.fallback = null;
      } else if (a === "--effort") {
        const v = argv[++i];
        if (!(EFFORTS as readonly string[]).includes(v ?? "")) {
          return { action: "set", role, error: `--effort must be ${EFFORTS.join("|")} (got '${v ?? ""}')` };
        }
        patch.effort = v as EffortName;
      } else if (a === "--clear-effort") {
        patch.effort = null;
      } else if (a === "--prompt") {
        patch.promptOverride = argv[++i] ?? "";
      } else if (a === "--clear-prompt") {
        patch.promptOverride = null;
      } else {
        return { action: "set", role, error: `unknown flag '${a}'` };
      }
    }
    if (clearFallback && setFallback) return { action: "set", role, error: "--clear-fallback cannot be combined with fallback settings" };
    if (Object.keys(patch).length === 0) {
      return { action: "set", role, error: "set requires at least one of --mode/--model/--effort/--clear-effort/--prompt/--clear-prompt/--fallback-model/--fallback-effort/--clear-fallback" };
    }
    return { action: "set", role, patch };
  }

  return { action: "help", error: `unknown subcommand '${sub}'` };
}

const HELP = [
  "cxc subagents — per-role subagent model/prompt config (.codexclaw/subagents.json)",
  "",
  "  subagents               list all role configs",
  "  subagents get <role>    show one role config",
  "  subagents set <role> --mode default|model [--model <id>] [--effort <level>|--clear-effort] [--prompt <text>|--clear-prompt]",
  "  --fallback-model <id> [--fallback-effort low|medium|high|xhigh|inherit] | --clear-fallback",
  "  subagents dispatch      main-owned fallback protocol; JSON stdin (start/claim/report/status)",
  "  subagents register executor|architect   register or update managed role; restart Codex afterward",
  "  subagents reset <role>  remove the role override and inherit the next scope",
  "  Append --global to list/get/set/reset to manage user defaults",
  "  subagents trust-token   print an export bound to this repo and exact config",
  "",
  `  roles: ${ROLES.join(", ")}`,
  `  efforts: ${EFFORTS.join(", ")} (unset = inherit the parent session's effort)`,
].join("\n");

export interface SubagentsResult {
  code: number;
  output: string;
}

/** Execute a parsed `subagents` command against the store at `cwd`. Never throws. */
export function runSubagents(parsed: ParsedSubagentsArgs, cwd: string, nativeHome?: string): SubagentsResult {
  if (parsed.error) return { code: 1, output: `subagents: ${parsed.error}` };
  switch (parsed.action) {
    case "help":
      return { code: 0, output: HELP };
    case "list":
      return { code: 0, output: JSON.stringify(readConfig(cwd, parsed.scope), null, 2) };
    case "get": {
      const cfg = readConfig(cwd, parsed.scope);
      return { code: 0, output: JSON.stringify(cfg.roles[parsed.role as RoleName], null, 2) };
    }
    case "trust-token": {
      const token = projectConfigTrustToken(cwd);
      if (!token) return { code: 1, output: "subagents: cannot hash .codexclaw/subagents.json" };
      return { code: 0, output: `export CODEXCLAW_TRUST_PROJECT_SUBAGENTS='${token}'` };
    }
    case "register": {
      try {
        const result = registerRole(parsed.role as "architect" | "executor", nativeHome ?? resolveNativeRoleHome());
        return { code: 0, output: `${result.created ? "Registered" : result.updated ? "Updated" : "Already registered"}: ${result.path}\nStart a new Codex session and verify ${parsed.role} appears in the live spawn schema.` };
      } catch (err) {
        return { code: 1, output: `subagents: ${err instanceof Error ? err.message : String(err)}` };
      }
    }
    case "reset": {
      try {
        const cfg = resetRole(cwd, parsed.role as RoleName, parsed.scope);
        return { code: 0, output: JSON.stringify(cfg.roles[parsed.role as RoleName], null, 2) };
      } catch (err) {
        return { code: 1, output: `subagents: ${err instanceof Error ? err.message : String(err)}` };
      }
    }
    case "set": {
      try {
        const cfg = setRole(cwd, parsed.role as RoleName, parsed.patch ?? {}, parsed.scope);
        return { code: 0, output: JSON.stringify(cfg.roles[parsed.role as RoleName], null, 2) };
      } catch (err) {
        return { code: 1, output: `subagents: ${err instanceof Error ? err.message : String(err)}` };
      }
    }
  }
}

// CLI entry: argv = [node, cli.js, "subagents", ...rest].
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
  const [, , verb, ...rest] = process.argv;
  if (verb !== "subagents") {
    process.stdout.write(`${HELP}\n`);
    process.exit(0);
  }
  if (rest.some((a) => a === "--help" || a === "-h")) {
    process.stdout.write(`${HELP}\n`);
    process.exit(0);
  }
  const result = runSubagents(parseSubagentsArgs(rest), process.cwd());
  process.stdout.write(`${result.output}\n`);
  process.exit(result.code);
}
