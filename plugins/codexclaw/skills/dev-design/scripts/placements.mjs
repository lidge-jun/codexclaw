#!/usr/bin/env node
// placements.mjs - where title, sentence and action stand in the openings of several versions, and which are arranged alike.
//
//   node placements.mjs --probe        prints a function to run in the page
//   node placements.mjs places.json    compares its results
//
// 1. Open each version in the host's browser at 1440 x 900, define the printed function there and keep what await openingPlaces() returns.
// 2. Write the results as a JSON list, in the order of the versions, and call the second form.
//
// COLUMN: the title starts in the left 15 % of the window and ends before 60 %, sentence and action start within 5 % of its left edge, the sentence at
// most 12 % of the height below the title and the action at most 18 % below the sentence. ALIKE: the middles of all three parts lie within 12 % of the
// window, as they stand or mirrored. Tried on 54 openings of nine requests: 17 columns named, 16 right, 2 missed. Look at the capture of every hit. Silence proves nothing: a title drawn in a picture, a column at
// the right or a likeness of the pictures is not seen here. Compare the captures. The script suggests no arrangement.
// Exit: 1 a hit, 3 a version was not measured or the input is wrong, 0 neither.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** Runs in the page. Boxes are shares of the window. */
export async function openingPlaces() {
  const wait = (ms) => new Promise((r) => setTimeout(() => r(), ms)), W = innerWidth, H = innerHeight, css = (e) => getComputedStyle(e);
  await Promise.race([document.fonts.ready, wait(4000)]);
  scrollTo({ top: 0, behavior: "instant" }); await wait(3500);
  const reach = document.createElement("style"); reach.textContent = "* { pointer-events: auto !important; }"; document.head.append(reach);
  const line = (e) => { const out = []; for (let n = e; n && n.nodeType === 1; n = n.parentElement) out.push(n); return out; };
  const faint = (e) => line(e).reduce((o, n) => o * css(n).opacity, 1) < 0.35;
  const solid = (e) => { const s = css(e), c = s.backgroundColor.match(/[\d.]+/g) || []; return (/^(IMG|VIDEO)$/.test(e.tagName) || /url\(/.test(s.backgroundImage) || (c.length >= 3 && (c[3] === undefined || +c[3] > 0.85))) && !faint(e); };
  // The share of a box that its window and its clipping ancestors leave.
  const left = (e, r) => {
    let b = [Math.max(0, r.left), Math.max(0, r.top), Math.min(W, r.right), Math.min(H, r.bottom)], place = "static";
    for (const n of line(e)) {
      const s = css(n), holds = s.position !== "static" || s.transform !== "none";
      if (/inset\((50|100)%/.test(s.clipPath)) return 0;
      if (place === "fixed" || (place === "absolute" && !holds)) continue;
      if (s.overflow !== "visible" && s.display !== "inline" && n !== document.body && n !== document.documentElement) { const q = n.getBoundingClientRect(); b = [Math.max(b[0], q.left), Math.max(b[1], q.top), Math.min(b[2], q.right), Math.min(b[3], q.bottom)]; }
      place = s.position;
    }
    return (Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1])) / (r.width * r.height);
  };
  // Seen means: really on top at two of three points, so that words of later scenes in the same place do not count.
  const seen = (e, r) => r.width >= 4 && r.height >= 4 && e.checkVisibility({ visibilityProperty: true }) && !faint(e) && left(e, r) > 0.5 && [0.2, 0.5, 0.8].filter((a) => {
    const pile = document.elementsFromPoint(r.left + r.width * a, r.top + r.height / 2), own = pile.findIndex((n) => e.contains(n)), at = own < 0 ? pile.findIndex((n) => n.contains(e)) : own;
    return at >= 0 && !pile.slice(0, at).some((n) => !n.contains(e) && solid(n));
  }).length >= 2;
  const box = (rs) => { const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top)), r = Math.max(...rs.map((q) => q.right)), b = Math.max(...rs.map((q) => q.bottom)); return { left: l, top: t, right: r, bottom: b, width: r - l, height: b - t }; };
  const share = (r) => ({ x: +(r.left / W).toFixed(3), y: +(r.top / H).toFixed(3), r: +(r.right / W).toFixed(3), b: +(r.bottom / H).toFixed(3) });
  const texts = [];
  for (const e of document.body.querySelectorAll("*")) {
    const own = /^(SCRIPT|STYLE|NOSCRIPT|TITLE|DESC|OPTION)$/i.test(e.tagName) ? [] : [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()); if (!own.length) continue;
    const range = document.createRange(); range.setStart(own[0], 0); range.setEnd(own.at(-1), own.at(-1).length);
    const r = box([range.getBoundingClientRect()]); if (!seen(e, r)) continue;
    const m = e.getScreenCTM ? Math.abs(e.getScreenCTM()?.d || 1) : 1;
    texts.push({ e, r, size: parseFloat(css(e).fontSize) * m, text: own.map((n) => n.data).join(" ").replace(/\s+/g, " ").trim() });
  }
  const bar = (e) => !!e.closest("header:not(main header), nav, [role=navigation]") && !e.closest("h1");
  const big = texts.filter((t) => !bar(t.e)).sort((a, b) => b.size - a.size)[0], main = texts.filter((t) => t.e.closest("h1")).sort((a, b) => b.size - a.size)[0];
  const head = main && main.size > 0.4 * (big?.size || 0) ? main : big; let title = null, sentence = null, action = null;
  if (head && head.size >= 32) { // smaller text means that the title is drawn or was not recognized
    const group = head.e.closest("h1, h2") || head.e, parts = texts.filter((t) => group.contains(t.e) && t.size > head.size * 0.5), T = box(parts.map((t) => t.r));
    title = { ...share(T), size: Math.round(head.size), text: parts.map((t) => t.text).join(" ").slice(0, 60) };
    const away = (r) => Math.hypot(Math.max(0, T.left - r.right, r.left - T.right), Math.max(0, T.top - r.bottom, r.top - T.bottom)), nearest = (list) => list.sort((a, b) => away(a.r) - away(b.r))[0];
    const words = texts.filter((t) => !parts.includes(t) && !bar(t.e) && !t.e.closest("a, button, [role=button], label, summary") && t.size < head.size * 0.6);
    sentence = nearest([...new Set(words.map((t) => t.e.closest("p") || t.e))].map((e) => { const mine = words.filter((t) => e.contains(t.e)); return { r: box(mine.map((t) => t.r)), text: mine.map((t) => t.text).join(" ") }; }).filter((p) => p.text.length >= 24));
    const press = [...document.querySelectorAll("a, button, [role=button]")].filter((e) => !bar(e) && (e.innerText || "").trim().length > 2 && !group.contains(e) && !e.contains(group)).map((e) => ({ e, r: e.getBoundingClientRect(), text: (e.innerText || "").trim() })).filter((b) => b.r.height >= 14 && b.r.width >= 30 && seen(b.e, b.r));
    const drawn = press.filter((b) => solid(b.e) || (parseFloat(css(b.e).borderTopWidth) > 0 && css(b.e).borderTopStyle !== "none"));
    action = nearest(drawn.length ? drawn : press);
  }
  reach.remove();
  const part = (p) => (p ? { ...share(p.r), text: p.text.slice(0, 40) } : null);
  return { window: [W, H], title, sentence: part(sentence), action: part(action) };
}

/** Title at the left, sentence and action stacked under it. */
export function column({ title: t, sentence: s, action: a }) {
  if (!t || !s || !a) return false;
  const under = (p) => Math.abs(p.x - t.x) <= 0.05;
  return t.x < 0.15 && t.r <= 0.6 && under(s) && under(a) && s.y >= t.b - 0.04 && s.y - t.b <= 0.12 && a.y >= s.y && a.y - s.b <= 0.18;
}

/** "as they stand", "mirrored" or "". */
export function alike(p, q) {
  const parts = ["title", "sentence", "action"]; if (!parts.every((k) => p[k] && q[k])) return "";
  const middle = (b) => [(b.x + b.r) / 2, (b.y + b.b) / 2], near = (turn) => parts.every((k) => { const [x, y] = middle(p[k]), [u, v] = middle(q[k]); return Math.hypot(x - (turn ? 1 - u : u), y - v) <= 0.12; });
  return near(false) ? "as they stand" : near(true) ? "mirrored" : "";
}

function main(argv) {
  const stop = (why) => { process.stderr.write(why + "\n"); process.exitCode = 3; };
  if (argv.length === 1 && argv[0] === "--probe") return void console.log(openingPlaces.toString());
  if (argv.length !== 1 || argv[0].startsWith("--")) return stop("usage: placements.mjs --probe | placements.mjs places.json");
  let list; try { list = JSON.parse(readFileSync(argv[0], "utf8")); } catch (e) { return stop("cannot read the places: " + e.message); }
  const fits = (b) => b == null || ["x", "y", "r", "b"].every((k) => Number.isFinite(b[k]));
  if (!Array.isArray(list) || list.length < 2 || !list.every((o) => o && Array.isArray(o.window) && fits(o.title) && fits(o.sentence) && fits(o.action))) return stop("the file needs a list with one result of openingPlaces() per version, two or more");
  const pct = (v) => Math.round(v * 100) + "%", say = (b) => (b ? pct(b.x) + "-" + pct(b.r) + " across, " + pct(b.y) + "-" + pct(b.b) + " down" + (b.text ? ' "' + b.text + '"' : "") : "not found");
  let hits = 0; const open = [];
  list.forEach((o, i) => {
    console.log(i + 1 + ". title " + say(o.title) + " | sentence " + say(o.sentence) + " | action " + say(o.action));
    if (!o.title || !o.sentence || !o.action) open.push(i + 1);
    if (column(o)) { hits++; console.log("COLUMN " + (i + 1) + ": title at the left, sentence and action stacked under it"); }
  });
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const how = alike(list[i], list[j]); if (how) { hits++; console.log("ALIKE " + (i + 1) + " and " + (j + 1) + ", " + how); } }
  if (open.length) console.log("NOT MEASURED " + open.join(", ") + ": a part was not found, compare by eye");
  if (!hits) console.log("No hit. That proves nothing: compare the captures side by side.");
  process.exitCode = open.length ? 3 : hits ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main(process.argv.slice(2));
