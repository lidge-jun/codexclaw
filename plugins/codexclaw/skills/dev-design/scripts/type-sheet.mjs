#!/usr/bin/env node
// type-sheet.mjs - one page that sets the real headline in several real faces, to choose from by eye.
//
//   node type-sheet.mjs --text "<headline>" [--draw 12] [--category serif] [--weight 700] [--size 120]
//     [--ground "#fff"] [--ink "#111"] [--seed 7] [--out type-sheet.html] [id | file.woff2 | file.ttf]...
//
// Draws families at random from the public Fontsource catalogue, so that memory does not choose, and adds the ones you name.
// Every row says name, weight, license and whether the face was drawn, named or taken from a local file. Missing characters are read
// from the file itself. It ranks nothing and starts no browser. Exit: 0 sheet written, 3 nothing to show or wrong options.

import { readFileSync, writeFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { brotliDecompressSync } from "node:zlib";

const LIST = "https://api.fontsource.org/v1/fonts", FILES = "https://cdn.jsdelivr.net/fontsource/fonts/", MAX = 24;
const NO_LETTERS = /barcode|emoji|icon|symbols|redacted|^flow-|blank|playwrite-.*-guides/;
const CATEGORIES = ["display", "handwriting", "monospace", "sans-serif", "serif"];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");

/** Code points a font file can set. Reads sfnt (ttf, otf) and woff2. null: a format this script does not read. */
export function glyphsOf(buf) {
  const sig = buf.toString("latin1", 0, 4);
  let cmap;
  if (sig === "wOF2") {
    let p = 48, at = 0;
    const base128 = () => { let v = 0; for (let i = 0; i < 5; i++) { const b = buf[p++]; v = v * 128 + (b & 127); if (!(b & 128)) break; } return v; };
    for (let i = 0; i < buf.readUInt16BE(12); i++) {
      const flags = buf[p++], known = flags & 63, version = flags >> 6;
      const tag = known === 63 ? buf.toString("latin1", p, (p += 4)) : known === 0 ? "cmap" : "#" + known;
      let size = base128();
      if (known === 10 || known === 11 ? version !== 3 : version) size = base128(); // stored in a changed form with its own length
      if (tag === "cmap") cmap = [at, size];
      at += size;
    }
    if (!cmap) return null;
    const data = brotliDecompressSync(buf.subarray(p, p + buf.readUInt32BE(20)));
    cmap = data.subarray(cmap[0], cmap[0] + cmap[1]);
  } else if (sig === "\0\x01\0\0" || sig === "OTTO" || sig === "true") {
    for (let i = 0, p = 12; i < buf.readUInt16BE(4); i++, p += 16)
      if (buf.toString("latin1", p, p + 4) === "cmap") cmap = buf.subarray(buf.readUInt32BE(p + 8), buf.readUInt32BE(p + 8) + buf.readUInt32BE(p + 12));
    if (!cmap) return null;
  } else return null;
  const has = new Set();
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const t = cmap.subarray(cmap.readUInt32BE(4 + i * 8 + 4)), platform = cmap.readUInt16BE(4 + i * 8), format = t.readUInt16BE(0);
    if (platform === 1) continue; // old Mac codes, not Unicode
    if (format === 12) for (let g = 0; g < t.readUInt32BE(12); g++) for (let c = t.readUInt32BE(16 + g * 12), end = t.readUInt32BE(20 + g * 12); c <= end && c < 0x110000; c++) has.add(c);
    if (format === 4) {
      const n = t.readUInt16BE(6) / 2, end = 14, start = 16 + n * 2, delta = start + n * 2, range = delta + n * 2;
      for (let s = 0; s < n; s++) for (let c = t.readUInt16BE(start + s * 2); c <= t.readUInt16BE(end + s * 2) && c < 0xffff; c++) {
        const off = t.readUInt16BE(range + s * 2);
        const raw = off ? t.readUInt16BE(range + s * 2 + off + (c - t.readUInt16BE(start + s * 2)) * 2) : c;
        if (raw && (raw + t.readUInt16BE(delta + s * 2)) & 0xffff) has.add(c);
      }
    }
  }
  return has;
}

/** Subsets of the catalogue that the text needs, the main one first. */
export function subsetsFor(text) {
  const out = [];
  for (const [re, name] of [[/\p{Script=Hangul}/u, "korean"], [/[\p{Script=Hiragana}\p{Script=Katakana}]/u, "japanese"], [/\p{Script=Cyrillic}/u, "cyrillic"], [/\p{Script=Greek}/u, "greek"], [/\p{Script=Arabic}/u, "arabic"], [/\p{Script=Hebrew}/u, "hebrew"], [/\p{Script=Thai}/u, "thai"], [/\p{Script=Devanagari}/u, "devanagari"]]) if (re.test(text)) out.push(name);
  if (/\p{Script=Han}/u.test(text) && !out.length) out.push("chinese-simplified");
  out.push("latin");
  if (/[\u0100-\u024f\u1e00-\u1eff]/.test(text)) out.push("latin-ext");
  return out;
}

/** n families in an order set by the seed. Same list and seed, same draw. */
export function draw(list, n, seed) {
  let s = seed >>> 0;
  const next = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pool = [...list].sort((a, b) => (a.id < b.id ? -1 : 1)), out = [];
  const stems = new Set(), stem = (f) => f.id.split("-").slice(0, 2).join("-"); // one cut of a large family is enough
  while (pool.length && out.length < n) { const [f] = pool.splice(Math.floor(next() * pool.length), 1); if (!stems.has(stem(f))) { stems.add(stem(f)); out.push(f); } }
  return out;
}

/** The page. faces: {name, weight, license, origin, missing, files: [{data, format}]} */
export function sheet(faces, { text, size = 120, ground = "#fff", ink = "#111", seed, category }) {
  const css = faces.flatMap((f, i) => f.files.map((x) => '@font-face { font-family: "f' + i + '"; font-weight: ' + f.weight + "; src: url(data:font/" + x.format + ";base64," + x.data.toString("base64") + "); " + (x.range ? "unicode-range: " + x.range + "; " : "") + "}")).join("\n");
  const rows = faces.map((f, i) => '<section><p class="about"><b>' + esc(f.name) + "</b> " + f.weight + " &middot; " + esc(f.license) + " &middot; " + f.origin + (f.missing.length ? ' &middot; <strong>lacks ' + esc(f.missing.join(" ")) + "</strong>" : "") + '</p><p class="line" style="font: ' + f.weight + " " + size + "px/1.1 f" + i + '">' + esc(text).replace(/\n|\\n/g, "<br>") + "</p></section>").join("\n");
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Type sheet</title><style>\n' + css +
    "\nbody { margin: 0; padding: 24px; background: " + ground.replace(/[<>;{}]/g, "") + "; color: " + ink.replace(/[<>;{}]/g, "") + "; } section { border-top: 1px solid; padding: 8px 0 32px; } .about { font: 14px/1.4 monospace; } .line { margin: 0; word-break: keep-all; font-synthesis: none; }\n</style></head><body>\n" +
    "<p class=\"about\">" + faces.length + " faces, " + faces.filter((f) => f.origin === "drawn").length + " of them drawn from " + (category || "all categories") + ", seed " + seed + ". Missing characters appear in a fallback face.</p>\n" + rows + "\n</body></html>\n";
}

async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(url + " answered " + r.status);
  return r;
}

async function main(argv) {
  const opt = { draw: 12, weight: 700, size: 120, ground: "#fff", ink: "#111", out: "type-sheet.html", seed: Math.floor(Math.random() * 1e6) }, named = [];
  const stop = (why) => { process.stderr.write(why + "\n"); process.exitCode = 3; };
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) { named.push(argv[i]); continue; }
    const k = argv[i].slice(2);
    if (!["text", "category", ...Object.keys(opt)].includes(k) || argv[i + 1] === undefined) return stop("unknown option or missing value: " + argv[i]);
    opt[k] = typeof opt[k] === "number" ? Number(argv[++i]) : argv[++i];
    if (Number.isNaN(opt[k])) return stop("--" + k + " needs a number");
  }
  if (!opt.text?.trim()) return stop('usage: type-sheet.mjs --text "<headline>" [--draw 12] [--category ' + CATEGORIES.join("|") + '] [--weight 700] [--size 120] [--ground "#fff"] [--ink "#111"] [--seed 7] [--out type-sheet.html] [id | file]...');
  if (opt.category && !CATEGORIES.includes(opt.category)) return stop("--category is one of " + CATEGORIES.join(", "));
  if (opt.draw + named.length > MAX) return stop("at most " + MAX + " faces on one sheet");
  const need = [...new Set(opt.text.replace(/\\n|\s/g, ""))], subsets = subsetsFor(opt.text), local = named.filter((n) => /\.(woff2|ttf|otf)$/i.test(n)), ids = named.filter((n) => !local.includes(n));
  const faces = [], failed = [];
  const add = (face) => {
    const sets = face.files.map((f) => { try { return glyphsOf(f.data); } catch { return null; } });
    if (sets.includes(null)) return void failed.push(face.name + ": no font file that this script can read (woff2, ttf, otf)");
    face.missing = need.filter((c) => !sets.some((s) => s.has(c.codePointAt(0)))); faces.push(face); return face;
  };
  for (const file of local) {
    try { const data = readFileSync(file); add({ name: basename(file), weight: opt.weight, license: "license not known, check it", origin: "local file", files: [{ data, format: file.split(".").pop().toLowerCase() }] }); } catch (e) { failed.push(file + ": " + e.message); }
  }
  if (ids.length || opt.draw > 0) {
    let list;
    try { list = await (await get(LIST)).json(); } catch (e) { return stop("the catalogue cannot be read (" + e.message + "). Use --draw 0 with local font files."); }
    const known = new Map(list.map((f) => [f.id, f])), fits = (f) => f.subsets.includes(subsets[0]) && (subsets[0] !== "latin" || /^latin/.test(f.defSubset)) && f.styles.includes("normal") && !NO_LETTERS.test(f.id);
    const chosen = ids.flatMap((id) => { const f = known.get(id.toLowerCase().replace(/\s+/g, "-")); if (!f) failed.push(id + ": not in the catalogue"); return f ? [[f, "named"]] : []; });
    // A drawn face that lacks a character of this text is passed over for the next one
    const pool = draw(list.filter((f) => fits(f) && (!opt.category || f.category === opt.category) && !chosen.some(([c]) => c.id === f.id)), Math.min(opt.draw * 4, 96), opt.seed).map((f) => [f, "drawn"]);
    const load = async ([f, origin]) => {
      const weight = f.weights.reduce((a, b) => (Math.abs(b - opt.weight) < Math.abs(a - opt.weight) ? b : a));
      const files = (await Promise.all(subsets.filter((s) => f.subsets.includes(s)).map(async (s) => ({ data: Buffer.from(await (await get(FILES + f.id + "@latest/" + s + "-" + weight + "-normal.woff2")).arrayBuffer()), format: "woff2" }))));
      // Two files of one family share the text by the characters they hold
      if (files.length > 1) { const seen = new Set(); for (const x of files) { const s = glyphsOf(x.data) || new Set(), mine = need.map((c) => c.codePointAt(0)).filter((c) => s.has(c) && !seen.has(c)); mine.forEach((c) => seen.add(c)); x.range = (mine.length ? mine : [0]).map((c) => "U+" + c.toString(16)).join(", "); } }
      return { name: f.family + " (" + f.id + ")", weight, license: f.license, origin, files };
    };
    const tryAll = async (some) => { const r = await Promise.allSettled(some.map(load)); return r.map((x, i) => { if (x.status === "rejected") failed.push(some[i][0].id + ": " + x.reason.message); return x.value; }).filter(Boolean); };
    for (const face of await tryAll(chosen)) add(face);
    let drawn = 0;
    while (pool.length && drawn < opt.draw) for (const face of await tryAll(pool.splice(0, opt.draw - drawn))) { if (!add(face)) continue; if (face.missing.length) { faces.pop(); failed.push(face.name + ": lacks " + face.missing.join(" ")); } else drawn++; }
  }
  if (!faces.length) return stop("no face to show" + (failed.length ? ":\n" + failed.join("\n") : ""));
  writeFileSync(opt.out, sheet(faces, opt));
  for (const f of faces) console.log([f.origin, f.name, f.weight, f.license, f.missing.length ? "LACKS " + f.missing.join(" ") : ""].filter(Boolean).join(" | "));
  for (const f of failed) console.log("left out | " + f);
  console.log("wrote " + resolve(opt.out) + " | seed " + opt.seed + " | open it in the host's browser and look at all of them");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main(process.argv.slice(2));
