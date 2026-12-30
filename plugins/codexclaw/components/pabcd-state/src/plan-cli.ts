/**
 * `cxc plan init (<slug> | --slug <slug>) [--phases N] [--research inline|separate|skip] [--cwd <path>]`.
 * Scaffolds `<devlog>/_plan/YYMMDD_slug/000_plan.md` (plus optional phase/research docs).
 */

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { DEFAULT_OWNER_ALLOWLIST, ensurePrivacyExcludes, ownerAllowed, readStateConfig, resolveStateRoot } from "./state-root.ts";

export type PlanResearchMode = "inline" | "separate" | "skip";

export interface PlanCliArgs {
  verb: "init" | "help";
  slug: string;
  phases: number;
  research: PlanResearchMode;
  cwd: string;
  /** Caller-supplied YYMMDD prefix, or null to stamp today. */
  date: string | null;
}

export interface PlanCliResult {
  output: string;
  code: number;
}

/** Local YYMMDD (no shared helper exists; recall/rollout.ts uses YYYY-MM-DD). */
export function yymmdd(d: Date = new Date()): string {
  const yy = String(d.getFullYear() % 100).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yy}${mm}${dd}`;
}

/** Split a leading YYMMDD_ or YYMMDD- prefix so pre-dated slugs are not doubled. */
export function splitDatePrefix(raw: string): { date: string | null; rest: string } {
  const m = /^(\d{6})[_-](.*)$/.exec(raw.trim());
  if (!m) return { date: null, rest: raw.trim() };
  return { date: m[1], rest: m[2] };
}

/** Normalize a plan slug while preserving underscores. */
export function derivePlanSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Structural argv parse. argv excludes the `plan` kind token. */
export function parsePlanCliArgs(argv: string[], cwd: string): PlanCliArgs | { error: string } {
  const verb = (argv[0] ?? "").toLowerCase();
  if (argv.length === 0 || verb === "help" || verb === "--help" || verb === "-h") {
    return { verb: "help", slug: "", phases: 0, research: "inline", cwd, date: null };
  }
  if (verb !== "init") {
    return { error: `unknown plan verb '${argv[0] ?? ""}' (expected init)` };
  }
  let slug = "";
  let phases = 0;
  let research: PlanResearchMode = "inline";
  let outCwd = cwd;
  let dateFlag: string | null = null;
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") {
      return { verb: "help", slug: "", phases: 0, research: "inline", cwd, date: null };
    }
    if (a === "--phases") {
      const n = Number(argv[++i]);
      if (!Number.isInteger(n) || n < 0 || n > 9) return { error: "--phases expects an integer 0-9" };
      phases = n;
    } else if (a === "--research") {
      const mode = (argv[++i] ?? "").toLowerCase();
      if (mode !== "inline" && mode !== "separate" && mode !== "skip") {
        return { error: "--research expects inline, separate, or skip" };
      }
      research = mode;
    } else if (a === "--cwd") {
      const val = argv[++i];
      if (!val) return { error: "--cwd expects a path" };
      outCwd = val;
    } else if (a === "--slug") {
      if (slug !== "") return { error: "plan init takes one slug" };
      const val = argv[++i];
      if (!val) return { error: "--slug expects a value" };
      slug = val;
    } else if (a === "--date") {
      dateFlag = argv[++i] ?? "";
      if (!/^\d{6}$/.test(dateFlag)) return { error: "--date expects YYMMDD" };
    } else if (a.startsWith("-")) {
      return { error: `unknown flag '${a}' (use 'cxc plan --help' for usage)` };
    } else if (slug === "") {
      slug = a;
    } else {
      return { error: `unexpected argument '${a}' (plan init takes one slug)` };
    }
  }
  if (slug === "") return { error: "plan init requires a <slug> argument" };
  const { date, rest } = splitDatePrefix(slug);
  const derived = derivePlanSlug(rest);
  if (derived === "") {
    return { error: `plan init: '${slug}' has no usable slug once its date prefix is removed` };
  }
  return { verb: "init", slug: derived, phases, research, cwd: outCwd, date: dateFlag ?? date };
}

const HEADER_NOTE =
  "> Compact PABCD plan: keep wiring concise (file, change, verifier command).\n" +
  "> Do not paste code diffs or binaries into devlog/. Fill before P -> A.\n";

const RESEARCH_SECTIONS = [
  "## Lanes",
  "",
  "| Lane | Handle | Answer |",
  "|---|---|---|",
  "| <best practice and alternatives> | explorer <agent handle> | <one-line answer> |",
  "| <failure reports or counter-evidence> | aside <session id> | <one-line answer> |",
  "",
  "## Sources",
  "",
  "| ID | Source | Opened | Supports |",
  "|---|---|---|---|",
  "| S1 | <full URL or path:line> | opened YYYY-MM-DD | <the claim it supports> |",
  "",
  "## Alternatives",
  "",
  "- <first option, its cost and result>",
  "- <second option, its cost and result>",
  "",
  "## Decisions changed",
  "",
  "| Decision | Before | After | Caused by |",
  "|---|---|---|---|",
  "| <decision name> | <old choice> | <new choice> | S1 |",
];

function researchLine(research: PlanResearchMode): string {
  if (research === "inline") return '- Research: inline below (attest `"record":"000_plan.md"`)';
  if (research === "separate") return '- Research: 001_research.md (attest `"record":"001_research.md"`)';
  return '- Research: skip (attest `"size":"skip","reason":"<why no outside facts apply>"`)';
}

function planDoc(slug: string, research: PlanResearchMode): string {
  return [
    `# 000 — ${slug}`,
    "",
    HEADER_NOTE,
    "- Request / Class: <C2|C3|C4> | Write scope: <paths>",
    "- Done when: <observable result>, proved by `<command>`",
    researchLine(research),
    "",
    "## Wiring",
    "",
    "| File | Action | Change | Verifier |",
    "|---|---|---|---|",
    "",
    ...(research === "inline" ? [...RESEARCH_SECTIONS, ""] : []),
    "## Done",
    "",
    "- Commits / SHAs / fresh verification results / NOT RUN:",
    "",
  ].join("\n");
}

function researchDoc(slug: string): string {
  return [
    `# 001 — Research (${slug})`,
    "",
    ...RESEARCH_SECTIONS,
    "",
  ].join("\n");
}

function phaseDoc(n: number, slug: string): string {
  return [
    `# 0${n}0 — Phase ${n} (${slug})`,
    "",
    HEADER_NOTE,
    "## File-Change Map",
    "",
    "| File | Action | Change |",
    "|---|---|---|",
    "",
    "## Verification (C)",
    "",
    "- `<command>` (expected exit 0)",
    "",
  ].join("\n");
}

export function runPlanCli(args: PlanCliArgs): PlanCliResult {
  if (args.verb === "help") {
    return {
      code: 0,
      output: [
        "cxc plan — scaffold a compact devlog plan unit",
        "",
        "Usage:",
        "  cxc plan init (<slug> | --slug <slug>) [--phases <0-9>] [--research inline|separate|skip] [--date <YYMMDD>] [--cwd <path>]",
        "  cxc plan --help",
        "",
        "Notes:",
        "  Default (--phases 0 --research inline) creates 000_plan.md with inline research headings.",
        "  Use --research separate to scaffold 001_research.md, or --research skip to omit research headings.",
        "  Pass --phases N (1-9) only for multi-phase C3/C4 roadmaps needing separate 010..0N0 docs.",
        "  <devlog> is `cxc devlog path` (external by default for non-allowlisted repos).",
        "  P>A requires a research entry: a skip reason, inline sections in 000_plan.md, or 001_research.md.",
        "  init refuses to overwrite an existing unit.",
      ].join("\n"),
    };
  }
  const unitName = `${args.date ?? yymmdd()}_${args.slug}`;
  const root = resolveStateRoot(args.cwd);
  if (!root.devlogDir || root.disabledReason) {
    return { output: `plan init: ${root.disabledReason ?? "devlog is disabled"}`, code: 1 };
  }
  const notices: string[] = root.warnings.map((w) => `warning: ${w}`);
  if (root.mode === "repo" && root.originKey && root.owner) {
    const cfg = readStateConfig(process.env, root.checkoutRoot);
    const remote = { key: root.originKey, host: root.originKey.split("/")[0], owner: root.owner };
    if (!ownerAllowed(remote, cfg.ownerAllowlist ?? DEFAULT_OWNER_ALLOWLIST)) {
      notices.push(`warning: writing devlog/ into a repository owned by ${remote.host}/${remote.owner} (state mode repo: ${root.reason}); use CODEXCLAW_STATE_MODE=external to keep plans out of it`);
    }
  }
  const unitDir = resolve(root.devlogDir, "_plan", unitName);
  if (existsSync(unitDir)) {
    return { output: `plan init: ${unitDir} already exists — refusing to overwrite. Write your docs there.`, code: 1 };
  }
  try {
    if (root.mode === "local") ensurePrivacyExcludes(args.cwd);
    mkdirSync(unitDir, { recursive: true });
    writeFileSync(join(unitDir, "000_plan.md"), planDoc(args.slug, args.research), "utf8");
    if (args.research === "separate") {
      writeFileSync(join(unitDir, "001_research.md"), researchDoc(args.slug), "utf8");
    }
    for (let n = 1; n <= args.phases; n++) {
      const decade = String(n * 10).padStart(3, "0");
      writeFileSync(join(unitDir, `${decade}_phase${n}.md`), phaseDoc(n, args.slug), "utf8");
    }
  } catch (err) {
    return { output: `plan init failed: ${err instanceof Error ? err.message : String(err)}`, code: 1 };
  }
  const rel = relative(args.cwd, unitDir);
  const shown = rel && !rel.startsWith("..") && !isAbsolute(rel) ? rel : unitDir;
  const parts = ["000_plan.md"];
  if (args.research === "separate") parts.push("001_research.md");
  if (args.phases > 0) parts.push(`${args.phases} phase doc(s)`);
  const suffix = parts.length === 1 ? "compact 000_plan.md" : parts.join(" + ");
  return {
    output:
      (notices.length > 0 ? `${notices.join("\n")}\n` : "") +
      `plan init: scaffolded ${shown} (${suffix}).\n` +
      `Fill the plan BEFORE P -> A; the P>A gate requires planUnit to carry numbered docs and a research entry.` +
      (shown === unitDir ? `\nplanUnit for P -> A: ${unitDir}` : ""),
    code: 0,
  };
}
