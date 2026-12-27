// placements.test.mjs - the column and the alike pairs, measured on 54 openings that a person had looked at. No browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url)), script = join(here, "..", "skills", "dev-design", "scripts", "placements.mjs");
const { alike, column } = await import(pathToFileURL(script).href);
// "eye" is the classification by eye of 2026-12-27, made before the script existed.
const runs = JSON.parse(readFileSync(join(here, "design-fixtures", "opening-places.json"), "utf8"));
const all = runs.flatMap((r) => r.versions.map((v, i) => ({ ...v, name: r.run + " v" + (i + 1) })));
const at = (x, y, w = 0.3, h = 0.1) => ({ x, y, r: x + w, b: y + h });
const page = (title, sentence, action) => ({ window: [1440, 900], title, sentence, action });
const stacked = page(at(0.05, 0.25, 0.35, 0.25), at(0.05, 0.53), at(0.05, 0.68, 0.12, 0.06));
const apart = page(at(0.04, 0.05, 0.9, 0.2), at(0.7, 0.7, 0.25), at(0.04, 0.88, 0.12, 0.06));

test("placements: on the recorded openings the column is named 17 times, 16 of them right, and 2 are missed", () => {
  assert.equal(all.length, 54); assert.equal(all.filter((v) => v.eye).length, 18);
  assert.equal(all.filter((v) => v.eye && column(v)).length, 16);
  assert.deepEqual(all.filter((v) => !v.eye && column(v)).map((v) => v.name), ["f4bc3a v1"], "its picture stands above the words");
  assert.deepEqual(all.filter((v) => v.eye && !column(v)).map((v) => v.name).sort(), ["584166 v2", "bfcf82 v3"]);
});

test("placements: alike pairs are named inside four runs, mirrored ones too", () => {
  const pairs = runs.flatMap((r) => [[0, 1], [0, 2], [1, 2]].map(([i, j]) => [r.run + " " + (i + 1) + "-" + (j + 1), alike(r.versions[i], r.versions[j])])).filter(([, how]) => how);
  assert.deepEqual(pairs.map(([n, how]) => n + (how === "mirrored" ? " mirrored" : "")).sort(), ["4595a6 1-2", "4595a6 1-3", "4595a6 2-3", "4960cb 1-2", "a966f9 1-2", "a966f9 1-3", "a966f9 2-3", "f5c6b0 1-2", "f5c6b0 1-3 mirrored", "f5c6b0 2-3 mirrored"]);
});

test("placements: sentence or action standing apart is no column, and a missing part is no likeness", () => {
  assert.ok(column(stacked)); assert.ok(!column(apart));
  assert.ok(!column({ ...stacked, action: at(0.8, 0.88, 0.12, 0.06) })); assert.ok(!column({ ...stacked, sentence: at(0.65, 0.53) }));
  assert.ok(!column({ ...stacked, sentence: null })); assert.equal(alike(stacked, { ...stacked, action: null }), "");
  assert.equal(alike(stacked, stacked), "as they stand"); assert.equal(alike(stacked, apart), "");
});

test("placements: the function for the page is complete in itself", () => {
  const out = spawnSync(process.execPath, [script, "--probe"], { encoding: "utf8" });
  assert.equal(out.status, 0); assert.equal(typeof new Function("return " + out.stdout)(), "function");
  assert.match(out.stdout, /^async function openingPlaces\(/);
  assert.doesNotMatch(out.stdout, /setTimeout\(\w+,/, "the host's browser refuses a timer that is given a bare name");
});

test("placements: hits, silence, a part not found and wrong input have their own exit codes", () => {
  const dir = mkdtempSync(join(tmpdir(), "cxc-places-")), file = join(dir, "places.json"), run = (...a) => spawnSync(process.execPath, [script, ...a], { encoding: "utf8", timeout: 60000 });
  const of = (list) => { writeFileSync(file, JSON.stringify(list)); return run(file); };
  try {
    const hit = of([stacked, apart, stacked]);
    assert.equal(hit.status, 1); assert.match(hit.stdout, /^COLUMN 1:/m); assert.match(hit.stdout, /^COLUMN 3:/m); assert.match(hit.stdout, /^ALIKE 1 and 3, as they stand$/m); assert.doesNotMatch(hit.stdout, /COLUMN 2/);
    const none = of([apart, page(at(0.3, 0.4, 0.4), at(0.3, 0.05, 0.4), at(0.44, 0.9, 0.12, 0.06))]);
    assert.equal(none.status, 0); assert.match(none.stdout, /No hit\. That proves nothing/);
    const open = of([stacked, page(null, null, null)]);
    assert.equal(open.status, 3, "not measured never reads as clean"); assert.match(open.stdout, /^NOT MEASURED 2:/m); assert.match(open.stdout, /^COLUMN 1:/m);
    for (const wrong of [[], {}, [stacked], [stacked, { title: null }], [stacked, page({ x: "left" }, null, null)]]) assert.equal(of(wrong).status, 3, JSON.stringify(wrong));
    for (const args of [[], ["--what"], [file, file], [join(dir, "none.json")]]) assert.equal(run(...args).status, 3, args.join(" "));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
