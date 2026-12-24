/** Which files count as evidence: real, non-empty, inside the root and not reached through a link. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { supportsSymlinks, symlinkDirSync } from "../test-support/symlink-support.ts";
import { hasValidReceipt } from "../src/evidence-path.ts";

function tmp() {
  return mkdtempSync(join(tmpdir(), "cxc-evidence-"));
}

test("receipt pointing outside the evidence root is rejected", () => {
  const cwd = tmp();
  // a real non-empty file, but OUTSIDE .codexclaw/evidence
  mkdirSync(join(cwd, "elsewhere"), { recursive: true });
  writeFileSync(join(cwd, "elsewhere", "x.md"), "data");
  assert.equal(hasValidReceipt(cwd, "elsewhere/x.md"), false);
});

test("symlinked receipt inside the root is rejected", (t) => {
  // The link target is a receipt FILE, which a directory junction cannot express.
  if (!supportsSymlinks().file) {
    t.skip("file symlinks unavailable on this host: leaf-symlink receipt refusal not exercised");
    return;
  }
  const cwd = tmp();
  const target = join(cwd, "secret.md");
  writeFileSync(target, "data");
  mkdirSync(join(cwd, ".codexclaw", "evidence"), { recursive: true });
  const link = join(cwd, ".codexclaw", "evidence", "link.md");
  symlinkSync(target, link);
  assert.equal(hasValidReceipt(cwd, ".codexclaw/evidence/link.md"), false);
});

test("receipt reached through a linked directory inside the root is rejected", (t) => {
  // The realpath half of the same guard, reachable through a directory link.
  // Junctions need no elevation, so this runs on a stock Windows checkout.
  if (!supportsSymlinks().dir) {
    t.skip("directory links unavailable on this host: linked-directory receipt escape not exercised");
    return;
  }
  const cwd = tmp();
  const outside = mkdtempSync(join(tmpdir(), "cxc-subev-outside-"));
  writeFileSync(join(outside, "secret.md"), "data");
  mkdirSync(join(cwd, ".codexclaw", "evidence"), { recursive: true });
  symlinkDirSync(outside, join(cwd, ".codexclaw", "evidence", "linked"));
  // Lexically inside the evidence root; the realpath lands outside it.
  assert.equal(hasValidReceipt(cwd, ".codexclaw/evidence/linked/secret.md"), false);
});

test("empty receipt file is not valid", () => {
  const cwd = tmp();
  mkdirSync(join(cwd, ".codexclaw", "evidence"), { recursive: true });
  writeFileSync(join(cwd, ".codexclaw", "evidence", "empty.md"), "");
  assert.equal(hasValidReceipt(cwd, ".codexclaw/evidence/empty.md"), false);
});
