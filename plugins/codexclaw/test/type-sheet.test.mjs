// type-sheet.test.mjs - the sheet of real faces: character tables, the draw, the labels. No network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { brotliCompressSync } from "node:zlib";

const script = join(dirname(fileURLToPath(import.meta.url)), "..", "skills", "dev-design", "scripts", "type-sheet.mjs");
const { draw, glyphsOf, sheet, subsetsFor } = await import(pathToFileURL(script).href);

const u16 = (...n) => Buffer.concat(n.map((x) => { const b = Buffer.alloc(2); b.writeUInt16BE(x & 0xffff); return b; }));
const u32 = (...n) => Buffer.concat(n.map((x) => { const b = Buffer.alloc(4); b.writeUInt32BE(x); return b; }));
/** Character tables for the ranges [first, last]: format 4 with deltas, or format 12. */
const cmap4 = (ranges) => {
  const all = [...ranges, [0xffff, 0xffff]], n = all.length;
  const t = Buffer.concat([u16(4, 16 + n * 8, 0, n * 2, 0, 0, 0), u16(...all.map((r) => r[1])), u16(0), u16(...all.map((r) => r[0])), u16(...all.map((r) => 1 - r[0])), u16(...all.map(() => 0))]);
  return Buffer.concat([u16(0, 1, 3, 1), u32(12), t]);
};
const cmap12 = (ranges) => Buffer.concat([u16(0, 1, 3, 10), u32(12), u16(12, 0), u32(16 + ranges.length * 12, 0, ranges.length), ...ranges.map(([a, b]) => u32(a, b, 1))]);
const sfnt = (cmap) => Buffer.concat([Buffer.from([0, 1, 0, 0]), u16(1, 0, 0, 0), Buffer.from("cmap"), u32(0, 28, cmap.length), cmap]);
const woff2 = (cmap) => {
  // head first, so that the place of the table matters; both lengths fit in one byte of the variable form
  const head = Buffer.alloc(54), body = brotliCompressSync(Buffer.concat([head, cmap])), dir = Buffer.from([1, 54, 0, cmap.length]);
  return Buffer.concat([Buffer.from("wOF2"), u32(0x10000, 48 + dir.length + body.length), u16(2, 0), u32(0, body.length), u16(1, 0), u32(0, 0, 0, 0, 0), dir, body]);
};
const has = (set, s) => [...s].filter((c) => set.has(c.codePointAt(0))).join("");

test("type-sheet: characters are read from the font file", () => {
  const latin = [[0x20, 0x7e]], hangul = [[0xac00, 0xac05]];
  assert.equal(has(glyphsOf(sfnt(cmap4(latin))), "Az9é가"), "Az9");
  assert.equal(has(glyphsOf(sfnt(cmap12([...latin, ...hangul]))), "A가힣"), "A가");
  assert.equal(has(glyphsOf(woff2(cmap4(latin))), "Az9é가"), "Az9");
  assert.equal(glyphsOf(Buffer.from("wOFF" + "\0".repeat(60))), null, "a format it does not read is unknown, never complete");
});

test("type-sheet: the writing system comes from the text", () => {
  assert.deepEqual(subsetsFor("The kettle"), ["latin"]);
  assert.deepEqual(subsetsFor("주전자 24"), ["korean", "latin"]);
  assert.deepEqual(subsetsFor("Żuk"), ["latin", "latin-ext"]);
});

test("type-sheet: one seed gives one draw, and one cut of a family", () => {
  const list = Array.from({ length: 200 }, (_, i) => ({ id: "face-" + i }));
  const ids = (seed, from = list) => draw(from, 12, seed).map((f) => f.id);
  assert.deepEqual(ids(3), ids(3, [...list].reverse()), "the order of the list does not matter");
  assert.notDeepEqual(ids(3), ids(4));
  assert.equal(new Set(ids(3)).size, 12);
  assert.equal(draw([{ id: "big-one-condensed" }, { id: "big-one-wide" }, { id: "big-one" }], 3, 1).length, 1);
});

test("type-sheet: every row says where the face came from and what it lacks, and the text is escaped", () => {
  const face = (origin, missing = []) => ({ name: "Kettle", weight: 400, license: "OFL-1.1", origin, missing, files: [{ data: Buffer.from("x"), format: "woff2" }] });
  const html = sheet([face("drawn"), face("named", ["é"]), face("local file")], { text: 'Tea <b>& "é"', seed: 9 });
  for (const s of ["OFL-1.1 &middot; drawn", "OFL-1.1 &middot; named &middot; <strong>lacks é</strong>", "&middot; local file", "1 of them drawn from all categories, seed 9", "font-synthesis: none"]) assert.ok(html.includes(s), s);
  assert.ok(html.includes("Tea &#60;b&#62;&#38; &#34;é&#34;") && !html.includes("<b>&"));
  assert.doesNotMatch(html, /best|recommend|winner/i);
});

test("type-sheet: local files work without network, and a wrong option writes nothing", () => {
  const dir = mkdtempSync(join(tmpdir(), "cxc-type-")), out = join(dir, "sheet.html"), font = join(dir, "Kettle.ttf");
  const run = (...a) => spawnSync(process.execPath, [script, ...a, "--out", out], { encoding: "utf8", timeout: 60000 });
  try {
    writeFileSync(font, sfnt(cmap4([[0x20, 0x7e]])));
    assert.equal(run("--draw", "0", font).status, 3, "no headline");
    assert.equal(run("--text", "Tea", "--draw", "0").status, 3, "no face");
    assert.equal(run("--text", "Tea", "--draw", "25").status, 3);
    assert.equal(run("--text", "Tea", "--draw", "0", "--categorie", "serif", font).status, 3);
    assert.throws(() => readFileSync(out));
    const broken = join(dir, "Broken.woff2"); writeFileSync(broken, "<html>not found</html>");
    const mixed = run("--text", "Tea", "--draw", "0", font, broken);
    assert.equal(mixed.status, 0); assert.match(mixed.stdout, /left out \| Broken\.woff2: no font file that this script can read/);
    const ok = run("--text", "Tea é", "--draw", "0", font);
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /local file \| Kettle\.ttf \| 700 \| license not known, check it \| LACKS é/);
    assert.match(readFileSync(out, "utf8"), /lacks é/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
