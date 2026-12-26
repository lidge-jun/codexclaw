#!/usr/bin/env node
// scroll-sheet.mjs - the whole scroll of a page on one sheet, and the place of its subject at every position.
//
//   node scroll-sheet.mjs <page.html> [--at 12] [--width 1440] [--height 900] [--columns 4] [--subject ".kettle"] [--serve 0]
//
// Writes <page>.sheet.html beside the page. The sheet opens the page in frames of the given size, scrolls each one to its position and
// shows them side by side. Open it in the host's browser over http, because a page opened as a file cannot look into its frames.
// --serve starts a small server for that folder on 127.0.0.1 and prints the address. 0 takes a free port. Ctrl-C ends it.
// Below each frame: scroll position, place and size of the subject as shares of the window, its angle, and held, travels, scrolls or out of
// sight. The subject is --subject, or [data-subject] in the page. A canvas may write what it draws to data-box="x y w h" in shares of
// itself. The sheet informs and judges nothing: a subject that stands still can be right.
// In the page, await window.scrollSheet gives the same as data. Exit: 0 written, 3 wrong options or no page.

import { createServer } from "node:http";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, normalize, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif", ".mp4": "video/mp4", ".webm": "video/webm", ".woff2": "font/woff2", ".glb": "model/gltf-binary", ".wasm": "application/wasm" };

/** What happened to the subject between two samples. a, b: {scroll, box: {x, y, w, h} in shares of the window or null, element} */
export function motion(a, b, height) {
  if (!b.box) return "out of sight";
  if (!a || !a.box) return "comes in";
  if (a.element !== b.element) return "another element";
  const dx = b.box.x - a.box.x, dy = b.box.y - a.box.y, dw = b.box.w - a.box.w, page = -(b.scroll - a.scroll) / height, near = (v) => Math.abs(v) < 0.012;
  const turned = Math.abs((b.angle || 0) - (a.angle || 0)) > 2; // the box of a turned thing is wider, so then only its middle counts
  if (near(dx) && near(dy) && (turned || near(dw))) return turned ? "held, turns" : "held";
  if (near(dx) && near(dw) && near(dy - page)) return "scrolls with the page";
  return "travels";
}

/** Runs in the sheet. Kept as one function, so that it can be written into the page as text. */
async function fill({ src, at, width, height, subject }, motionOf) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = [], figures = [...document.querySelectorAll("figure")];
  for (let i = 0; i < at; i++) {
    const frame = figures[i].querySelector("iframe"), note = figures[i].querySelector("figcaption");
    figures[i].scrollIntoView({ block: "center" }); // what waits to be seen in a frame looks at the window of this sheet
    await Promise.race([new Promise((r) => { frame.onload = r; frame.src = src; }), wait(20000)]);
    const win = frame.contentWindow; let doc;
    try { doc = win.document; doc.documentElement.dataset.sheet = ""; } catch { note.textContent = "This sheet has to be opened over http."; return out; }
    await Promise.race([doc.fonts.ready, wait(5000)]);
    const end = () => Math.max(0, doc.documentElement.scrollHeight - win.innerHeight), y = () => (at > 1 ? (end() * i) / (at - 1) : 0);
    // On the way there in steps, as a visitor comes, so that whatever waits for a scene to appear has started
    for (let s = 1; s <= 6; s++) { win.scrollTo({ top: (y() * s) / 6, behavior: "instant" }); await wait(60); }
    win.scrollTo({ top: y(), behavior: "instant" }); await wait(700);
    const seen = [...doc.querySelectorAll(subject)].map((el, n) => {
      const r = el.getBoundingClientRect(), style = win.getComputedStyle(el), own = (el.dataset.box || "").trim().split(/\s+/).map(Number);
      const b = own.length === 4 && own.every(Number.isFinite) ? { left: r.left + own[0] * r.width, top: r.top + own[1] * r.height, width: own[2] * r.width, height: own[3] * r.height } : r;
      const shown = Math.max(0, Math.min(win.innerWidth, b.left + b.width) - Math.max(0, b.left)) * Math.max(0, Math.min(win.innerHeight, b.top + b.height) - Math.max(0, b.top));
      const m = style.transform === "none" ? null : new win.DOMMatrix(style.transform), turn = parseFloat(style.rotate) || 0;
      return { n, shown: el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? shown : 0, angle: Math.round(turn + (m ? (Math.atan2(m.b, m.a) * 180) / Math.PI : 0)), canvas: el.tagName === "CANVAS" && own.length !== 4,
        box: { x: (b.left + b.width / 2) / win.innerWidth, y: (b.top + b.height / 2) / win.innerHeight, w: b.width / win.innerWidth, h: b.height / win.innerHeight } };
    }).sort((a, b) => b.shown - a.shown)[0];
    const now = { scroll: Math.round(win.scrollY), element: seen?.n, angle: seen?.angle, box: seen?.shown ? seen.box : null, canvas: seen?.canvas };
    now.state = motionOf(out[i - 1], now, win.innerHeight); out.push(now);
    const pct = (v) => Math.round(v * 100) + "%";
    note.textContent = i + 1 + ". " + now.scroll + " px" + (seen ? now.box ? " | middle " + pct(now.box.x) + " " + pct(now.box.y) + ", size " + pct(now.box.w) + " x " + pct(now.box.h) + ", " + now.angle + "\u00b0, element " + (now.element + 1) + " | " + (i ? now.state : "start") + (now.canvas ? " (whole canvas)" : "") : " | subject out of sight" : " | no subject marked");
  }
  scrollTo(0, 0); document.title = "Ready: " + document.title;
  return out;
}

export function sheet(page, { at = 12, width = 1440, height = 900, columns = 4, subject = "[data-subject]" } = {}) {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const options = JSON.stringify({ src: encodeURIComponent(page), at, width, height, subject }).replace(/</g, "\\u003c");
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>' + esc(page) + " " + width + " x " + height + "</title><style>\nbody { margin: 0; padding: 16px; background: #000; color: #fff; font: 12px/1.4 monospace; display: grid; grid-template-columns: repeat(" + columns + ", 1fr); gap: 16px; }\nfigure { margin: 0; min-width: 0; } .view { aspect-ratio: " + width + " / " + height + "; overflow: hidden; position: relative; }\niframe { position: absolute; border: 0; width: " + width + "px; height: " + height + "px; transform-origin: 0 0; transform: scale(var(--scale)); }\n</style></head><body>\n" +
    Array.from({ length: at }, () => '<figure><div class="view"><iframe title="' + esc(page) + '" tabindex="-1"></iframe></div><figcaption>waiting</figcaption></figure>').join("\n") +
    "\n<script>\nconst fit = () => document.body.style.setProperty('--scale', document.querySelector('.view').clientWidth / " + width + ");\nfit(); addEventListener('resize', fit);\n" + motion.toString() + "\nwindow.scrollSheet = (" + fill.toString() + ")(" + options + ", motion);\n</script></body></html>\n";
}

/** Files of one folder, on this machine only. */
export function serve(folder, port) {
  const root = resolve(folder);
  const server = createServer((req, res) => {
    let path; try { path = decodeURIComponent(new URL(req.url, "http://x").pathname); } catch { res.writeHead(404); return res.end("not found"); }
    let file = normalize(join(root, path)); if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if ((file !== root && !file.startsWith(root + sep)) || !existsSync(file)) { res.writeHead(404); return res.end("not found"); }
    res.writeHead(200, { "content-type": TYPES[extname(file).toLowerCase()] || "application/octet-stream", "cache-control": "no-store" }); res.end(readFileSync(file));
  });
  return new Promise((ok, no) => { server.on("error", no); server.listen(port, "127.0.0.1", () => ok(server)); });
}

async function main(argv) {
  const opt = { at: 12, width: 1440, height: 900, columns: 4, subject: "[data-subject]" }, pages = []; let port = null;
  const stop = (why) => { process.stderr.write(why + "\n"); process.exitCode = 3; };
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith("--")) { pages.push(argv[i]); continue; }
    const k = argv[i].slice(2), v = argv[++i];
    if (!(k in opt || k === "serve") || v === undefined) return stop("unknown option or missing value: --" + k);
    if (k === "subject") opt.subject = v; else if (!/^\d+$/.test(v)) return stop("--" + k + " needs a number"); else if (k === "serve") port = Number(v); else opt[k] = Number(v);
  }
  if (pages.length !== 1 || !/\.html?$/i.test(pages[0]) || !existsSync(pages[0])) return stop('usage: scroll-sheet.mjs <page.html> [--at 12] [--width 1440] [--height 900] [--columns 4] [--subject ".name"] [--serve 0]');
  if (opt.at < 2 || opt.at > 24 || !opt.width || !opt.height || !opt.columns) return stop("--at is between 2 and 24, and sizes are above 0");
  const page = resolve(pages[0]), name = basename(page).replace(/\.html?$/i, "") + ".sheet-" + opt.width + ".html";
  writeFileSync(join(dirname(page), name), sheet(basename(page), opt));
  console.log("wrote " + join(dirname(page), name) + " | not part of the page, delete it before you hand over");
  if (port === null) return console.log("open it in the host's browser over http, from the folder of the page, or add --serve 0");
  const server = await serve(dirname(page), port).catch((e) => stop("cannot serve: " + e.message));
  if (server) console.log("open http://127.0.0.1:" + server.address().port + "/" + encodeURIComponent(name) + " | the title begins with Ready when all frames stand | Ctrl-C ends the server");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await main(process.argv.slice(2));
