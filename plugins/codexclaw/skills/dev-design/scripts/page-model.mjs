// page-model.mjs - one element tree for two sources: page source read as text, and a rendered page.
// The structure checks run on that tree, so source files and live pages follow the same rules.
// Node: { tag, cls, attrs, kids: [node | {text, line}], parent, line, st }
// st: { bg: [css image or color], color, clip, italic, upper, track (em), family, block, hidden }
// From source also: stack (the whole font list), size (px at 1440 x 900), clipped (hidden from sight only)

import { existsSync, readFileSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { colorsIn, hue, isChromatic, lineAt, parseCss } from "./lint-core.mjs";

const VOID = new Set("area base br col embed hr img input link meta param source track wbr".split(" "));
const INLINE = new Set("a abbr b bdi bdo br cite code data em font i kbd label mark q s small span strong sub sup time u var wbr".split(" "));
const CLOSES = { li: /^li$/, p: /^p$/, dt: /^d[dt]$/, dd: /^d[dt]$/, tr: /^(tr|td|th)$/, td: /^t[dh]$/, th: /^t[dh]$/, option: /^option$/ };
const BLOCK_START = /^(address|article|aside|blockquote|div|dl|fieldset|footer|form|h[1-6]|header|main|nav|ol|p|pre|section|table|ul)$/;
const NOT_READ = /^(svg|script|style|noscript|template|textarea|pre|code|kbd|samp|iframe|video|audio|canvas|select)$/;
const HUES = { red: "#ef4444", orange: "#f97316", amber: "#f59e0b", yellow: "#eab308", lime: "#84cc16", green: "#22c55e", emerald: "#10b981", teal: "#14b8a6", cyan: "#06b6d4", sky: "#0ea5e9", blue: "#3b82f6", indigo: "#6366f1", violet: "#8b5cf6", purple: "#a855f7", fuchsia: "#d946ef", pink: "#ec4899", rose: "#f43f5e" };
export const TOOL_PAGE = /<table\b|role=["'](grid|table|treegrid)["']|data-density=["'](compact|tool)["']/i;

/** Read source text into a tree. Tolerant: unknown syntax is skipped, never an error. */
export function parseHtml(src, ext = ".html") {
  const code = /^\.(jsx|tsx|vue|svelte|astro)$/.test(ext);
  const root = { tag: "#root", cls: "", attrs: {}, kids: [], line: 1 };
  let cur = root, i = 0;
  const text = (raw, at) => {
    let t = raw;
    if (code) { if (cur === root) return; t = t.replace(/\{\s*(["'`])([^"'`{}]*)\1\s*\}/g, "$2").replace(/\{[^{}]*\}?/g, " "); if (/=>|&&|\?\s*\(|[{}]/.test(t)) return; }
    if (t.trim()) cur.kids.push({ text: decodeEntities(t).replace(/\s+/g, " ").trim(), line: lineAt(src, at + raw.length - raw.trimStart().length) });
  };
  const tagRe = /<(\/?)([A-Za-z][\w.:-]*)/y;
  while (i < src.length) {
    let lt = i;
    for (;; lt++) {
      lt = src.indexOf("<", lt);
      if (lt < 0) lt = src.length;
      tagRe.lastIndex = lt;
      if (lt === src.length || src.startsWith("<!", lt) || (tagRe.test(src) && !(code && /[\w)]/.test(src[lt - 1] || "") && src[lt + 1] !== "/" && cur === root))) break;
    }
    text(src.slice(i, lt), i);
    if (lt === src.length) break;
    if (src.startsWith("<!", lt)) { const e = src.startsWith("<!--", lt) ? src.indexOf("-->", lt) + 2 : src.indexOf(">", lt); i = e < lt + 2 ? src.length : e + 1; continue; }
    tagRe.lastIndex = lt;
    const [, close, name] = tagRe.exec(src), tag = code && /^[A-Z]/.test(name) ? name : name.toLowerCase();
    // attributes, with quotes and balanced braces
    let j = lt + 1 + close.length + name.length; const attrs = {};
    while (j < src.length && src[j] !== ">") {
      const m = /^[^\s=>\/"'{}]+/.exec(src.slice(j, j + 200));
      if (!m) { if (src[j] === "{") j = skipBraces(src, j); else j++; continue; }
      j += m[0].length;
      let v = "";
      const eq = /^\s*=\s*/.exec(src.slice(j, j + 20));
      if (eq) {
        j += eq[0].length;
        const q = src[j];
        if (q === '"' || q === "'") { const e = src.indexOf(q, j + 1); v = src.slice(j + 1, e < 0 ? src.length : e); j = e < 0 ? src.length : e + 1; }
        else if (q === "{") { const e = skipBraces(src, j); v = [...src.slice(j, e).matchAll(/["'`]([^"'`]*)["'`]/g)].map((x) => x[1]).join(" "); j = e; }
        else { v = /^[^\s>]*/.exec(src.slice(j, j + 2000))[0]; j += v.length; }
      }
      attrs[m[0].toLowerCase()] = v;
    }
    const selfClosed = src[j - 1] === "/" && (code || !/=\s*[^\s"'>]*\/$/.test(src.slice(lt, j)));
    i = j + 1;
    if (close) { let n = cur; while (n !== root && n.tag !== tag) n = n.parent; if (n !== root) cur = n.parent; continue; }
    if (CLOSES[tag]?.test(cur.tag) || (cur.tag === "p" && BLOCK_START.test(tag))) cur = cur.parent;
    const node = { tag, cls: attrs.class ?? attrs.classname ?? "", attrs, kids: [], parent: cur, line: lineAt(src, lt) };
    cur.kids.push(node);
    if (VOID.has(tag) || selfClosed) continue;
    if (/^(script|style|textarea)$/.test(tag)) { const e = src.toLowerCase().indexOf("</" + tag, i); i = e < 0 ? src.length : e; }
    cur = node;
  }
  return root;
}
function skipBraces(s, i) {
  let d = 0;
  for (; i < s.length; i++) { if (s[i] === "{") d++; else if (s[i] === "}" && !--d) return i + 1; }
  return i;
}
const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–", hellip: "…", middot: "·", times: "×", rarr: "→", copy: "©", starf: "★" };
export function decodeEntities(s) {
  return s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (all, e) => {
    if (e[0] !== "#") return ENT[e.toLowerCase()] ?? all;
    const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1);
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : all;
  });
}
export const elements = (n) => n.kids.filter((k) => k.tag);
export function* walk(n) { for (const k of n.kids) if (k.tag) { yield k; yield* walk(k); } }
export function textOf(n) { return n.text ?? n.kids.map(textOf).filter(Boolean).join(" "); }
const up = (n, test) => { for (; n && n.tag !== "#root"; n = n.parent) if (test(n)) return n; return null; };

/** Local stylesheets that a page links, as {file, text}. Remote sheets are not read. */
export function linkedCss(file, html) {
  const out = [];
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    if (!/rel\s*=\s*["']?stylesheet/i.test(m[0])) continue;
    const href = (m[0].match(/href\s*=\s*["']?([^"'\s>]+)/i) || [])[1];
    if (!href || /^(https?:|data:|\/\/)/.test(href)) continue;
    const clean = href.split(/[?#]/)[0];
    const path = clean.startsWith("/") ? join(dirname(file), clean) : resolve(dirname(file), clean);
    if (existsSync(path) && extname(path) === ".css") out.push({ file: path, text: readFileSync(path, "utf8") });
  }
  return out;
}

// --- style from source ---------------------------------------------------------------------------
const PROPS = ["background", "background-image", "background-color", "color", "background-clip", "-webkit-background-clip", "font-style", "text-transform", "letter-spacing", "font-family", "font-size", "font", "display", "clip", "clip-path"];
const SKIP_AT = /prefers-color-scheme:\s*dark|\bprint\b|max-width|width\s*<|forced-colors/i;

function parseSelector(sel) {
  const parts = []; let comb = " ", pseudo = "", score = 0;
  const re = /\s*([>+~])\s*|(\s+)|([a-zA-Z*][\w-]*)|\.((?:\\.|[\w-])+)|#((?:\\.|[\w-])+)|\[([\w-]+)(?:([~|^$*]?=)["']?([^"'\]]*)["']?(?:\s+i)?)?\]|(::?[\w-]+)(\()?/gy;
  let part = null, last = 0, m;
  const cur = () => (part ||= (parts.push({ comb, cls: [], attr: [] }), comb = " ", parts.at(-1)));
  while ((m = re.exec(sel))) {
    last = re.lastIndex;
    if (m[1] || m[2]) { part = null; if (m[1]) comb = m[1]; continue; }
    if (pseudo) return null;
    if (m[3]) { cur().tag = m[3].toLowerCase(); if (m[3] !== "*") score++; }
    else if (m[4]) { cur().cls.push(m[4].replace(/\\/g, "")); score += 10; }
    else if (m[5]) { cur().id = m[5].replace(/\\/g, ""); score += 100; }
    else if (m[6]) { if (m[7] && m[7] !== "=" && m[7] !== "~=") return null; cur().attr.push([m[6].toLowerCase(), m[8], m[7]]); score += 10; }
    else if (/^::?(before|after)$/.test(m[9])) { cur(); pseudo = m[9].replace(/^:+/, ""); }
    else if (m[9] === ":root") { cur().tag = "html"; score += 10; }
    else return null; // states and functional selectors: skipped, so a miss rather than a false report
  }
  return last === sel.length && parts.length ? { parts, pseudo, score } : null;
}
function hit(n, p) {
  return (!p.tag || p.tag === "*" || p.tag === n.tag) && (!p.id || n.attrs.id === p.id) && p.cls.every((c) => n.set.has(c)) &&
    p.attr.every(([k, v, op]) => k in n.attrs && (v === undefined || n.attrs[k] === v || (op === "~=" && n.attrs[k].split(/\s+/).includes(v))));
}
function matches(n, parts, i = parts.length - 1) {
  if (!hit(n, parts[i])) return false;
  if (!i) return true;
  const c = parts[i].comb;
  if (c === ">") return !!n.parent && n.parent.tag !== "#root" && matches(n.parent, parts, i - 1);
  if (c === " ") { for (let a = n.parent; a && a.tag !== "#root"; a = a.parent) if (matches(a, parts, i - 1)) return true; return false; }
  const sib = elements(n.parent), at = sib.indexOf(n);
  return (c === "+" ? sib.slice(Math.max(0, at - 1), at) : sib.slice(0, at)).some((s) => matches(s, parts, i - 1));
}
/** The few Tailwind utilities the structure checks need. */
function utilities(set) {
  const d = {}, stops = [];
  for (const c of set) {
    let m;
    if (c === "uppercase") d["text-transform"] = c;
    else if (c === "italic") d["font-style"] = c;
    else if (c === "hidden" && ![...set].some((x) => /^\w+:(block|flex|grid|inline)/.test(x))) d.display = "none";
    else if (c === "font-serif") d["font-family"] = "serif";
    else if ((m = c.match(/^tracking-(wide|wider|widest|\[([\d.]+em)\])$/))) d["letter-spacing"] = m[2] || { wide: ".025em", wider: ".05em", widest: ".1em" }[m[1]];
    else if ((m = c.match(/^text-([a-z]+)-(\d{2,3})(?:\/\d+)?$/)) && HUES[m[1]]) d.color = HUES[m[1]];
    else if ((m = c.match(/^(?:from|via|to)-(?:([a-z]+)-\d{2,3}|\[(#\w+)\])(?:\/(\d+))?$/)) && (HUES[m[1]] || m[2]) && (!m[3] || +m[3] >= 15)) stops.push(m[2] || HUES[m[1]]);
    else if (c === "bg-clip-text") d["background-clip"] = "text";
  }
  if (stops.length && [...set].some((c) => /^bg-(gradient|linear|radial|conic)/.test(c))) d["background-image"] = "linear-gradient(" + stops.join(", ") + ")";
  return d;
}
const inline = (css) => Object.fromEntries(css.split(";").map((d) => [d.slice(0, d.indexOf(":")).trim().toLowerCase(), d.slice(d.indexOf(":") + 1).trim()]).filter(([k]) => k));

/** A CSS length in px at 1440 x 900, with clamp, min, max and calc. em: the px of 1em. null when it cannot be read. */
export function lengthPx(value, em = 16) {
  const unit = { px: 1, "": 1, rem: 16, em, ch: em / 2, "%": em / 100, vw: 14.4, svw: 14.4, dvw: 14.4, lvw: 14.4, vi: 14.4, cqw: 14.4, cqi: 14.4, vh: 9, svh: 9, dvh: 9, lvh: 9, vb: 9, vmin: 9, vmax: 14.4, pt: 4 / 3 };
  const tokens = String(value).toLowerCase().match(/\d*\.?\d+(?:e[+-]?\d+)?[a-z%]*|[a-z-]+(?=\()|[-+*\/(),]|\S/g) || [];
  let i = 0;
  const atom = () => {
    const t = tokens[i++];
    if (t === "-") return -atom();
    if (t === "+") return atom();
    if (t === "(") { const v = sum(); if (tokens[i++] !== ")") throw 0; return v; }
    const f = { clamp: (a, b, c) => Math.max(a, Math.min(b, c)), min: Math.min, max: Math.max, calc: (a) => a }[t];
    if (f) { if (tokens[i++] !== "(") throw 0; const a = [sum()]; while (tokens[i] === ",") { i++; a.push(sum()); } if (tokens[i++] !== ")") throw 0; return f(...a); }
    const m = /^(\d*\.?\d+)([a-z%]*)$/.exec(t || ""); if (!m || !(m[2] in unit)) throw 0;
    return m[1] * unit[m[2]];
  };
  const product = () => { let v = atom(); while (tokens[i] === "*" || tokens[i] === "/") v = tokens[i++] === "*" ? v * atom() : v / atom(); return v; };
  const sum = () => { let v = product(); while (tokens[i] === "+" || tokens[i] === "-") v = tokens[i++] === "+" ? v + product() : v - product(); return v; };
  try { const v = sum(); return i === tokens.length && Number.isFinite(v) ? v : null; } catch { return null; }
}
/** Font list and size of one rule, in the order they are written. */
function setFont(font, decls, val, P) {
  const size = (v) => (/^(inherit|unset)$/.test(v) ? P.size || 16 : lengthPx(v, P.size || 16));
  for (const [k, raw] of Object.entries(decls)) {
    if (k === "font-family") { const v = val(raw).trim(); font.stack = /^(inherit|unset)$/.test(v) ? P.stack : v || undefined; }
    else if (k === "font-size") font.size = size(val(raw).trim()) ?? 0;
    else if (k === "font") {
      const v = val(raw).trim(), parts = v.replace(/\s*\/\s*/g, "/").match(/(?:[^\s(]|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))+/g) || [];
      if (/^(inherit|unset)$/.test(v)) { font.stack = P.stack; font.size = P.size || 16; continue; }
      const at = parts.findIndex((p) => !/^\d+$/.test(p) && lengthPx(p.split("/")[0].includes("(") ? p.replace(/\/[^()]*$/, "") : p.split("/")[0], P.size || 16) !== null);
      if (at < 0) continue; // a system keyword such as "caption"
      font.size = size(parts[at].includes("(") ? parts[at].replace(/\/[^()]*$/, "") : parts[at].split("/")[0]) ?? 0;
      font.stack = parts.slice(at + 1).join(" ") || undefined;
    }
  }
}

/** Attach st to every element from CSS rules, utilities and style attributes. */
export function styleTree(root, rules, tokens) {
  const index = new Map(), put = (k, v) => (index.get(k) || index.set(k, []).get(k)).push(v);
  rules.forEach((r, order) => {
    if (r.inline || r.at.some((a) => SKIP_AT.test(a)) || !PROPS.some((p) => p in r.decls)) return;
    for (const s of r.selector.split(/,(?![^([]*[)\]])/)) {
      const p = parseSelector(s.trim()); if (!p) continue;
      const l = p.parts.at(-1);
      put(l.id ? "#" + l.id : l.cls[0] ? "." + l.cls[0] : l.tag || "*", { ...p, order, decls: r.decls });
    }
  });
  const val = (v) => { for (let i = 0; i < 6 && /var\(/.test(v); i++) v = v.replace(/var\(\s*(--[\w-]+)\s*(?:,((?:[^()]|\([^()]*\))*))?\)/g, (_, n, fb) => tokens[n] ?? fb ?? ""); return v; };
  for (const n of walk(root)) {
    n.set = new Set(n.cls.split(/\s+/).filter(Boolean));
    const own = {}, before = [];
    const found = [n.tag, "*", "#" + n.attrs.id, ...[...n.set].map((c) => "." + c)].flatMap((k) => index.get(k) || []).filter((r) => matches(n, r.parts)).sort((a, b) => a.score - b.score || a.order - b.order);
    Object.assign(own, utilities(n.set));
    const P = n.parent.st || {}, font = { stack: P.stack, size: n.tag === "h1" ? (P.size || 16) * 2 : P.size || 16 };
    for (const r of found) if (r.pseudo) before.push(r.decls); else { Object.assign(own, r.decls); setFont(font, r.decls, val, P); }
    if (n.attrs.style) { Object.assign(own, inline(n.attrs.style)); setFont(font, inline(n.attrs.style), val, P); }
    const g = (k) => (own[k] === undefined ? undefined : val(own[k]));
    const em = (v) => { const x = parseFloat(v); return /em$/.test(v) ? x : /px$/.test(v) ? x / 16 : 0; };
    const color = g("color"), style = g("font-style") ?? (/\b(italic|normal)\b/.exec(g("font") || "") || [])[1], track = g("letter-spacing"), family = g("font-family");
    n.st = {
      bg: [g("background") || "", g("background-image") || "", ...before.map((d) => val((d.background || "") + " " + (d["background-image"] || "")))],
      color: color && !/inherit|currentcolor/i.test(color) ? colorsIn(color)[0] || P.color : P.color,
      clip: /text/.test((g("background-clip") || "") + (g("-webkit-background-clip") || "")),
      italic: style && style !== "inherit" ? /italic|oblique/.test(style) : /^(em|i|cite|dfn|var|address)$/.test(n.tag) || !!P.italic,
      upper: own["text-transform"] ? /uppercase/.test(own["text-transform"]) : !!P.upper,
      track: track ? em(track) : P.track || 0,
      family: family && family !== "inherit" ? family.split(",")[0].replace(/["']/g, "").trim().toLowerCase() : P.family,
      block: /^(block|flex|grid)$/.test(own.display || ""), stack: font.stack, size: font.size,
      clipped: /rect\(\s*(0|1px)[\s,]/.test(own.clip || "") || /inset\(\s*(50|100)%/.test(own["clip-path"] || ""),
      hidden: /^none/.test(own.display || "") || "hidden" in n.attrs || /(^|\s)(sr-only|visually-hidden)(\s|$)/.test(n.cls),
    };
  }
  return root;
}

// --- rendered page -------------------------------------------------------------------------------
/** Runs in the page: the visible elements with their computed style, as plain JSON. */
export function snapshot() {
  const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgba = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = "rgba(0,0,0,0)"; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return "rgba(" + d[0] + "," + d[1] + "," + d[2] + "," + (d[3] / 255).toFixed(2) + ")"; };
  const paint = (s) => (s === "none" ? "" : s.slice(0, 3000).replace(/\b(rgba?|hsla?|oklch|oklab|lch|lab|color)\([^()]*\)/g, rgba));
  let left = 8000;
  const read = (el) => {
    if (left-- <= 0 || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|LINK|META)$/.test(el.tagName)) return null;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return null;
    const r = el.getBoundingClientRect(), size = parseFloat(cs.fontSize) || 16, attrs = {};
    if (cs.position === "absolute" && (r.width <= 1 || r.height <= 1) && el.textContent.trim()) return null;
    for (const k of ["id", "role", "aria-hidden", "aria-label", "data-density"]) if (el.hasAttribute(k)) attrs[k] = el.getAttribute(k);
    if (el.tagName === "IMG") attrs.width = String(Math.round(r.width));
    const pseudo = ["::before", "::after"].map((p) => getComputedStyle(el, p)).filter((p) => p.content !== "none" && p.content !== "normal").map((p) => paint(p.backgroundImage));
    const kids = [];
    if (el.tagName.toLowerCase() !== "svg") for (const k of [...(el.shadowRoot ? el.shadowRoot.childNodes : []), ...el.childNodes]) {
      if (k.nodeType === 3 && k.textContent.trim()) kids.push({ text: k.textContent.replace(/\s+/g, " ").trim(), line: 0 });
      else if (k.nodeType === 1) { const n = read(k); if (n) kids.push(n); }
    }
    return { tag: el.tagName.toLowerCase(), cls: String(el.getAttribute("class") || ""), attrs, kids, line: 0, st: {
      bg: [paint(cs.backgroundImage), ...pseudo], color: rgba(cs.color), clip: cs.webkitBackgroundClip === "text" || cs.backgroundClip === "text",
      italic: /italic|oblique/.test(cs.fontStyle), upper: cs.textTransform === "uppercase", track: (parseFloat(cs.letterSpacing) || 0) / size,
      family: cs.fontFamily.split(",")[0].replace(/["']/g, "").trim().toLowerCase(), block: !/^(inline|contents|ruby)/.test(cs.display), hidden: false } };
  };
  return { tag: "#root", cls: "", attrs: {}, line: 0, kids: [read(document.body)].filter(Boolean) };
}
/** Restore parent links and parsed colors after the JSON trip. */
export function adopt(root) {
  for (const n of walk(root)) { n.st.color = colorsIn(n.st.color)[0]; for (const k of n.kids) if (k.tag) k.parent = n; }
  for (const k of root.kids) k.parent = root;
  return root;
}

// --- text blocks ---------------------------------------------------------------------------------
/** Lines of text as a reader sees them: {text, line, node}. Inline elements stay in their line. */
export function blocks(root, { hidden = false } = {}) {
  const out = [];
  const isInline = (n) => !n.tag || (INLINE.has(n.tag) && !n.st?.block && elements(n).every(isInline));
  const visit = (n) => {
    if (NOT_READ.test(n.tag) || n.tag === "head" || n.st?.hidden || "hidden" in n.attrs || (!hidden && n.attrs["aria-hidden"] === "true")) return;
    let run = [];
    const flush = () => { const text = run.map(textOf).filter(Boolean).join(" ").replace(/\s+/g, " ").trim(); if (text) out.push({ text, line: run.find((r) => textOf(r)).line, node: n, parts: run }); run = []; };
    for (const k of n.kids) {
      if (k.tag && (NOT_READ.test(k.tag) || k.st?.hidden || (!hidden && k.attrs["aria-hidden"] === "true"))) continue;
      if (isInline(k)) run.push(k); else { flush(); visit(k); }
    }
    flush();
  };
  visit(root);
  return out;
}

// --- structure checks ----------------------------------------------------------------------------
const letters = (s) => (s.match(/\p{L}/gu) || []).length;
const firstText = (n) => { while (n.kids) { const k = n.kids.find((x) => textOf(x)); if (!k || k.text) return n; n = k; } return n; };
/** A small tracked or all-caps label directly above a heading. */
function eyebrow(list, heading) {
  const i = list.findIndex((b) => up(b.node, (n) => n === heading));
  const b = list[i - 1];
  if (i < 1 || b.text.length > 60 || letters(b.text) < 2) return null;
  const run = b.parts.find((p) => textOf(p)), n = run.tag ? firstText(run) : b.node;
  if (up(n, (x) => /^(nav|button|a|li|h[1-6]|dialog)$/.test(x.tag) || /breadcrumb/i.test(x.cls))) return null;
  let box = heading.parent; for (let d = 0; box && d < 2 && !up(n, (x) => x === box); d++) box = box.parent;
  if (!box || !up(n, (x) => x === box)) return null;
  const named = up(n, (x) => /(^|[\s_-])(eyebrow|kicker|overline)/i.test(x.cls)), caps = n.st.upper || (/[A-Z]{3}/.test(b.text) && b.text === b.text.toUpperCase());
  return named || caps || n.st.track >= 0.08 ? b : null;
}
const ICON = (n) => n.tag === "svg" || (n.tag === "img" && (+n.attrs.width <= 80 || /icon/i.test(n.cls + (n.attrs.src || "")))) || (/(^|[\s_-])icon/i.test(n.cls) && letters(textOf(n)) === 0) || (n.tag === "i" && !textOf(n)) || (/Icon$/.test(n.tag)) || (elements(n).length === 0 && /^\p{Extended_Pictographic}\uFE0F?$/u.test(textOf(n)));
function cardShape(n) {
  const all = [...walk(n)], heads = all.filter((x) => /^h[2-6]$/.test(x.tag) || (/^(strong|b)$/.test(x.tag) && x.parent === n));
  if (heads.length !== 1 || !all.some(ICON) || all.some((x) => /^(ul|ol|table|form|input|h1)$/.test(x.tag))) return null;
  const rest = textOf(n).length - textOf(heads[0]).length;
  if (rest < 15 || rest > 260 || textOf(heads[0]).length > 60) return null;
  const shape = (x, d) => (ICON(x) ? "icon" : x.tag + (d < 3 ? "(" + elements(x).filter((k) => k.tag !== "br").map((k) => shape(k, d + 1)).join() + ")" : ""));
  return shape(n, 0);
}

/** Signs of a generated page that concern structure. All WARN: the brief may ask for any of them. */
export function lintStructure(root, add) {
  const list = blocks(root, { hidden: true }), all = [...walk(root)];
  const heads = (t) => all.filter((n) => n.tag === t && textOf(n) && !up(n, (x) => x.st.hidden));
  const quote = (s) => '"' + s.trim().slice(0, 40) + '"';
  const h1 = heads("h1")[0];
  if (h1) {
    // FE-HERO-GRADIENT-01: a chromatic gradient behind the headline
    const layers = [];
    for (let n = h1.parent, d = 0; n && n.tag !== "#root"; n = n.parent, d++) { layers.push(n); if (d < 3) layers.push(...elements(n).filter((k) => k !== h1 && !textOf(k) && !elements(k).some((x) => x.tag === "img" || x.tag === "video"))); }
    for (const n of layers) {
      const grad = n.st.clip ? "" : n.st.bg.filter((b) => /gradient\(/.test(b)).join(" ");
      const hues = colorsIn(grad).filter(isChromatic).map(hue), purple = hues.some((h) => h >= 235 && h <= 320);
      const spread = Math.max(0, ...hues.flatMap((a) => hues.map((b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b)))));
      if (purple || spread >= 25) { add("WARN", "FE-HERO-GRADIENT-01", n.line, (purple ? "purple or blue-purple" : "multi-hue") + " gradient behind the H1 on <" + n.tag + (n.cls ? ' class="' + n.cls.slice(0, 40) + '"' : "") + ">"); break; }
    }
    // FE-HEADLINE-ACCENT-01: part of the headline set in another style
    const total = textOf(h1).length;
    for (const n of walk(h1)) {
      const t = textOf(n), s = n.st, base = h1.st;
      if (!t || t.length > total * 0.6 || t.split(/\s+/).length > 4 || letters(t) < 2 || /^(a|cite|code|kbd|del|sup|sub|small)$/.test(n.tag)) continue;
      const far = (a, b) => a && (!b || Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) > 0.3);
      const how = s.clip || (s.bg.some((b) => /gradient\(/.test(b))) ? "gradient" : s.italic && !base.italic ? "italic" : isChromatic(s.color) && far(s.color, base.color) ? "color" : /(^|\s)text-(accent|primary|brand)\b/.test(n.cls) && !/text-(accent|primary|brand)\b/.test(h1.cls) ? "color" : s.family && base.family && s.family !== base.family ? "typeface" : null;
      if (how) { add("WARN", "FE-HEADLINE-ACCENT-01", n.line, "part of the H1 is set apart by " + how + ": " + quote(t)); break; }
    }
    const b = eyebrow(list, h1);
    if (b) add("WARN", "FE-EYEBROW-01", b.line, "eyebrow label above the H1 (" + quote(b.text) + ")");
  }
  const labels = heads("h2").map((h) => eyebrow(list, h)).filter(Boolean);
  if (labels.length >= 3) add("WARN", "FE-EYEBROW-01", labels[0].line, "eyebrow labels above " + labels.length + " section headings (" + labels.slice(0, 3).map((b) => quote(b.text)).join(", ") + ")");
  // FE-SECTION-NUMBER-01: 01, 02, 03 next to headings
  const seen = new Map();
  for (const b of list) {
    const m = b.text.match(/^\(?0{1,2}([1-9])\)?(?=$|[\s.\/·—–:|-])(?!\s?[.\/:-]\s?\d)/);
    if (!m || up(b.node, (n) => /^(ol|table|time|nav|pre)$/.test(n.tag) || /tablist|pagination|carousel/i.test((n.attrs.role || "") + n.cls))) continue;
    let near = b.node; for (let d = 0; d < 2 && near.parent && !/^h[1-6]$/.test(near.tag) && ![...walk(near)].some((n) => /^h[1-6]$/.test(n.tag)); d++) near = near.parent;
    if ((/^h[1-6]$/.test(near.tag) || [...walk(near)].some((n) => /^h[1-6]$/.test(n.tag))) && !seen.has(m[1])) seen.set(m[1], b);
  }
  if (["1", "2", "3"].every((k) => seen.has(k))) add("WARN", "FE-SECTION-NUMBER-01", seen.get("1").line, seen.size + " headings numbered 01, 02, 03; keep numbers only when the order matters");
  // FE-ICON-TILE-01: three siblings built as icon, heading, sentence
  const trios = [];
  for (const n of [root, ...all]) {
    if (n.tag === "ol") continue;
    const shapes = elements(n).map(cardShape).filter(Boolean);
    if (shapes.length === 3 && new Set(shapes).size === 1) trios.push(n);
  }
  if (trios.length) add("WARN", "FE-ICON-TILE-01", elements(trios[0]).find(cardShape).line, "three identical icon cards" + (trios.length > 1 ? " in " + trios.length + " places" : "") + ", first " + quote(textOf([...walk(trios[0])].find((x) => /^(h[2-6]|strong|b)$/.test(x.tag)))));
}

/** Custom properties of the light theme, first value wins. */
export function tokensOf(rules) {
  const tokens = {};
  for (const r of rules) if (!r.at.some((a) => SKIP_AT.test(a)) && !/dark/i.test(r.selector)) for (const [k, v] of Object.entries(r.decls)) if (k.startsWith("--")) tokens[k] ??= v;
  return tokens;
}

/** Structure findings for source text. extraRules: rules from stylesheets the page links. */
export function lintSourceStructure(text, ext, rules, extraRules, add) {
  const every = [...extraRules, ...rules], tokens = tokensOf(every);
  lintStructure(styleTree(parseHtml(text, ext), every, tokens), add);
  // Numbers written by a CSS counter or held in component data
  const counter = every.find((r) => /decimal-leading-zero/.test(r.decls.content || "") && !/\b(ol|li|pre|code|line)\b/.test(r.selector));
  const data = ext === ".html" || ext === ".htm" ? [] : [...text.matchAll(/\b(?:n|no|num|number|step|index|label)\s*[:=]\s*\{?["']0([1-9])["']/g)];
  if (counter) add("WARN", "FE-SECTION-NUMBER-01", extraRules.includes(counter) ? 1 : counter.line, "01, 02, 03 written by a CSS counter on `" + counter.selector.slice(0, 40) + "`; keep numbers only when the order matters");
  else if (["1", "2", "3"].every((k) => data.some((m) => m[1] === k))) add("WARN", "FE-SECTION-NUMBER-01", lineAt(text, data[0].index), "items numbered 01, 02, 03 in component data; keep numbers only when the order matters");
}
export const cssRules = (sheets) => sheets.flatMap((s) => parseCss(s.text, 0, s.text));
