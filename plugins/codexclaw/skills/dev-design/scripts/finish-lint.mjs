// finish-lint.mjs - does a page that wants to carry a screen look finished? Source only, no browser.
//   FE-TYPEFACE-01  the headline runs in a face the page does not provide (FAIL) or in a system face (WARN, with the reason if the page gives one)
//   FE-TYPEFACE-02  an embedded face that no text uses (WARN)
//   FE-ASSET-SKETCH-01  no picture, canvas, video or model, only a few simple SVG shapes (WARN)
// Judged only when the H1 is at least 56 px at 1440 px. What cannot be known from the source gives a note and no finding.

import { existsSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";
import { cssRules, linkedCss, parseHtml, styleTree, textOf, tokensOf, walk } from "./page-model.mjs";
import { inlineStyleRules, lineAt, parseCss } from "./lint-core.mjs";

export const DISPLAY = 56, SKETCH_SHAPES = 60, SKETCH_DATA = 3000;
const SYSTEM = new Set(("serif sans-serif monospace cursive fantasy math emoji system-ui ui-serif ui-sans-serif ui-monospace ui-rounded -apple-system blinkmacsystemfont " +
  "arial helvetica georgia times verdana tahoma menlo monaco consolas courier impact palatino optima futura avenir didot baskerville garamond cambria calibri candara constantia").split(" ")
  .concat(["segoe ui", "helvetica neue", "arial black", "arial narrow", "times new roman", "trebuchet ms", "courier new", "sf pro", "sf pro display", "sf pro text", "sf mono", "new york",
    "avenir next", "iowan old style", "charter", "seravek", "superclarendon", "rockwell", "american typewriter", "copperplate", "bodoni 72", "marker felt", "chalkboard", "sitka", "bahnschrift", "franklin gothic medium", "century gothic", "gabriola", "ink free", "segoe print", "segoe script", "roboto", "gill sans", "palatino linotype", "book antiqua", "hoefler text", "apple sd gothic neo", "malgun gothic", "맑은 고딕", "nanum gothic", "applemyungjo", "batang", "gulim", "dotum",
    "pingfang sc", "hiragino sans", "microsoft yahei", "yu gothic", "apple color emoji", "segoe ui emoji", "segoe ui symbol", "noto color emoji"]));
const REASON = /(?:\/\*|<!--)\s*system-font:\s*[^\s*>-][^*>]{7,}/i;
const LOADS_FONTS = /new\s+FontFace\b|document\.fonts\.add|\.cssRules|insertRule|adoptedStyleSheets|\.style\.font\b|setProperty\(\s*["'`](--)?font|\.fontFamily\s*=|createElement\(\s*["'`](link|style|script)|<style|<link|@font-face|\bimport\s*(\(|["'{*\w])/;
const DRAWS = /createElement\(\s*["'`](canvas|img|video|model-viewer)|new\s+Image\b|getContext\(|WebGLRenderer|innerHTML\s*[+=]/;
const RASTER = /data:(image\/(?!svg)|video\/|model\/)|url\(\s*["']?[^"')]+\.(jpe?g|png|webp|avif|gif|mp4|webm)/i;
const SHAPE = /^(path|circle|rect|line|ellipse|polygon|polyline|use)$/;
const up = (n, test) => { for (; n && n.tag !== "#root"; n = n.parent) if (test(n)) return n; return null; };
const names = (list) => (list || "").split(/,(?![^(]*\))/).map((f) => f.replace(/["']/g, "").trim().toLowerCase()).filter(Boolean);

/** Is this font file missing? CSS counts addresses from its own file. With a scheme or a leading slash it cannot be checked. */
const lost = (from, url) => {
  if (/^([a-z]+:|\/|#)/i.test(url) || /^https?:/i.test(from) || !existsSync(from)) return false;
  let path = url.split(/[?#]/)[0]; try { path = decodeURIComponent(path); } catch { /* as it is */ }
  return !existsSync(resolvePath(dirname(from), path));
};
/** The faces that one sheet or style element really brings: at least one address in src that is not missing. */
const facesOf = (from, text) => [...text.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/@font-face\s*\{([^}]*)\}/gi)].map((m) => ({ name: names((m[1].match(/font-family\s*:\s*([^;]+)/i) || [])[1])[0], urls: [...m[1].matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^"')\s]*))/gi)].map((u) => u[1] ?? u[2] ?? u[3]) }))
  .filter((f) => f.name && f.urls.some((u) => !lost(from, u)));

/** {findings, notes} for one complete page. file: its path or URL, used to find local stylesheets. */
export function lintFinish(file, html) {
  const findings = [], notes = [], none = { findings, notes };
  if (!/<html\b/i.test(html) || !/<h1\b/i.test(html)) return none;
  const add = (level, id, line, message) => findings.push({ level, id, file, line, message });
  const noIcons = html.replace(/<link\b[^>]*rel\s*=\s*["']?[^"'>]*icon[^>]*>/gi, (m) => m.replace(/[^\n]/g, " "));
  const sheets = linkedCss(file, html), links = (html.match(/<link\b[^>]*rel\s*=\s*("[^"]*\bstylesheet\b|'[^']*\bstylesheet\b|stylesheet\b)[^>]*>/gi) || []).length;
  const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => ({ text: m[1], at: m.index + m[0].indexOf(m[1]) }));
  const css = [...sheets.map((s) => s.text), ...styles.map((s) => s.text)].join("\n");
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter((m) => !/type\s*=\s*["']?(application\/|importmap|text\/template)/i.test(m[1]));
  const code = scripts.map((m) => m[2]).join("\n"), unreadScript = scripts.some((m) => /\bsrc\s*=/i.test(m[1]));
  // A link to a font service is a stylesheet whose content is known: it brings these families, from another server
  const service = [...html.matchAll(/<link\b[^>]*href\s*=\s*["'](https?:\/\/(?:fonts\.googleapis\.com|fonts\.bunny\.net)\/css[^"']*)/gi)].filter((m) => /stylesheet/i.test(m[0]));
  const remote = new Set(service.flatMap((m) => [...m[1].matchAll(/family=([^&:]+)/g)].flatMap((f) => f[1].split("|"))).map((f) => decodeURIComponent(f.replace(/\+/g, " ")).split(":")[0].replace(/-/g, m => /bunny/.test(service[0][1]) ? " " : m).toLowerCase()));
  const unreadSheet = links - service.length > sheets.length || /@import\b/i.test(css.replace(/\/\*[\s\S]*?\*\//g, ""));

  const rules = [...cssRules(sheets), ...styles.flatMap((s) => parseCss(s.text, s.at, html)), ...inlineStyleRules(html)], tokens = tokensOf(rules);
  const root = styleTree(parseHtml(html), rules, tokens), all = [...walk(root)];
  const h1 = all.find((n) => n.tag === "h1" && textOf(n));
  if (!h1) return none;
  // The headline as it is seen: the largest element with text of its own
  const spoken = [h1, ...walk(h1)].filter((n) => n.kids.some((k) => k.text)).sort((a, b) => (b.st.size || 0) - (a.st.size || 0))[0];
  if (!spoken || !(spoken.st.size >= DISPLAY) || up(spoken, (n) => n.st.hidden || n.st.clipped)) { notes.push("typeface and thin page: the headline is under " + DISPLAY + " px or hidden, so they are not judged"); return none; }

  // --- typeface
  const faces = [...sheets.flatMap((s) => facesOf(s.file, s.text)), ...styles.flatMap((s) => facesOf(file, s.text))];
  const given = new Set(faces.map((f) => f.name));
  // Rules with functional selectors are not in the tree. One that could hit the headline or something around it leaves the font open
  const functional = rules.filter((r) => /:(is|where|not|has)\(/.test(r.selector) && ("font" in r.decls || "font-family" in r.decls));
  const odd = !!up(spoken, (n) => functional.some((r) => couldMatch(n, r.selector)));
  const unknown = unreadSheet ? "a stylesheet that was not read" : unreadScript ? "a script file that was not read" : LOADS_FONTS.test(code) ? "a script that sets fonts" : odd ? "a selector this check cannot follow" : !spoken.st.stack ? "a headline without a font of its own in the source" : null;
  if (unknown && !(!spoken.st.stack && !/stylesheet|script|selector/.test(unknown))) notes.push("typeface of the headline: " + unknown);
  else {
    let missing = null, seen = null;
    for (const f of spoken.st.stack ? names(spoken.st.stack) : ["serif"]) {
      if (given.has(f)) { seen = "given"; break; }
      if (remote.has(f)) { seen = "remote"; missing = f; break; }
      if (SYSTEM.has(f)) { seen = "system"; break; }
      missing ??= f;
    }
    const reason = (REASON.exec(html) || REASON.exec(css))?.[0].replace(/^(\/\*|<!--)\s*system-font:\s*/i, "").trim();
    if (seen === "remote") add("WARN", "FE-TYPEFACE-01", h1.line, 'the headline face "' + missing + '" comes from another server; embed the file with the page');
    else if (seen !== "given" && missing) add("FAIL", "FE-TYPEFACE-01", h1.line, 'the headline names "' + missing + '", which this page never loads, so visitors see a fallback; embed it');
    else if (seen !== "given") add("WARN", "FE-TYPEFACE-01", h1.line, "the headline runs in a system font; " + (reason ? 'the reason given is "' + reason + '", and a reader who neither built nor coordinated the page decides whether it holds' : "choose a typeface for it, or give the reason in a comment, /* system-font: <reason> */"));
    const setsFont = rules.flatMap((r) => [r.decls.font, r.decls["font-family"]]).filter(Boolean).map((v) => resolve(v, tokens)).join(" , ").toLowerCase();
    const attrs = all.map((n) => (n.attrs["font-family"] || "") + " " + (n.attrs.style || "")).join(" ").toLowerCase(), said = code.toLowerCase();
    for (const f of given)
      if (![setsFont, attrs, said].some((s) => s.includes(f))) add("WARN", "FE-TYPEFACE-02", lineAt(html, Math.max(0, html.search(/@font-face/i))), 'the page embeds "' + f + '" and no text uses it');
  }

  // --- thin page
  if (unreadScript || unreadSheet) { notes.push("thin page: a file that was not read may bring the picture"); return none; }
  const picture = all.some((n) => /^(canvas|video|picture|iframe|object|embed|model-viewer)$/.test(n.tag) || (n.tag === "img" && !/^data:image\/svg/i.test(n.attrs.src || ""))) || RASTER.test(noIcons) || sheets.some((s) => RASTER.test(s.text)) || DRAWS.test(code);
  if (picture) return none;
  const d = sketch(all);
  if (d.shapes && d.shapes <= SKETCH_SHAPES && d.data <= SKETCH_DATA)
    add("WARN", "FE-ASSET-SKETCH-01", d.line, "no picture, canvas, video or 3D, and the drawing is " + d.shapes + " simple shape(s); if they stand for a real object, place or person, that is a sketch and no finished version. Whoever built or coordinated the page cannot clear this");
  return none;
}

/** Splits at the top level only, outside brackets and quotes. */
function split(s, at) {
  const out = [""]; let depth = 0, quote = "";
  for (const ch of s) {
    if (quote) { if (ch === quote) quote = ""; } else if (ch === '"' || ch === "'") quote = ch; else if (/[([]/.test(ch)) depth++; else if (/[)\]]/.test(ch)) depth--;
    if (!depth && !quote && at.test(ch)) out.push(""); else out[out.length - 1] += ch;
  }
  return out.map((x) => x.trim()).filter(Boolean);
}
/** Could the selector hit this element? Reads the last part only, so a doubtful case answers yes. */
export function couldMatch(n, selector) {
  const classes = n.cls.split(/\s+/);
  return split(selector, /,/).some((one) => (split(one, /[\s>+~]/).at(-1) || "").match(/::?[\w-]+(?:\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))?|\[[^\]]*\]|[.#]?[\w-]+|\*/g)?.every((p) => {
    if (p.startsWith("::") || /^:(before|after)$/.test(p)) return false;
    if (/^:(is|where)\(/.test(p)) return couldMatch(n, p.slice(p.indexOf("(") + 1, -1));
    if (p[0] === ":") return p !== ":root" || n.tag === "html";
    if (p[0] === "[") return p.slice(1).match(/^[\w-]+/)?.[0].toLowerCase() in n.attrs;
    return p === "*" || (p[0] === "." ? classes.includes(p.slice(1)) : p[0] === "#" ? n.attrs.id === p.slice(1) : n.tag === p.toLowerCase());
  }));
}

/** Shapes and path data of the drawings of a page, without icons, charts and labelled diagrams. */
export function sketch(all) {
  let shapes = 0, data = 0, line = 1;
  const count = (nodes, at) => { let n = 0; for (const x of nodes) if (SHAPE.test(x.tag)) { n++; data += (x.attrs.d || x.attrs.points || "").length; } if (n && !shapes) line = at; shapes += n; };
  for (const n of all) {
    if (n.tag === "img" && /^data:image\/svg/i.test(n.attrs.src || "")) {
      let src = n.attrs.src.slice(n.attrs.src.indexOf(",") + 1);
      try { src = /;base64,/i.test(n.attrs.src) ? Buffer.from(src, "base64").toString("utf8") : decodeURIComponent(src); } catch { /* as it is */ }
      count(walk(parseHtml(src)), n.line);
    }
    if (n.tag !== "svg" || up(n.parent, (x) => x.tag === "svg")) continue;
    const inside = [...walk(n)], box = (n.attrs.viewbox || "").trim().split(/[\s,]+/).map(Number), wide = parseFloat(n.attrs.width) || 0;
    if (up(n.parent, (x) => /^(a|button|li|nav|label|summary)$/.test(x.tag)) || (wide && wide <= 64) || (box.length === 4 && Math.max(box[2], box[3]) <= 64)) continue;
    const labels = inside.filter((x) => x.tag === "text").length;
    if ((labels > 1 && labels * 4 >= inside.filter((x) => SHAPE.test(x.tag)).length) || /chart|graph|spark|plot|diagram|logo|icon/i.test(n.cls + " " + (n.attrs.id || ""))) continue;
    count(inside, n.line);
  }
  return { shapes, data, line };
}
function resolve(v, tokens) { for (let i = 0; i < 6 && /var\(/.test(v); i++) v = v.replace(/var\(\s*(--[\w-]+)\s*(?:,((?:[^()]|\([^()]*\))*))?\)/g, (_, n, fb) => tokens[n] ?? fb ?? ""); return v; }
