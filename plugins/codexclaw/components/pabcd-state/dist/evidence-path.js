/**
 * evidence-path.ts: may this path count as an evidence file?
 */
import { existsSync, lstatSync, realpathSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { evidenceDir, resolveStateRoot } from "./state-root.js";

function evidenceRoot(cwd        )         {
  // 261020: the resolved DURABLE evidence root (state-root.ts); <cwd>/.codexclaw/evidence
  // in repo/local mode. A receipt anywhere else — including the legacy in-checkout
  // evidence dir while the mode is external — does not count.
  return resolve(evidenceDir(cwd));
}

function isPathInsideDirectory(filePath        , directoryPath        )          {
  const rel = relative(directoryPath, filePath);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}

function realPathSafe(p        )         {
  try {
    return realpathSync(p);
  } catch {
    return p;
  }
}

/**
 * 261020: no symlink anywhere from the evidence root down to the receipt — the root itself,
 * every intermediate directory, and the leaf. The realpath containment check below already
 * stops escapes; this also refuses links that stay inside the root, so the durable evidence
 * tree is made of real files only.
 */
export function hasSymlinkComponent(root        , file        )          {
  if (lstatSync(root).isSymbolicLink()) return true;
  const rel = relative(root, file);
  let cur = root;
  for (const part of rel.split(/[\\/]+/)) {
    if (part === "") continue;
    cur = join(cur, part);
    if (lstatSync(cur).isSymbolicLink()) return true;
  }
  return false;
}

/**
 * The receipt must resolve INSIDE the resolved durable evidence root (`.codexclaw/evidence/`
 * in repo/local mode), contain no symlink component below that root, and be a non-empty
 * regular file. Resolves both the lexical path and the realpath to defeat symlink escape.
 * Any failure returns false (treated as "no valid receipt").
 */
export function hasValidReceipt(cwd        , receiptPath        )          {
  try {
    // 261020: a disabled durable root (mode none, symlinked or in-checkout external root)
    // has no trustworthy evidence directory at all.
    if (resolveStateRoot(cwd).disabledReason !== null) return false;
    const root = evidenceRoot(cwd);
    const resolved = isAbsolute(receiptPath) ? resolve(receiptPath) : resolve(cwd, receiptPath);
    if (!isPathInsideDirectory(resolved, root)) return false;
    if (!existsSync(resolved)) return false;
    // symlink rejection: root, intermediate dirs and leaf (lstat before following).
    if (hasSymlinkComponent(root, resolved)) return false;
    // realpath guard: the real file must still sit inside the real evidence root.
    const realRoot = realPathSafe(root);
    const realFile = realPathSafe(resolved);
    if (!isPathInsideDirectory(realFile, realRoot)) return false;
    const st = statSync(resolved);
    return st.isFile() && st.size > 0;
  } catch {
    return false;
  }
}
