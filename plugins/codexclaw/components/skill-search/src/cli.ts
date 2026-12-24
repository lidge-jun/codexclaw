/**
 * cli.ts — `cxc skill <search|show>` entry (WP3 / 040).
 *
 * Remote-first: no local vendoring. Sources: jaw (default; cli-jaw-skills
 * registry raw), hermes (bundled-skills catalog raw), clawhub (single tree API
 * call), gh (explicit only; shells out to the gh CLI). Catalogs are cached
 * 1h under $CODEXCLAW_HOME ?? ~/.codexclaw/skill-cache with stale fallback.
 *
 * argv (after the bin dispatcher strips "skill"):
 *   search <query...> [--source jaw|hermes|clawhub|gh|all] [--limit N] [--json] [--refresh]
 *   show <id> [--source jaw|hermes|clawhub] [--json] [--refresh]
 */
import { spawnSync } from "node:child_process";
import { cachedFetchText } from "./cache.ts";
import { ADAPTER_PREAMBLE, searchFooter } from "./preamble.ts";
import { rank } from "./scoring.ts";
import { fetchHermesRows, fetchJawRows, searchClawhubRows } from "./sources.ts";
import type { FetchText, ScoredRow, SkillRow } from "./types.ts";
import { commandInvocation } from "./win-exec.ts";

const USAGE =
  "cxc skill <search <query...> [--source jaw|hermes|clawhub|gh|all] [--limit N] [--json] [--refresh] | show <id> [--source ...]>";

interface Flags {
  source: string;
  limit: number;
  json: boolean;
  refresh: boolean;
  rest: string[];
}

export function parseFlags(argv: string[]): Flags {
  const flags: Flags = { source: "jaw", limit: 10, json: false, refresh: false, rest: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--source" && argv[i + 1]) flags.source = argv[++i];
    else if (a === "--limit" && argv[i + 1]) flags.limit = Math.max(1, Number(argv[++i]) || 10);
    else if (a === "--json") flags.json = true;
    else if (a === "--refresh") flags.refresh = true;
    else flags.rest.push(a);
  }
  return flags;
}

const realFetch: FetchText = async (url) => {
  const res = await fetch(url, { headers: { "user-agent": "codexclaw-skill-search" } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.text();
};

async function loadSource(
  source: "jaw" | "hermes",
  refresh: boolean,
  fetchText: FetchText,
): Promise<SkillRow[]> {
  // Cache the raw catalog text (not the parsed rows) so parser fixes apply to
  // cached content without a refetch.
  const loaders: Record<string, (f: FetchText) => Promise<SkillRow[]>> = {
    jaw: fetchJawRows,
    hermes: fetchHermesRows,
  };
  const loader = loaders[source];
  const cachingFetch: FetchText = async (url) => {
    const key = `${source}-${Buffer.from(url).toString("base64url").slice(0, 24)}`;
    const { text } = await cachedFetchText(key, () => fetchText(url), { refresh });
    return text;
  };
  return loader(cachingFetch);
}

/** ClawHub is query-time marketplace search: no catalog cache, server ranks. */
async function searchClawhub(query: string, limit: number, fetchText: FetchText): Promise<ScoredRow[]> {
  const rows = await searchClawhubRows(fetchText, query);
  return rows.slice(0, limit).map((row, i) => ({ ...row, score: rows.length - i }));
}

/**
 * `runner` is injectable on the doctor.ts pattern so the launch-failure and
 * auth-failure branches are testable without a real gh on PATH.
 */
export function ghSearch(
  query: string,
  limit: number,
  runner: typeof spawnSync = spawnSync,
): ScoredRow[] {
  // The official gh install ships gh.exe, which PATHEXT resolves; scoop and
  // npm-wrapped distributions ship a .cmd shim, which needs cmd.exe (002 B5).
  const inv = commandInvocation("gh", [
    "search",
    "code",
    `filename:SKILL.md ${query}`,
    "--limit",
    String(limit),
    "--json",
    "repository,path",
  ]);
  const res = runner(inv.file, inv.args, { encoding: "utf8", ...inv.options });
  // A failed LAUNCH sets res.error and leaves status null; a failed AUTH exits
  // non-zero with a message. Collapsing both into one string made a missing gh
  // and an expired token indistinguishable.
  if (res.error) {
    const hint =
      (res.error as NodeJS.ErrnoException).code === "ENOENT"
        ? "gh is not on PATH - install the GitHub CLI from cli.github.com"
        : `gh could not be launched: ${res.error.message}`;
    process.stderr.write(`skill-search: ${hint}\n`);
    return [];
  }
  if (res.status !== 0 || !res.stdout) {
    process.stderr.write(
      `skill-search: gh code search failed (${res.stderr?.trim() || "gh exited " + String(res.status) + " - try \`gh auth status\`"})\n`,
    );
    return [];
  }
  try {
    const items = JSON.parse(res.stdout) as Array<{
      repository?: { nameWithOwner?: string };
      path?: string;
    }>;
    return items.map((it, i) => {
      const repo = it.repository?.nameWithOwner ?? "unknown";
      const path = it.path ?? "SKILL.md";
      const dir = path.replace(/\/?SKILL\.md$/, "");
      return {
        id: dir.split("/").pop() || repo,
        source: "gh" as const,
        name: `${repo}:${dir}`,
        description: `GitHub code search hit in ${repo}`,
        rawUrl: `https://raw.githubusercontent.com/${repo}/HEAD/${path}`,
        score: items.length - i,
      };
    });
  } catch {
    return [];
  }
}

function renderRows(rows: ScoredRow[], json: boolean): string {
  if (json) return JSON.stringify(rows, null, 2);
  if (rows.length === 0) return "no matching skills";
  const lines = rows.map((r) => {
    const marks: string[] = [];
    if (r.supersededBy) marks.push(`-> use ${r.supersededBy} (active)`);
    if (r.status) marks.push(`[${r.status}]`);
    if (r.requires?.bins?.length) marks.push(`bins: ${r.requires.bins.join(",")}`);
    const suffix = marks.length ? `  ${marks.join(" ")}` : "";
    const desc = r.description.length > 120 ? `${r.description.slice(0, 117)}...` : r.description;
    return `${r.id} (${r.source}, ${r.score})${suffix}\n  ${desc}\n  ${r.rawUrl}`;
  });
  return `${lines.join("\n")}\n${searchFooter()}`;
}

export async function main(argv: string[], fetchText: FetchText = realFetch): Promise<number> {
  const cmd = argv[0];
  if (argv.some((a) => a === "--help" || a === "-h")) {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }
  const flags = parseFlags(argv.slice(1));
  const unknown = flags.rest.find((a) => a.startsWith("--"));
  if (unknown !== undefined) {
    process.stderr.write(`skill-search: unknown flag or missing value: ${unknown}\n${USAGE}\n`);
    return 1;
  }

  if (cmd === "search") {
    const query = flags.rest.join(" ").trim();
    if (!query) {
      process.stdout.write(`${USAGE}\n`);
      return 1;
    }
    const wanted =
      flags.source === "all" ? (["jaw", "hermes", "clawhub"] as const) : ([flags.source] as const);
    let rows: ScoredRow[] = [];
    for (const s of wanted) {
      if (s === "gh") {
        rows = rows.concat(ghSearch(query, flags.limit));
      } else if (s === "clawhub") {
        try {
          rows = rows.concat(await searchClawhub(query, flags.limit, fetchText));
        } catch (err) {
          process.stderr.write(
            `skill-search: source clawhub failed (${err instanceof Error ? err.message : String(err)})\n`,
          );
        }
      } else if (s === "jaw" || s === "hermes") {
        try {
          const sourceRows = await loadSource(s, flags.refresh, fetchText);
          rows = rows.concat(rank(sourceRows, query, flags.limit));
        } catch (err) {
          process.stderr.write(
            `skill-search: source ${s} failed (${err instanceof Error ? err.message : String(err)})\n`,
          );
        }
      } else {
        process.stderr.write(`skill-search: unknown source "${s}"\n`);
        return 1;
      }
    }
    rows.sort((a, b) => b.score - a.score);
    process.stdout.write(`${renderRows(rows.slice(0, flags.limit), flags.json)}\n`);
    return 0;
  }

  if (cmd === "show") {
    const id = flags.rest[0];
    if (!id) {
      process.stdout.write(`${USAGE}\n`);
      return 1;
    }
    const wanted =
      flags.source === "all" || flags.source === "gh"
        ? (["jaw", "hermes", "clawhub"] as const)
        : ([flags.source] as const);
    for (const s of wanted) {
      if (s !== "jaw" && s !== "hermes" && s !== "clawhub") continue;
      let row: SkillRow | undefined;
      try {
        row =
          s === "clawhub"
            ? (await searchClawhubRows(fetchText, id)).find((r) => r.id === id)
            : (await loadSource(s, flags.refresh, fetchText)).find((r) => r.id === id);
      } catch {
        continue;
      }
      if (!row) continue;
      // Skill BODIES are fetched fresh (not cached): they change more often
      // than catalogs and a stale body is worse than a second fetch.
      const body = await fetchText(row.rawUrl);
      if (flags.json) {
        process.stdout.write(`${JSON.stringify({ ...row, body, preamble: ADAPTER_PREAMBLE })}\n`);
      } else {
        process.stdout.write(`${ADAPTER_PREAMBLE}\n--- ${row.id} (${row.source}) ${row.rawUrl}\n\n${body}\n`);
      }
      return 0;
    }
    process.stderr.write(`skill-search: no skill "${id}" in source(s) ${wanted.join(",")}\n`);
    return 1;
  }

  process.stdout.write(`${USAGE}\n`);
  return cmd ? 1 : 0;
}

// Direct-exec guard (cxc-ops pattern): run only as a script, not on import.
// Realpath both sides so symlinked installs (plugin cache, npm global) still match.
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { realpathSync } from "node:fs";
function realOrSelf(p: string): string {
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
}
const invokedPath = process.argv[1] ? realOrSelf(resolve(process.argv[1])) : "";
if (invokedPath === realOrSelf(fileURLToPath(import.meta.url))) {
  main(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (err) => {
      process.stderr.write(`skill-search error: ${err instanceof Error ? err.message : String(err)}\n`);
      process.exit(1);
    },
  );
}
