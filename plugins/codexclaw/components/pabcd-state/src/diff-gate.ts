import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { git } from "./source-identity.ts";
import { PLACEHOLDER_DID, type Attestation } from "./attest.ts";

type Change = { path: string; previous?: string; added: number; removed: number; deleted: boolean };

export function isTest(path: string): boolean {
  if (/\.(?:mdx?|rst|txt|adoc)$/i.test(path)) return false;
  return /(?:^|\/)(?:__tests__|tests?|specs?|androidTest)\/|(?:^|\/)test_[^/]+$|[._-](?:tests?|spec|e2e)\.[^/]+$/i.test(path)
    || /(?:Tests?|Spec)\.(?:java|kt|swift|cs)$/.test(path);
}

function authored(path: string): boolean {
  return !/(?:^|\/)(?:\.codexclaw|node_modules|dist|vendor|generated|coverage|devlog)\/|\.generated\./.test(path)
    && (isTest(path) || /\.(?:[cm]?[jt]sx?|py|go|rs|swift|kt|java|cs|[ch](?:pp)?|rb|php|sh|css|scss|html|vue|svelte|sql|dart)$/i.test(path));
}

export function changes(cwd: string, base: string, head?: string): Change[] {
  const fields = git(cwd, ["diff", "--no-ext-diff", "--no-textconv", "--no-relative", "--find-renames",
    "--raw", "--numstat", "-z", base, ...(head ? [head] : []), "--"]).toString().split("\0");
  const rows: Change[] = [];
  let i = 0;
  while (fields[i]?.startsWith(":")) {
    const status = fields[i++].split(" ").at(-1)!;
    const old = fields[i++];
    const path = status.startsWith("R") ? fields[i++] : old;
    rows.push({ path, previous: status === "A" ? undefined : old, deleted: status === "D", added: 0, removed: 0 });
  }
  for (const row of rows) {
    const stat = /^(\d+|-)\t(\d+|-)\t([\s\S]*)$/.exec(fields[i++]);
    if (!stat) throw new Error("invalid git numstat");
    if (!stat[3] && fields[i++] !== row.previous) throw new Error("inconsistent rename source");
    if ((stat[3] || fields[i++]) !== row.path) throw new Error("inconsistent git paths");
    row.added = Number(stat[1]);
    row.removed = Number(stat[2]);
  }
  if (!head) {
    const root = git(cwd, ["rev-parse", "--show-toplevel"]).toString().replace(/\r?\n$/, "");
    const untracked = git(root, ["ls-files", "--others", "--exclude-standard", "-z"]).toString();
    for (const path of untracked.split("\0")) {
      if (!path || !authored(path) || !lstatSync(join(root, path)).isFile()) continue;
      const bytes = readFileSync(join(root, path));
      if (bytes.includes(0)) continue;
      const added = bytes.toString().split("\n").length - Number(!bytes.length || bytes.at(-1) === 10);
      rows.push({ path, added, removed: 0, deleted: false });
    }
  }
  return rows.filter(row => authored(row.path) && Number.isFinite(row.added));
}

export function totals(rows: Change[]) {
  let tests = 0, production = 0, net = 0, newFiles = 0;
  for (const row of rows) {
    if (isTest(row.path)) {
      tests += row.added;
      net += row.added - row.removed;
      if (!row.previous) newFiles++;
    } else production += row.added;
  }
  return { tests, production, net, newFiles };
}

export function checkDiff(cwd: string, base: string, review: Attestation["review"]) {
  let counts;
  try {
    counts = totals(changes(cwd, base));
  } catch {
    return { error: "Cannot measure the diff. Restore the Git baseline and readable source files before closing." };
  }
  const { tests, production } = counts;
  if (!tests) return {};
  const summary = `${tests} test lines added, ${production} production lines added`;
  if (!review) return { error: `${summary}. Set review.kind to feature, fix or visual.` };
  if (review.kind === "visual") return { error: "Visual fixes require screenshots only. Remove added test lines." };
  if (review.kind === "fix" && (tests > 100 || (review.cases !== 1 && review.cases !== 2))) {
    return { error: "Keep a fix to 1–2 cases (review.cases) and at most 100 lines across tests." };
  }
  const valid = (s?: string) => s && !PLACEHOLDER_DID.test(s) && !/^(?:<.*>|name|why|reviewer|reason|self|me)$/i.test(s);
  if (tests > production && (!valid(review.reviewer) || !valid(review.reason))) {
    return { error: `${summary}. Reduce the tests or provide review.reviewer and review.reason for the excess.` };
  }
  return { evidence: `${summary} ${JSON.stringify(review)}` };
}
