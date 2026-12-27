#!/usr/bin/env node
// scroll-sheet.mjs - the whole scroll of a page on one sheet, with the place of its subject at every position.
//
//   node scroll-sheet.mjs --stop                                    prints a function to run in the page
//   node scroll-sheet.mjs sheet.html <capture>... [--notes notes.json] [--columns 4]
//
// 1. Open the page in the host's browser at 1440 x 900 and define the printed function there.
//    After a reload, define it again.
// 2. For i from 0 to 11: run await scrollStop(i, 12, ".subject"), keep what it returns, and save a capture of the window.
// 3. Write the returned objects as a JSON list to notes.json, and call the second form with the captures in the same order.
// 4. Open sheet.html and look at it. Then do the same at 390 x 844.
//
// scrollStop() scrolls there in steps, as a visitor comes, waits, and measures the subject: the selector given, or [data-subject]. A canvas may
// write what it draws to data-box="x y w h" in shares of itself. Under each capture stand place and size in the window, angle, and held,
// travels, scrolls with the page or out of sight. Something covered by another element still counts as in view: compare with the capture.
// The sheet informs and judges nothing. Exit: 0 written, 3 wrong options or files.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, extname, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

/** Runs in the page. */
export async function scrollStop(i, at = 12, subject = "[data-subject]") {
  const wait = (ms) => new Promise((r) => setTimeout(() => r(), ms)), root = document.scrollingElement;
  await Promise.race([document.fonts.ready, wait(5000)]);
  const from = root.scrollTop, goal = () => (at > 1 ? (Math.max(0, root.scrollHeight - root.clientHeight) * i) / (at - 1) : 0);
  for (let s = 1; s <= 8; s++) { scrollTo({ top: from + ((goal() - from) * s) / 8, behavior: "instant" }); await wait(60); }
  await wait(800); scrollTo({ top: goal(), behavior: "instant" }); await wait(100);
  const W = innerWidth, H = innerHeight;
  const seen = [...document.querySelectorAll(subject)].map((el, n) => {
    const r = el.getBoundingClientRect(), own = (el.dataset.box || "").trim().split(/\s+/).map(Number), boxed = own.length === 4 && own.every(Number.isFinite);
    const b = boxed ? { left: r.left + own[0] * r.width, top: r.top + own[1] * r.height, width: own[2] * r.width, height: own[3] * r.height } : r;
    const style = getComputedStyle(el), m = style.transform === "none" ? null : new DOMMatrix(style.transform);
    const inView = Math.max(0, Math.min(W, b.left + b.width) - Math.max(0, b.left)) * Math.max(0, Math.min(H, b.top + b.height) - Math.max(0, b.top));
    return { element: n + 1, shown: el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? inView : 0, angle: Math.round((parseFloat(style.rotate) || 0) + (m ? (Math.atan2(m.b, m.a) * 180) / Math.PI : 0)), canvas: el.tagName === "CANVAS" && !boxed,
      box: { x: (b.left + b.width / 2) / W, y: (b.top + b.height / 2) / H, w: b.width / W, h: b.height / H } };
  }).filter((s) => s.shown > 0).sort((a, b) => b.shown - a.shown);
  return { scroll: Math.round(root.scrollTop), window: [W, H], inView: seen.length, ...(seen[0] || { box: null }) };
}

/** What the subject did on the way from sample a to b. hold: the sample at which it came to rest, for slow turns. */
export function motion(a, b, hold = a) {
  if (!b.box) return "out of sight";
  if (!a || !a.box) return "comes in";
  if (a.element !== b.element) return "another element";
  const near = (v) => Math.abs(v) < 0.012, dx = b.box.x - a.box.x, dy = b.box.y - a.box.y, page = -(b.scroll - a.scroll) / b.window[1];
  const turned = b.angle !== a.angle && Math.abs(b.angle - (hold.box ? hold : a).angle) > 2, size = turned || near(b.box.w - a.box.w); // the box of a turned thing is wider
  if (near(dx) && near(dy) && size) return turned ? "held, turns" : "held";
  if (near(dx) && size && near(dy - page)) return "scrolls with the page";
  if (near(dx) && size && dy * page > 0 && Math.abs(dy) < Math.abs(page)) return "partly held, partly scrolls";
  return "travels";
}

/** One line per sample. */
export function lines(notes) {
  let hold = notes[0];
  return notes.map((n, i) => {
    const state = i ? motion(notes[i - 1], n, hold) : "start", pct = (v) => Math.round(v * 100) + "%";
    if (!state.startsWith("held")) hold = n;
    if (!n.box) return n.scroll + " px | " + (i ? state : "subject out of sight");
    return n.scroll + " px | middle " + pct(n.box.x) + " " + pct(n.box.y) + ", size " + pct(n.box.w) + " x " + pct(n.box.h) + ", " + n.angle + "\u00b0 | " + state + " | element " + n.element + (n.inView > 1 ? ", " + n.inView + " in view" : "") + (n.canvas ? ", whole canvas" : "");
  });
}

export function sheet(pictures, texts, columns) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Scroll sheet</title><style>\nbody { margin: 0; padding: 12px; background: #000; color: #fff; font: 12px/1.4 monospace; display: grid; grid-template-columns: repeat(' + columns + ", 1fr); gap: 12px; }\nfigure { margin: 0; min-width: 0; } img { display: block; width: 100%; }\n</style></head><body>\n" +
    pictures.map((p, i) => '<figure><img src="' + esc(p) + '" alt="Position ' + (i + 1) + '"><figcaption>' + (i + 1) + ". " + esc(texts[i] || "") + "</figcaption></figure>").join("\n") + "\n</body></html>\n";
}

function main(argv) {
  const stopHere = (why) => { process.stderr.write(why + "\n"); process.exitCode = 3; }, files = []; let notesFile, columns = 4;
  if (argv.length === 1 && argv[0] === "--stop") return void console.log(scrollStop.toString());
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) { files.push(argv[i]); continue; }
    const v = argv[i + 1];
    if (argv[i] === "--notes" && v) notesFile = v; else if (argv[i] === "--columns" && /^[1-9]\d?$/.test(v)) columns = Number(v); else return stopHere("unknown option or wrong value: " + argv[i]);
    i++;
  }
  const [out, ...pictures] = files;
  if (!out || !/\.html$/i.test(out) || pictures.length < 2) return stopHere("usage: scroll-sheet.mjs --stop | scroll-sheet.mjs sheet.html <capture>... [--notes notes.json] [--columns 4]");
  const wrong = pictures.find((p) => !existsSync(p) || !/^\.(png|jpe?g|webp|avif)$/i.test(extname(p))); if (wrong) return stopHere("no picture: " + wrong);
  let notes = [];
  if (notesFile) {
    try { notes = JSON.parse(readFileSync(notesFile, "utf8")); } catch (e) { return stopHere("cannot read the notes: " + e.message); }
    if (!Array.isArray(notes) || notes.length !== pictures.length || !notes.every((n) => n && Number.isFinite(n.scroll) && Array.isArray(n.window))) return stopHere("the notes need one result of scrollStop() per capture, in the same order");
  }
  const texts = lines(notes);
  writeFileSync(out, sheet(pictures.map((p) => relative(dirname(resolve(out)), resolve(p)).split(sep).map(encodeURIComponent).join("/")), texts, columns));
  texts.forEach((t, i) => console.log(i + 1 + ". " + t));
  console.log("wrote " + resolve(out) + " | open it in the host's browser. Cover the opening: does every other scene stand by itself?");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main(process.argv.slice(2));
