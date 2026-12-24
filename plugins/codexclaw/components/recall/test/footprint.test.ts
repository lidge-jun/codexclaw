/**
 * footprint.test.ts — store size metric and capture window (261022 follow-up).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, truncateSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { capTextWindow, CAP_ELISION } from "../src/ingest.ts";
import { measureFootprint, formatFootprint } from "../src/footprint.ts";
import { checkMemoryFootprint } from "../../cxc-ops/src/doctor.ts";

const MB = 1024 * 1024;

test("capture keeps a head+tail window within the cap", () => {
  assert.equal(capTextWindow("short", 10), "short");
  const text = "H".repeat(3000) + "MIDDLE" + "T".repeat(3000);
  const out = capTextWindow(text, 1024);
  assert.ok(out.length <= 1024);
  assert.ok(out.startsWith("HHH") && out.endsWith("TTT"));
  assert.ok(out.includes(CAP_ELISION) && !out.includes("MIDDLE"));
});

test("footprint reports every area of the codexclaw store and honours its entry cap", () => {
  const root = mkdtempSync(join(tmpdir(), "cxc-footprint-"));
  try {
    for (const [rel, size] of [["recall/index.sqlite", 3000], ["backups/0.2.36/x", 500], ["projects/p/state/ledger.jsonl", 200], ["loose.json", 10]] as const) {
      mkdirSync(join(root, rel, ".."), { recursive: true });
      writeFileSync(join(root, rel), "x".repeat(size));
    }
    const fp = measureFootprint(root);
    assert.equal(fp.totalBytes, 3710);
    assert.deepEqual([fp.areas.recall, fp.areas.backups, fp.areas.projects, fp.areas.other], [3000, 500, 200, 10]);
    assert.equal(fp.truncated, false);
    assert.match(formatFootprint(fp), /^3\.6 KiB \(recall 2\.9 KiB, backups 500 B, projects 200 B, other 10 B\)$/);
    assert.equal(measureFootprint(root, { maxEntries: 2 }).truncated, true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("doctor memory-footprint follows the configured budget, names the area's repair, and distrusts a truncated walk", () => {
  const mod = (total: number, recall: number, extra: Record<string, number> = {}, truncated = false) => ({
    measureFootprint: () => ({ totalBytes: total, areas: { recall, ...extra }, truncated }),
    formatFootprint: () => "fp",
    FOOTPRINT_WARN_BYTES: 100 * MB,
  });
  const limit48 = 56 * MB;
  assert.equal(checkMemoryFootprint("/r", mod(40 * MB, 30 * MB), limit48).severity, "PASS");
  const big = checkMemoryFootprint("/r", mod(410 * MB, 400 * MB), limit48);
  assert.equal(big.severity, "WARN");
  assert.equal(big.repair, "cxc chat index --compact");
  assert.equal(checkMemoryFootprint("/r", mod(60 * MB, 58 * MB), limit48).severity, "WARN", "recall past its budget");
  // A 96 MiB override makes an 80 MiB recall area healthy; a 4 MiB one makes 20 MiB too big.
  assert.equal(checkMemoryFootprint("/r", mod(80 * MB, 80 * MB), 104 * MB).severity, "PASS");
  assert.equal(checkMemoryFootprint("/r", mod(20 * MB, 20 * MB), 12 * MB).severity, "WARN");
  // Overflow caused by another area points at that area, not at recall compaction.
  const backups = checkMemoryFootprint("/r", mod(130 * MB, 20 * MB, { backups: 110 * MB }), limit48);
  assert.equal(backups.severity, "WARN");
  assert.match(String(backups.repair), /backups/);
  assert.doesNotMatch(String(backups.repair), /chat index/);
  // Lower-bound totals never certify a healthy store.
  const partial = checkMemoryFootprint("/r", mod(10 * MB, 5 * MB, {}, true), limit48);
  assert.equal(partial.severity, "WARN");
  assert.match(partial.evidence, /incomplete/);
  assert.equal(checkMemoryFootprint("/r", null, limit48).severity, "PASS");
});

test("doctor memory-footprint keeps the old shared index in the total but out of the recall budget", () => {
  const fp = (total: number, recall: number) => ({
    measureFootprint: () => ({ totalBytes: total, areas: { recall }, truncated: false }),
    formatFootprint: () => "fp",
    FOOTPRINT_WARN_BYTES: 100 * MB,
  });
  const limit = 56 * MB;
  assert.equal(checkMemoryFootprint("/r", fp(88 * MB, 88 * MB), limit, 48 * MB).severity, "PASS");
  assert.equal(checkMemoryFootprint("/r", fp(88 * MB, 88 * MB), limit, 0).severity, "WARN", "without the old file the same area is over budget");
  // The current index alone is still held to its budget.
  assert.equal(checkMemoryFootprint("/r", fp(90 * MB, 90 * MB), limit, 20 * MB).repair, "cxc chat index --compact");
  // Over the total: compaction cannot help when the old file is the larger part.
  const total = checkMemoryFootprint("/r", fp(110 * MB, 110 * MB), limit, 70 * MB);
  assert.equal(total.severity, "WARN");
  assert.equal(total.repair, "remove " + join("/r", "recall", "index.sqlite") + " once no older codexclaw build or sibling plugin uses it");

  // Real files: the default argument finds the old file by itself.
  const root = mkdtempSync(join(tmpdir(), "recall-footprint-old-"));
  try {
    mkdirSync(join(root, "recall"));
    for (const [name, size] of [["index.sqlite", 48 * MB], ["index-v3.sqlite", 40 * MB]] as const) {
      writeFileSync(join(root, "recall", name), "");
      truncateSync(join(root, "recall", name), size); // sparse
    }
    const real = checkMemoryFootprint(root, undefined, limit);
    assert.equal(real.severity, "PASS", real.evidence);
    assert.match(real.evidence, /^88\.0 MiB/, "the total includes both files");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
