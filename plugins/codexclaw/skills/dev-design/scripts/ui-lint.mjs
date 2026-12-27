#!/usr/bin/env node
// ui-lint.mjs — executable checks for the dev-design ban list. Zero dependencies (Node 22+).
//
//   node ui-lint.mjs <file|dir|url>... [--app] [--render] [--json]
//
// --app adds the color rules of working screens. A page with role="grid", role="treegrid" or
// data-density="compact|tool" gets them without it.
// Static mode reads .html .htm .css .jsx .tsx .vue .svelte text and the HTML a URL serves.
// --render also opens .html files and URLs in a browser: through playwright-core when it can be
// imported, otherwise an installed Chrome, Edge or Chromium. What could not be rendered is printed
// as NOT_RUN and the exit code is 3. Finding ids are rules in ../references.
// Exit: 0 clean, 1 any FAIL, 2 WARN only, 3 could not run.

import { createServer } from "node:http";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, extname, resolve, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parseCss, inlineStyleRules, colorIn, isChromatic, hue, lineAt, emit, parseColor, contrast, keyframesIn } from "./lint-core.mjs";
import { launchInstalled } from "./browser.mjs";
import { adopt, cssRules, linkedCss, lintSourceStructure, lintStructure, snapshot, textOf } from "./page-model.mjs";

const EXT = new Set([".html", ".htm", ".css", ".jsx", ".tsx", ".vue", ".svelte"]);
const BUTTONISH = /(^|[\s>+~,(])(button|\.btn[\w-]*|\.button[\w-]*|\.cta[\w-]*|\[role=["']?button["']?\]|input\[type=["']?(submit|button)["']?\]|a\.(btn|button|cta)[\w-]*)(?=$|[\s.:#[>+~,)])/i;
const CARDISH = /\.(card|panel|tile|callout|note|alert|notice|box|feature)[\w-]*/i;
const SIDE_EXEMPT = /(^|[\s>+~,])(hr|td|th|tr|thead|tbody|table|caption)\b|:focus|:focus-visible|:focus-within|\[role=["']?tab["']?\]|\.tab\b|\.tabs?[\w-]*|::?(selection|marker|placeholder|-webkit-scrollbar)|\bcaret\b|\.gutter|\[data-gutter\]|\.divider|\.separator|\.rule\b/i;
const SEMANTIC_TOKEN = /(success|error|danger|warn|warning|info|ok|critical|positive|negative|chart|series|data|focus|ring|link|status|syntax|code|diff|added|removed|insert|delete|ins|del)/i;
const TOOL_MARK = /role=["'](grid|treegrid)["']|data-density=["'](compact|tool)["']/i; // a working screen
const TW_HUES = "red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

export function walkFiles(p, out) {
  const st = statSync(p);
  if (st.isDirectory()) {
    for (const n of readdirSync(p)) if (!n.startsWith(".") && n !== "node_modules") walkFiles(join(p, n), out);
  } else if (EXT.has(extname(p).toLowerCase())) out.push(p);
}

function px(v) {
  if (!v) return 0;
  const m = String(v).match(/(-?\d*\.?\d+)(px|rem|em)?/);
  if (!m) return /thin/.test(v) ? 1 : /medium/.test(v) ? 3 : /thick/.test(v) ? 5 : 0;
  const n = parseFloat(m[1]);
  return m[2] === "rem" || m[2] === "em" ? n * 16 : n;
}

/** Resolve per-side border width and color from a rule's declarations. */
function sides(d, tokens) {
  const S = { top: { w: 0, c: null }, right: { w: 0, c: null }, bottom: { w: 0, c: null }, left: { w: 0, c: null } };
  const apply = (side, val) => { if (val == null) return; if (/none|hidden/.test(val) && !/\d/.test(val)) { S[side].w = 0; return; } const w = px(val); if (/\d|thin|medium|thick/.test(val)) S[side].w = w; const c = colorIn(val, tokens); if (c) S[side].c = c; };
  if (d.border) for (const s of Object.keys(S)) apply(s, d.border);
  if (d["border-width"]) {
    const p = d["border-width"].split(/\s+/).map(px);
    const [t, r = t, b = t, l = r] = p; S.top.w = t; S.right.w = r; S.bottom.w = b; S.left.w = l;
  }
  if (d["border-color"]) { const c = colorIn(d["border-color"], tokens); if (c) for (const s of Object.keys(S)) S[s].c = c; }
  const logical = { "inline-start": "left", "inline-end": "right", "block-start": "top", "block-end": "bottom" };
  for (const s of [...Object.keys(S), ...Object.keys(logical)]) {
    const side = logical[s] || s;
    apply(side, d[`border-${s}`]);
    if (d[`border-${s}-width`]) S[side].w = px(d[`border-${s}-width`]);
    if (d[`border-${s}-color`]) { const c = colorIn(d[`border-${s}-color`], tokens); if (c) S[side].c = c; }
  }
  if (d["border-inline"]) { apply("left", d["border-inline"]); apply("right", d["border-inline"]); }
  return S;
}

function oklch(c) {
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const r = lin(c.r), g = lin(c.g), b = lin(c.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), q = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * q, A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * q, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * q;
  return { L, C: Math.hypot(A, B), H: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 };
}
function colorKey(c) { return c ? `${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)}` : ""; }

/** linked: stylesheets the page loads, as {file, text}. They give context and are not linted here.
 *  null: they could not be read, so the checks that depend on style are left to the render.
 *  app: a working screen, where controls are neutral. On other pages color may cover areas and actions. */
export function lintStatic(file, text, linked = [], { app = false } = {}) {
  const findings = [];
  const add = (level, id, line, message) => findings.push({ level, id, file, line, message });
  const ext = extname(file).toLowerCase();
  const isMarkup = ext !== ".css";
  const isTool = app || TOOL_MARK.test(text);
  // collect css
  let rules = [];
  if (ext === ".css") rules = parseCss(text, 0, text);
  else {
    const re = /<style[^>]*>([\s\S]*?)<\/style>/gi; let m;
    while ((m = re.exec(text))) rules.push(...parseCss(m[1], m.index + m[0].indexOf(m[1]), text));
    rules.push(...inlineStyleRules(text));
  }
  const tokens = {};
  for (const r of rules) for (const [k, v] of Object.entries(r.decls)) if (k.startsWith("--") && /(:root|html|body|\[data-theme|\.light|\.dark|^\s*$)/.test(r.selector) && !(k in tokens)) tokens[k] = v;
  const optIn = /brand-primary\s*:/i.test(text) || /data-brand-primary/i.test(text);
  const buttonHues = new Map();

  for (const r of rules) {
    const sel = r.selector, d = r.decls;
    // FE-SIDE-ACCENT-01: single-side edges on boxes
    if (!SIDE_EXEMPT.test(sel)) {
      const S = sides(d, tokens);
      const names = ["top", "right", "bottom", "left"];
      for (const s of names) {
        const me = S[s], others = names.filter((o) => o !== s).map((o) => S[o]);
        const maxOther = Math.max(...others.map((o) => o.w));
        const vertical = s === "left" || s === "right";
        const thicker = me.w >= 2 && maxOther < me.w / 2 + 0.01 && maxOther <= me.w - 1;
        const colorOnly = me.w >= 1 && others.every((o) => o.w === me.w) && isChromatic(me.c) && others.every((o) => !o.c || colorKey(o.c) !== colorKey(me.c));
        const rounded = px(d["border-radius"]) > 0 || /pill|chip|card/.test(sel);
        const boxy = vertical || rounded || isChromatic(me.c) && me.w >= 3 && (d.background || d["background-color"] || d.padding);
        if ((thicker && boxy && (vertical || me.w >= 3)) || colorOnly) {
          add("WARN", "FE-SIDE-ACCENT-01", r.line, `one-sided ${colorOnly ? "color-only " : ""}${s} edge (${me.w}px${me.c ? ", " + (isChromatic(me.c) ? "chromatic" : "neutral") : ""}) on \`${sel.slice(0, 60)}\`; use a full perimeter or a neutral surface step`);
          break;
        }
      }
      const sh = d["box-shadow"] || "";
      const insetM = sh.match(/inset\s+(-?\d+(?:\.\d+)?)(?:px)?\s+(-?\d+(?:\.\d+)?)(?:px)?\s+0(?:px)?\b/);
      if (insetM && ((Math.abs(+insetM[1]) >= 2 && +insetM[2] === 0) || (Math.abs(+insetM[2]) >= 3 && +insetM[1] === 0 && px(d["border-radius"]) > 0)))
        add("WARN", "FE-SIDE-ACCENT-01", r.line, `one-sided inset box-shadow rail on \`${sel.slice(0, 60)}\``);
      if (/::?(before|after)/.test(sel) && /absolute|fixed/.test(d.position || "")) {
        const w = px(d.width), h = px(d.height);
        const bg = colorIn(d.background || d["background-color"] || "", tokens) || (/gradient/.test(d.background || "") ? { r: 1, g: 0, b: 0, a: 1 } : null);
        const tall = /100%|^0$/.test(d.height || "") || (d.top != null && d.bottom != null);
        const wide = /100%/.test(d.width || "") || (d.left != null && d.right != null);
        if (bg && ((w >= 2 && w <= 8 && tall) || (h >= 2 && h <= 8 && wide && px(d["border-radius"]) === 0 && /card|callout|note|pill|chip|panel|tile/.test(sel))))
          add("WARN", "FE-SIDE-ACCENT-01", r.line, `positioned pseudo-element rail on \`${sel.slice(0, 60)}\``);
      }
    }
    // FE-COLOR-RESTRAINT-01: chromatic fills on buttons
    const fill = d["background-color"] || d.background || "";
    if (BUTTONISH.test(sel) && !/:(disabled|focus|focus-visible)/.test(sel)) {
      const c = colorIn(fill, tokens);
      const grad = /gradient/.test(fill);
      if (isChromatic(c)) {
        const fam = Math.round(hue(c) / 40) % 9;
        if (!buttonHues.has(fam)) buttonHues.set(fam, r);
        if (isTool && !optIn) add("FAIL", "FE-COLOR-RESTRAINT-01", r.line, `chromatic button fill on \`${sel.slice(0, 60)}\`; primary is ink, others neutral (opt in with a /* brand-primary: <reason> */ comment or data-brand-primary when the brief names a brand-colored action or the design record gives the color one meaning)`);
      }
      if (grad) add("WARN", "FE-GRADIENT-02", r.line, `gradient fill on button-like \`${sel.slice(0, 60)}\``);
      const lab = colorIn(d.color || "", tokens);
      if (isTool && isChromatic(lab) && !optIn && !/link/.test(sel)) add("WARN", "FE-COLOR-RESTRAINT-01", r.line, `chromatic label color on button-like \`${sel.slice(0, 60)}\``);
    } else if (CARDISH.test(sel) && /gradient/.test(fill) && !/radial-gradient\([^)]*transparent/.test(fill)) {
      add("WARN", "FE-GRADIENT-02", r.line, `gradient fill on opaque functional surface \`${sel.slice(0, 60)}\``);
    }
    // FE-GRADIENT-TEXT-01
    if (/text/.test(d["background-clip"] || "") || /text/.test(d["-webkit-background-clip"] || ""))
      add("WARN", "FE-GRADIENT-TEXT-01", r.line, `gradient text (background-clip: text) on \`${sel.slice(0, 60)}\``);
    // FE-AI-TELL-01 (motion.md: never transition all)
    if (/(^|,|\s)all(\s|$|,)/.test(d.transition || "") || /^all$/.test((d["transition-property"] || "").trim()))
      add("WARN", "FE-AI-TELL-01", r.line, `\`transition: all\` on \`${sel.slice(0, 60)}\`; enumerate properties`);
    // FE-SLOP-CONSENSUS-01: orbs / bokeh
    if ((/radial-gradient/.test(fill) && /blur\(\s*([4-9]\d|\d{3,})px/.test(d.filter || "")) || /\.(orb|blob|bokeh)[\w-]*/i.test(sel) && /blur|radial-gradient/.test(r.body))
      add("WARN", "FE-SLOP-CONSENSUS-01", r.line, `decorative orb/bokeh blob on \`${sel.slice(0, 60)}\``);
  }
  if (isTool && optIn && buttonHues.size > 1) {
    const second = [...buttonHues.values()][1];
    add("FAIL", "FE-COLOR-RESTRAINT-01", second.line, `${buttonHues.size} hue families on buttons; a brand-primary opt-in allows exactly one`);
  }
  // accent family budget in tokens
  const fams = new Map();
  for (const [k, v] of Object.entries(tokens)) {
    if (SEMANTIC_TOKEN.test(k)) continue;
    const c = colorIn(v, tokens);
    if (isChromatic(c)) { const f = Math.round(hue(c) / 40) % 9; if (!fams.has(f)) fams.set(f, k); }
  }
  if (isTool && fams.size > 1) add("WARN", "FE-COLOR-RESTRAINT-01", 1, `${fams.size} non-semantic accent hue families in tokens (${[...fams.values()].join(", ")}); budget is one`);

  // FE-NEUTRAL-RAMP-01: warm (stone/greige) neutrals in a work tool
  if (isTool) {
    const warm = [];
    for (const [k, v] of Object.entries(tokens)) {
      const c = colorIn(v, tokens); if (!c || isChromatic(c)) continue;
      const o = oklch(c); if (o.C > 0.003 && o.H >= 40 && o.H <= 120 && o.L > 0.6) warm.push(`${k} ${String(v).trim()}`);
    }
    if (warm.length) add("WARN", "FE-NEUTRAL-RAMP-01", 1, `warm-tinted neutrals in a work tool (${warm.slice(0, 4).join(", ")}); use achromatic or cool grays`);
  }

  if (isMarkup) {
    const tag = (re, cb) => { let m; while ((m = re.exec(text))) cb(m); };
    // Tailwind / class tokens
    tag(/class(?:Name)?\s*=\s*["'`]([^"'`]+)["'`]/g, (m) => {
      const cls = m[1].split(/\s+/), line = lineAt(text, m.index);
      const before = text.slice(Math.max(0, text.lastIndexOf("<", m.index)), m.index);
      const elTag = (before.match(/<([a-zA-Z][\w-]*)/) || [])[1]?.toLowerCase() || "";
      const isTab = /role=["']tab/.test(before) || cls.some((c) => /^tab/.test(c));
      const side = cls.find((c) => /^border-(l|r|s|e)-(\d+|\[\d+px\])$/.test(c) && parseInt(c.match(/\d+/)[0]) >= 2);
      const sideTop = cls.find((c) => /^border-t-(\d+|\[\d+px\])$/.test(c) && parseInt(c.match(/\d+/)[0]) >= 3) && cls.some((c) => /^rounded/.test(c));
      if ((side || sideTop) && !isTab && !/^(td|th|tr|hr|table)$/.test(elTag)) add("WARN", "FE-SIDE-ACCENT-01", line, `one-sided border utility \`${side || "border-t-*"}\` on <${elTag}>`);
      const btn = elTag === "button" || cls.some((c) => /^(btn|button|cta)/.test(c)) || /role=["']button/.test(before);
      const hueBg = cls.find((c) => new RegExp(`^(hover:)?bg-(${TW_HUES})-\\d{2,3}$`).test(c));
      if (isTool && btn && hueBg && !hueBg.startsWith("hover:") && !optIn) add("FAIL", "FE-COLOR-RESTRAINT-01", line, `chromatic button fill \`${hueBg}\` on <${elTag}>`);
      if (btn && cls.some((c) => /^bg-gradient-|^bg-linear-/.test(c))) add("WARN", "FE-GRADIENT-02", line, `gradient fill utility on button <${elTag}>`);
      if (cls.includes("bg-clip-text")) add("WARN", "FE-GRADIENT-TEXT-01", line, "gradient text utility `bg-clip-text`");
      if (cls.includes("transition-all")) add("WARN", "FE-AI-TELL-01", line, "`transition-all` utility; enumerate properties");
    });
    // emoji as icons inside controls and headings
    const EMO = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u; // ©, ↗ and ✓ are text
    tag(/<(button|a|h[1-6]|li|nav|label)\b[^>]*>([\s\S]{0,200}?)<\/\1>/gi, (m) => {
      const inner = m[2].replace(/<[^>]+>/g, "").trim();
      if (EMO.test(inner)) add("WARN", "FE-AI-TELL-01", lineAt(text, m.index), `emoji used as an icon in <${m[1].toLowerCase()}>: "${inner.slice(0, 40)}"`);
    });
    // nested cards
    const open = [];
    tag(/<(\/?)([a-zA-Z][\w-]*)\b([^>]*?)(\/?)>/g, (m) => {
      if (/^(br|img|input|meta|link|hr|source|path|circle|rect|line|use)$/i.test(m[2]) || m[4]) return;
      if (m[1]) { const i = open.map((o) => o.tag).lastIndexOf(m[2].toLowerCase()); if (i >= 0) open.splice(i); return; }
      const card = /class(?:Name)?\s*=\s*["'][^"']*\bcard\b/.test(m[3]);
      if (card && open.some((o) => o.card)) add("WARN", "FE-SLOP-CONSENSUS-01", lineAt(text, m.index), "card nested inside a card");
      open.push({ tag: m[2].toLowerCase(), card });
    });
  }
  if (isMarkup && linked) lintSourceStructure(text, ext, rules, cssRules(linked), add);
  scrollChecks(text, rules, isMarkup, add);
  const tells = new Set(findings.filter((f) => f.level !== "INFO").map((f) => f.id + f.message.slice(0, 18)));
  if (tells.size >= 3) add("INFO", "FE-SLOP-CONSENSUS-01", 1, `${tells.size} distinct tells in one file; if three or more have no reason in the direction, send it back to critique`);
  return findings;
}

// FE-SCROLL-* (scroll-interaction.md). Advisory by design: only objective breakage is FAIL
// (a timeline reset by declaration order here; content that never becomes visible in --render).
// Snap, smooth scroll, pinning and guards are craft choices and report INFO/WARN.
const LAYOUT_PROPS = /(^|[;{\s])(height|width|top|left|right|bottom|margin[\w-]*|padding[\w-]*|font-size|box-shadow|background-position)\s*:/;
function scrollChecks(text, rules, isMarkup, add) {
  const css = isMarkup ? [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n") : text;
  const kf = keyframesIn(css);
  const reduceKills = /prefers-reduced-motion\s*:\s*reduce\s*\)\s*\{[\s\S]{0,600}?(animation(-name)?\s*:\s*none|animation-timeline\s*:\s*none)/i.test(css);
  const inNoPref = (r) => r.at.some((a) => /prefers-reduced-motion\s*:\s*no-preference/i.test(a));
  const timed = rules.filter((r) => r.decls["animation-timeline"] && !/^(auto|none)$/i.test(r.decls["animation-timeline"].trim()));
  const timedSel = new Set(timed.map((r) => r.selector.trim()));
  let usesView = false;
  for (const r of timed) {
    const sel = r.selector.slice(0, 60), tl = r.decls["animation-timeline"];
    if (/view\(|--/.test(tl)) usesView = true;
    if (/^0(\.0+)?$/.test((r.decls.opacity || "").trim()) || /hidden/.test(r.decls.visibility || ""))
      add("WARN", "FE-SCROLL-BASE-01", r.line, `\`${sel}\` hides its base state (opacity 0 / visibility hidden) next to a scroll timeline; put hidden values only in the \`from\` keyframe`);
    const sh = r.body.search(/(^|[;\s])animation\s*:/), lh = r.body.search(/animation-timeline\s*:/);
    if (sh >= 0 && lh >= 0 && lh < sh)
      add("FAIL", "FE-SCROLL-GUARD-01", r.line, `\`${sel}\` declares animation-timeline before the \`animation\` shorthand, which resets it to auto (runs on the clock)`);
    if (!r.at.some((a) => /@supports[^{]*(animation-timeline|scroll\(|view\()/i.test(a)) && !r.inline)
      add("INFO", "FE-SCROLL-GUARD-01", r.line, `scroll timeline on \`${sel}\` outside @supports (animation-timeline: ...); old browsers run the shorthand once at load`);
    const state = /progress|shadow|stuck|header|scroll-?hint/i.test(r.selector);
    if (!state && !inNoPref(r) && !reduceKills)
      add("INFO", "FE-SCROLL-GUARD-01", r.line, `scroll animation on \`${sel}\` not inside @media (prefers-reduced-motion: no-preference); duration overrides do not stop scroll timelines`);
    if (/view\(/.test(tl) && /^\s*-?\d/.test(r.decls["animation-range"] || ""))
      add("INFO", "FE-SCROLL-GUARD-01", r.line, `bare percentage animation-range on a view() timeline (\`${r.decls["animation-range"]}\`); write range names (entry/cover/contain)`);
    const names = (r.decls["animation-name"] || r.decls.animation || "").split(/[\s,]+/).filter((n) => kf[n]);
    for (const n of names) if (LAYOUT_PROPS.test(kf[n]))
      add("INFO", "FE-SCROLL-PERF-01", r.line, `scroll-linked keyframes \`${n}\` animate layout/paint properties; use transform/opacity/clip-path`);
  }
  for (const r of rules) {
    const sel = r.selector.trim();
    if (timedSel.has(sel) && !r.decls["animation-timeline"] && (/^0(\.0+)?$/.test((r.decls.opacity || "").trim()) || /hidden/.test(r.decls.visibility || "")))
      add("WARN", "FE-SCROLL-BASE-01", r.line, `\`${sel.slice(0, 60)}\` is hidden in its base rule and only revealed by a scroll timeline; print, reduced motion and unsupported browsers will never show it`);
    const hiddenX = (r.decls["overflow-x"] || "").trim() === "hidden" || (r.decls.overflow || "").trim().split(/\s+/)[0] === "hidden";
    if (usesView && hiddenX && /(^|,|\s)(html|body|main|:root|\.(wrapper|page|site|app|container|layout)[\w-]*)\s*$/i.test(sel))
      add("WARN", "FE-SCROLL-GUARD-01", r.line, `\`overflow: hidden\` on \`${sel.slice(0, 40)}\` becomes the scroller of every view() inside it and freezes them; use overflow-x: clip`);
    const snap = (r.decls["scroll-snap-type"] || "").toLowerCase();
    if (/(y|block|both)\s+mandatory/.test(snap) && /(^|,|\s)(html|body|:root|main)\s*$/i.test(sel))
      add("INFO", "FE-SCROLL-NATIVE-01", r.line, `page-level \`scroll-snap-type: ${snap}\` on \`${sel}\` is a deliberate choice; fine for decks and stories, consider proximity for reading pages`);
    if (/smooth/i.test(r.decls["scroll-behavior"] || "") && !inNoPref(r))
      add("INFO", "FE-SCROLL-NATIVE-01", r.line, `\`scroll-behavior: smooth\` on \`${sel.slice(0, 40)}\` outside @media (prefers-reduced-motion: no-preference)`);
  }
  // sticky/fixed header + in-page anchors without an offset
  const stickyHeader = rules.some((r) => /sticky|fixed/.test(r.decls.position || "") && /(^|[\s,.#])(header|nav|topbar|top-bar|site-header|navbar)\b/i.test(r.selector));
  const anchors = isMarkup && /href=["']#[\w-]+/.test(text);
  const offset = rules.some((r) => r.decls["scroll-padding-top"] || r.decls["scroll-padding"] || r.decls["scroll-padding-block"] || r.decls["scroll-padding-block-start"] || r.decls["scroll-margin-top"] || r.decls["scroll-margin-block-start"] || r.decls["scroll-margin"]) || /scroll-(pt|mt)-/.test(text);
  if (stickyHeader && anchors && !offset)
    add("INFO", "FE-SCROLL-ANCHOR-01", 1, "sticky/fixed header with in-page #anchors but no scroll-padding-top / scroll-margin-top; targets and focus land under the header");
  if (isMarkup) {
    const js = [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
    for (const m of js) {
      const src = m[1], base = m.index + m[0].indexOf(src);
      const at = (i) => lineAt(text, base + i);
      const call = (i) => { const rest = src.slice(i, i + 700); const end = rest.search(/\)\s*;|\)\s*\n\s*(?:\w|\}|$)/); return end > 0 ? rest.slice(0, end + 1) : rest; };
      for (const h of src.matchAll(/addEventListener\(\s*["'](wheel|mousewheel|touchmove|DOMMouseScroll)["']/g)) {
        const c = call(h.index);
        if (/preventDefault/.test(c) || /passive\s*:\s*false/.test(c)) add("WARN", "FE-SCROLL-NATIVE-01", at(h.index), `\`${h[1]}\` listener that cancels native scrolling (scroll hijack)`);
      }
      for (const h of src.matchAll(/addEventListener\(\s*["']scroll["']/g)) {
        const c = call(h.index);
        if (!/passive\s*:\s*true/.test(c)) add("INFO", "FE-SCROLL-PERF-01", at(h.index), "scroll listener without { passive: true }");
        if (/getBoundingClientRect|offsetTop|offsetHeight|scrollHeight/.test(c)) add("WARN", "FE-SCROLL-PERF-01", at(h.index), "layout read inside a scroll listener; use IntersectionObserver, scroll timelines or rAF-batched reads");
      }
      const lib = src.match(/new\s+Lenis\s*\(|ScrollSmoother\.create|new\s+LocomotiveScroll/);
      if (lib && !/prefers-reduced-motion/.test(src)) add("INFO", "FE-SCROLL-NATIVE-01", at(lib.index), `smooth-scroll library (${lib[0].replace(/\s+|\(/g, "")}) without a prefers-reduced-motion branch; fine when it serves the concept, add the reduced-motion branch`);
      else if (lib) add("INFO", "FE-SCROLL-NATIVE-01", at(lib.index), "smooth-scroll library present: verify anchors, keyboard scrolling and nested scrollers");
    }
  }
}

/** Playwright when the project has it, otherwise a browser installed on this machine. */
async function openBrowser() {
  for (const t of ["playwright-core", "playwright", process.env.PLAYWRIGHT_CORE_PATH].filter(Boolean)) {
    let chromium;
    try { const m = await import(/^([a-zA-Z]:[\\/]|\/)/.test(t) ? pathToFileURL(t).href : t); chromium = (m.default || m).chromium || m.chromium; } catch { continue; }
    for (const opts of [{ channel: "chrome" }, {}]) try { const browser = await chromium.launch(opts); return { browser, name: "Chrome/" + browser.version() + " through Playwright" }; } catch {}
  }
  return launchInstalled();
}

const MIME = { ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".mjs": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff", ".mp4": "video/mp4", ".webm": "video/webm" };
/** Serve one folder on 127.0.0.1, for built pages that load "/assets/..." or script modules. */
async function serveFolder(root) {
  const base = resolve(root);
  const server = createServer((req, res) => {
    let path; try { path = resolve(base, "." + decodeURIComponent(new URL(req.url, "http://x").pathname)); } catch { res.writeHead(400).end(); return; }
    if (path !== base && !path.startsWith(base + sep)) { res.writeHead(403).end(); return; }
    try { if (statSync(path).isDirectory()) path = join(path, "index.html"); const body = readFileSync(path); res.writeHead(200, { "content-type": MIME[extname(path).toLowerCase()] || "application/octet-stream" }).end(body); }
    catch { res.writeHead(404).end(); }
  });
  await new Promise((ok, no) => { server.once("error", no); server.listen(0, "127.0.0.1", ok); });
  return { url: (file) => "http://127.0.0.1:" + server.address().port + "/" + relative(base, resolve(file)).split(sep).map(encodeURIComponent).join("/"), close: () => { server.closeAllConnections(); server.close(); } };
}
/** The folder that "/..." links of a page start from: the closest one that holds the first linked file. */
function webRoot(file, html, top = dirname(file)) {
  const ref = (html.match(/\s(?:src|href)\s*=\s*["']?\/([^/"'\s>?#][^"'\s>?#]*)/i) || [])[1];
  for (let d = dirname(file); ref; d = dirname(d)) { if (existsSync(join(d, ref))) return d; if (resolve(d) === resolve(top) || d === dirname(d)) break; }
  return top;
}
const needsServer = (html) => /<(?:script|link|img)\b[^>]*\s(?:src|href)\s*=\s*["']?\/(?!\/)|<script\b[^>]*type\s*=\s*["']?module["']?[^>]*\ssrc/i.test(html);

/** Runs in the page. Returns raw issues; the caller maps them to rule ids. */
function pageProbe(vw) {
  const out = [];
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && +cs.opacity > 0.05; };
  const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const norm = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = "rgba(0,0,0,0)"; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return { r: d[0] / 255, g: d[1] / 255, b: d[2] / 255, a: d[3] / 255 }; };
  const chrom = (c) => c.a > 0.15 && Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) > 0.12;
  const desc = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
  const responsive = !!document.querySelector('meta[name="viewport"][content*="width=device-width"]');
  const sw = document.documentElement.scrollWidth;
  const rows = [...document.querySelectorAll("tbody tr, [role=row]")].filter(vis).map((r) => r.getBoundingClientRect().height).sort((a, b) => a - b);
  if (vw >= 1024 && rows.length >= 5) { const med = rows[Math.floor(rows.length / 2)]; if (med > 44) out.push({ kind: "density", msg: `median table row ${Math.round(med)}px > 44px for a work tool (FE-DENSITY-01: 32-40px, one line)` }); }
  if (sw > innerWidth + 8) out.push({ kind: responsive ? "overflow" : "overflowWarn", msg: `horizontal overflow ${sw}px > ${innerWidth}px${responsive ? "" : " (no responsive viewport meta; desktop-only page)"}` });
  const inView = (r) => r.bottom > 0 && r.right > 0 && r.left < innerWidth && r.top < innerHeight * 3 && r.width > 2 && r.height > 2;
  const all = [...document.querySelectorAll("body *")].filter(vis).slice(0, 5000);
  const textEls = all.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1));
  const small = textEls.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 12 && inView(e.getBoundingClientRect()) && !e.closest("sup,sub,small,code,kbd,[aria-hidden=true]"));
  if (small.length) out.push({ kind: "small", msg: `${small.length} text elements under 12px, e.g. ${desc(small[0])} "${small[0].textContent.trim().slice(0, 30)}"` });
  const boxes = textEls.map((e) => ({ e, r: e.getBoundingClientRect() })).filter((b) => inView(b.r) && b.r.top < innerHeight && !b.e.closest("[aria-hidden=true],.sr-only,.visually-hidden,.skip-link,[class*=skip]")).slice(0, 400);
  let overlaps = 0, ex = "";
  for (let i = 0; i < boxes.length && overlaps < 5; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (w > 4 && h > 4 && w * h > 0.2 * Math.min(a.r.width * a.r.height, b.r.width * b.r.height)) {
      const cx = Math.max(a.r.left, b.r.left) + w / 2, cy = Math.max(a.r.top, b.r.top) + h / 2;
      const hit = document.elementFromPoint(cx, cy);
      if (hit && (a.e.contains(hit) || b.e.contains(hit) || hit.contains(a.e) || hit.contains(b.e))) { overlaps++; ex = ex || `${desc(a.e)} / ${desc(b.e)}`; }
    }
  }
  if (overlaps) out.push({ kind: "overlap", msg: `${overlaps} overlapping text boxes, e.g. ${ex}` });
  for (const el of all) {
    if (el.closest("table,hr,[role=tab],[role=tablist],[data-gutter]") || /^(TD|TH|HR|TR)$/.test(el.tagName)) continue;
    const r = el.getBoundingClientRect(); if (r.height < 18 || r.width < 40) continue;
    const cs = getComputedStyle(el);
    const W = ["Top", "Right", "Bottom", "Left"].map((s) => parseFloat(cs["border" + s + "Width"]) || 0);
    const C = ["Top", "Right", "Bottom", "Left"].map((s) => norm(cs["border" + s + "Color"]));
    for (let i = 0; i < 4; i++) {
      const others = [0, 1, 2, 3].filter((k) => k !== i), maxO = Math.max(...others.map((k) => W[k]));
      const vertical = i === 1 || i === 3, rounded = parseFloat(cs.borderTopLeftRadius) > 0;
      const thick = W[i] >= 2 && maxO <= W[i] / 2 && (vertical ? r.height < 400 : rounded && W[i] >= 3);
      const colorOnly = W[i] >= 1 && others.every((k) => W[k] === W[i]) && chrom(C[i]) && others.every((k) => !chrom(C[k]));
      if ((thick && C[i].a > 0.2) || colorOnly) { out.push({ kind: "side", msg: `${["top", "right", "bottom", "left"][i]} edge ${W[i]}px on ${desc(el)}` }); break; }
    }
    const ins = (cs.boxShadow || "").match(/inset\s+(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s+0px/) || (cs.boxShadow || "").match(/rgba?\([^)]*\)\s+(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s+0px\s+0px\s+inset/);
    if (ins && Math.abs(+ins[1]) >= 2 && +ins[2] === 0) out.push({ kind: "side", msg: `inset shadow rail ${Math.abs(+ins[1])}px on ${desc(el)}` });
    for (const ps of ["::before", "::after"]) {
      const p = getComputedStyle(el, ps); if (p.content === "none" || p.content === "normal" || p.position !== "absolute") continue;
      const pw = parseFloat(p.width), ph = parseFloat(p.height), bg = norm(p.backgroundColor);
      if (pw >= 2 && pw <= 8 && ph >= r.height * 0.6 && bg.a > 0.3) out.push({ kind: "side", msg: `${ps} rail ${pw}px on ${desc(el)}` });
    }
  }
  const brand = !!document.querySelector("[data-brand-primary]") || /brand-primary\s*:/.test([...document.querySelectorAll("style")].map((s) => s.textContent).join(""));
  const buttons = [...document.querySelectorAll("button,[role=button],input[type=submit],a")].filter(vis).filter((b) => { const cs = getComputedStyle(b); const bg = norm(cs.backgroundColor); const r = b.getBoundingClientRect(); return bg.a > 0.3 && r.height >= 24 && r.height <= 88 && parseFloat(cs.paddingLeft) >= 6; });
  const hues = new Set();
  for (const b of buttons) {
    const bg = norm(getComputedStyle(b).backgroundColor);
    if (chrom(bg)) { hues.add(Math.round((Math.atan2(Math.sqrt(3) * (bg.g - bg.b), 2 * bg.r - bg.g - bg.b) * 180 / Math.PI + 360) % 360 / 40)); if (!brand && !b.closest("[data-brand-primary]")) out.push({ kind: "btnhue", msg: `chromatic fill on ${desc(b)} "${(b.innerText || "").trim().slice(0, 24)}"` }); }
  }
  if (brand && hues.size > 1) out.push({ kind: "btnhue", msg: `${hues.size} hue families on buttons with a brand-primary opt-in` });
  const texty = buttons.filter((b) => (b.innerText || "").trim().length >= 2 && inView(b.getBoundingClientRect()) && b.getBoundingClientRect().top < innerHeight);
  return { out, buttons: texty.slice(0, 12).map((b, i) => { b.setAttribute("data-uilint-btn", String(i)); return i; }) };
}

/** Runs in the page (synchronous, so it also works with JavaScript disabled). Installs
 *  window.__uilint, which finds text that has a layout box but stays invisible (effective opacity
 *  < 0.1 or visibility hidden), groups it into blocks and records what tryReveals() learned. */
function revealKit() {
  const skip = "script,style,noscript,template,[aria-hidden=true],[hidden],dialog:not([open]),details:not([open]) > :not(summary),[role=tooltip],[role=tabpanel],[role=menu],[aria-roledescription=slide],[popover]:not(:popover-open),.sr-only,.visually-hidden,[inert]";
  const control = "a[href],button,summary,input,select,[tabindex],[role=button],[role=menuitem],[aria-haspopup]";
  const navigation = "nav,[role=navigation],[role=menubar]";
  const blocks = [], known = new Map(), state = new Map(), clicked = new Set();
  const hidden = (el) => { let op = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) op *= +getComputedStyle(n).opacity; return op < 0.1 || getComputedStyle(el).visibility === "hidden"; };
  const rendered = (el) => el.getClientRects().length > 0;
  const hiddenTexts = () => [...document.querySelectorAll("body *")].filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1) && !el.closest(skip) && rendered(el) && hidden(el));
  const desc = (el) => el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + (typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).slice(0, 2).join(".") : "");
  /** The control a reader would hover or focus to open this block. */
  const openerOf = (root) => {
    if (root.matches('a[href^="#"]')) return null; // skip link: only its own focus shows it
    const nav = root.closest(navigation);
    for (let up = root.parentElement, depth = 0; up && up !== document.body && depth < 3; up = up.parentElement, depth++) {
      if (up.matches(control)) return up;
      const near = [...up.children].filter((c) => !c.contains(root) && rendered(c) && !hidden(c));
      const hit = near.map((c) => (c.matches(control) ? c : c.querySelector(control))).filter((c) => c && !hidden(c)).pop() || (nav && near.pop());
      if (hit) return hit;
    }
    return null;
  };
  /** Closed aria-controls toggles whose panel is, holds or sits inside this block. */
  const togglesOf = (root) => [...document.querySelectorAll("[aria-expanded=false][aria-controls]")].filter((c) => c.getAttribute("aria-controls").split(/\s+/).some((id) => { const p = document.getElementById(id); return p && (p.contains(root) || root.contains(p)); }));
  /** Finish the transitions and finite animations a reveal starts. Scroll timelines stay as they are. */
  const settle = (root) => {
    for (const a of document.getAnimations()) {
      const target = a.effect && a.effect.target;
      const ours = target && root && (root.contains(target) || target.contains(root));
      if (a instanceof CSSTransition || (ours && a.timeline === document.timeline && Number.isFinite(a.effect.getComputedTiming().endTime))) a.finish();
    }
  };
  const within = (b) => hiddenTexts().filter((el) => b.root.contains(el));
  // A link that opens a panel must not leave the page.
  window.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("a[href],[type=submit],form button:not([type])")) e.preventDefault(); });
  window.__uilint = {
    /** New hidden blocks (inside an opened one when given) and the ways to try each. */
    collect(parent, js) {
      const scope = parent === null ? document.body : blocks[parent].root;
      const found = new Map();
      for (const el of hiddenTexts()) {
        if (!scope.contains(el) || state.get(el) === "pass") continue;
        let root = el;
        while (root.parentElement && root.parentElement !== document.body && hidden(root.parentElement)) root = root.parentElement;
        if (parent !== null && root.contains(scope)) continue;
        found.set(root, [...(found.get(root) || []), el]);
      }
      return [...found].map(([root, texts]) => {
        if (!known.has(root)) { known.set(root, blocks.length); blocks.push({ root }); }
        const id = known.get(root), toggles = togglesOf(root);
        const self = [root, ...root.querySelectorAll("*")].find((el) => el.matches('a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex]:not([tabindex="-1"])'));
        Object.assign(blocks[id], { texts, opener: openerOf(root), self, toggle: toggles.find((c) => rendered(c) && !hidden(c)) });
        const b = blocks[id];
        // Its toggle exists only at another width, so this width cannot tell whether it opens.
        if (toggles.length && !toggles.some(rendered)) for (const el of texts) state.set(el, state.get(el) || "warn");
        return { id, ways: [b.opener && "hover", b.opener && "focus", self && "self", js && b.toggle && "click"].filter(Boolean) };
      });
    },
    focus(id, way) { const b = blocks[id]; (way === "self" ? b.self : b.opener).focus({ preventScroll: true, focusVisible: true }); },
    /** Center of the control, or null when a real click there would land on something else. */
    point(id, way) {
      const el = way === "click" ? blocks[id].toggle : blocks[id].opener;
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getClientRects()[0];
      if (!r) return null;
      const x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y);
      return way === "click" && !(hit && el.contains(hit)) ? null : { x, y };
    },
    needsClick(id) { return blocks[id].toggle.getAttribute("aria-expanded") !== "true"; },
    noteClick(id) { clicked.add(blocks[id].toggle); },
    domClick(id) { blocks[id].toggle.click(); },
    /** A spot in the shared container that is on no control. "soft" marks blocks that may be a
     *  popup or row actions; ordinary text in the flow is content. null: hovering the control is
     *  what opens the block, or it is a dropdown in a navigation. */
    containerPoint(id) {
      const { root, opener, texts } = blocks[id];
      if (opener.contains(root)) return null;
      let box = opener; while (!box.contains(root)) box = box.parentElement;
      let popup = false;
      for (let n = root; n && n !== box; n = n.parentElement) if (/absolute|fixed/.test(getComputedStyle(n).position)) popup = true;
      if (popup && root.closest(navigation)) return null;
      const r = box.getBoundingClientRect(), own = root.getBoundingClientRect();
      const spots = [[own.left + own.width / 2, own.top + own.height / 2]];
      for (let i = 1; i < 16; i++) for (let j = 1; j < 8; j++) spots.push([r.left + r.width * i / 16, r.top + r.height * j / 8]);
      for (const [x, y] of spots) {
        if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue;
        const hit = document.elementFromPoint(x, y);
        if (!hit || !box.contains(hit)) continue;
        const c = hit.closest(control);
        if (opener.contains(hit) || (c && c !== box && box.contains(c) && !root.contains(c))) continue;
        return { x, y, soft: popup || texts.every((el) => el.closest(control)) };
      }
      return null;
    },
    /** How many texts of the block are visible now. */
    shown(id) { settle(blocks[id].root); return blocks[id].texts.filter((el) => rendered(el) && !hidden(el)).length; },
    mark(id, verdict) {
      settle(blocks[id].root);
      for (const el of blocks[id].texts) if (rendered(el) && !hidden(el) && state.get(el) !== "pass") state.set(el, verdict);
      return within(blocks[id]).length;
    },
    left(id) { return blocks[id].texts.filter((el) => state.get(el) !== "pass").length; },
    uncheck(id) { for (const el of blocks[id].texts) if (!state.has(el)) state.set(el, "unchecked"); },
    reset() {
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
      for (const c of clicked) if (c.getAttribute("aria-expanded") === "true") c.click();
      clicked.clear();
      settle(null);
    },
    report() {
      const groups = {};
      for (const el of hiddenTexts()) {
        const kind = state.get(el) || "fail";
        const g = groups[kind] || (groups[kind] = { count: 0, ex: desc(el) + ' "' + el.textContent.trim().slice(0, 40) + '"' });
        g.count++;
      }
      return groups;
    },
  };
}

const REVEAL_CAP = 60;

/** Try to open each hidden block the way a reader could: hover or focus the control next to it,
 *  focus the block itself, or (with JavaScript on) click its aria-controls toggle. Blocks inside
 *  an opened block are tried while it is open. Returns the hidden text by outcome. */
async function tryReveals(page, js) {
  const call = (fn, ...args) => page.evaluate(`window.__uilint.${fn}(${args.map((a) => JSON.stringify(a)).join(",")})`);
  const wait = (ms) => page.waitForTimeout(ms);
  const tried = new Set();
  const act = async ({ id, way }) => {
    if (way === "focus" || way === "self") await call("focus", id, way);
    else {
      if (way === "click" && !(await call("needsClick", id))) return;
      const at = await call("point", id, way);
      if (at) await page.mouse.move(at.x, at.y);
      if (way === "click") { await call("noteClick", id); if (at) await page.mouse.click(at.x, at.y); else await call("domClick", id); }
    }
    await wait(60);
  };
  const restart = async (path) => {
    await page.mouse.move(-10, -10);
    await call("reset");
    await wait(30);
    for (const step of path) await act(step);
  };
  /** Hovering a control proves little when hovering anywhere around it does the same. */
  const hoverVerdict = async (id, path) => {
    await restart(path);
    for (let i = 0; await call("shown", id); i++) { if (i === 6) return "pass"; await wait(100); }
    const at = await call("containerPoint", id);
    if (!at) return "pass";
    await page.mouse.move(at.x, at.y);
    await wait(60);
    return !(await call("shown", id)) ? "pass" : at.soft ? "warn" : "fail";
  };
  const visit = async (found, path, limit) => {
    for (const { id, ways } of found) {
      if (!ways.length) continue;
      if (!tried.has(id) && tried.size >= REVEAL_CAP) { await call("uncheck", id); continue; }
      tried.add(id);
      for (const way of ways) {
        const step = { id, way };
        await restart(path);
        await act(step);
        for (let i = 0; way === "click" && i < 5 && !(await call("shown", id)); i++) await wait(100);
        if (!(await call("shown", id))) continue;
        let verdict = way === "hover" ? await hoverVerdict(id, path) : "pass";
        if (verdict === "fail") continue;
        if (limit === "warn") verdict = "warn";
        if (way === "hover") { await restart(path); await act(step); }
        if (await call("mark", id, verdict)) {
          await wait(300); // items that appear one after another
          await call("mark", id, verdict);
          await visit(await call("collect", id, js), [...path, step], verdict);
        }
        if (!(await call("left", id))) break;
      }
    }
  };
  await page.evaluate(`(${revealKit.toString()})()`);
  try {
    await visit(await call("collect", null, js), [], "pass");
    await restart([]);
    return { stopped: "", groups: await call("report") };
  } catch (e) { return { stopped: String(e.message).split("\n")[0].slice(0, 80), groups: {} }; }
}

function effectiveContrastProbe() {
  const cv = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const norm = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = "rgba(0,0,0,0)"; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  return (sel) => {
    const el = document.querySelector(sel); if (!el) return null;
    const fg = norm(getComputedStyle(el).color); let n = el, bg = null;
    while (n && n.nodeType === 1) { const c = norm(getComputedStyle(n).backgroundColor); if (c[3] > 0.5) { bg = c; break; } n = n.parentElement; }
    bg = bg || [255, 255, 255, 1];
    const L = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const a = L(fg), b = L(bg); return ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
  };
}

const ID = { density: ["WARN", "FE-DENSITY-01"], overflow: ["FAIL", "FE-VISUAL-AUDIT-02"], overflowWarn: ["WARN", "FE-VISUAL-AUDIT-02"], small: ["WARN", "FE-TYPO-FLOOR-01"], overlap: ["WARN", "FE-VISUAL-AUDIT-02"], side: ["WARN", "FE-SIDE-ACCENT-01"], btnhue: ["FAIL", "FE-COLOR-RESTRAINT-01"] };
/** Findings for what the probe saw at one width. Button colors count on working screens only. */
export function probeFindings(out, vw, file, app) {
  const seen = new Set();
  return out.filter((o) => app || o.kind !== "btnhue").filter((o) => { const k = o.kind + o.msg.slice(0, 40); return !seen.has(k) && seen.add(k); })
    .map((o) => ({ level: ID[o.kind][0], id: ID[o.kind][1], file, line: 0, message: `@${vw}px ${o.msg}` }));
}
const PAGE_LIMIT = 90000; // one page, all four passes

async function renderPage(browser, t, url, result, app) {
  const { findings, partial } = result;
  const open = async (page) => { const r = await page.goto(url, { waitUntil: "load", timeout: 30000 }); if (r && r.status() >= 400) throw new Error("the server answered " + r.status()); };
  for (const vw of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width: vw, height: 900 } });
    try {
      await open(page);
      await page.waitForTimeout(800);
      if (vw === 1280) {
        const tree = adopt(await page.evaluate(snapshot));
        if (!textOf(tree)) throw new Error("the page has no visible text; build it or start its server, then pass that folder or URL");
        result.trees.set(t, tree);
        lintStructure(tree, (level, id, line, message) => findings.push({ level, id, file: t, line, message: "@1280px " + message }));
        const unloaded = () => page.evaluate(() => [...document.querySelectorAll('link[rel~="stylesheet"]')].filter((l) => !l.sheet && !l.disabled && matchMedia(l.media || "all").matches).map((l) => l.getAttribute("href")));
        let broken = await unloaded();
        for (let i = 0; broken.length && i < 6; i++) { await page.waitForTimeout(500); broken = await unloaded(); }
        if (broken.length) partial.push(`render ${t}: seen without ${broken.length} stylesheet(s) that did not load, e.g. ${broken[0]}`);
      }
      const { out, buttons } = await page.evaluate(pageProbe, vw);
      findings.push(...probeFindings(out, vw, t, app || TOOL_MARK.test(await page.evaluate("document.documentElement?.outerHTML ?? ''"))));
      if (vw === 1280) for (const i of buttons) {
        const sel = `[data-uilint-btn="${i}"]`;
        try {
          const rest = await page.evaluate(`(${effectiveContrastProbe.toString()})()(${JSON.stringify(sel)})`);
          await page.hover(sel, { timeout: 1500 }); await page.waitForTimeout(350);
          const cr = await page.evaluate(`(${effectiveContrastProbe.toString()})()(${JSON.stringify(sel)})`);
          await page.mouse.move(0, 0);
          if (cr && rest && rest >= 4.5 && cr < 4.5) findings.push({ level: "FAIL", id: "FE-COLOR-CONTRAST-01", file: t, line: 0, message: `@1280px hovered button ${i} label contrast ${cr.toFixed(2)}:1 < 4.5:1 (rest ${rest.toFixed(2)}:1)` });
        } catch {} // a covered button cannot be hovered by a reader either
      }
    } finally { await page.close(); }
  }
  // FE-SCROLL-BASE-01: content must stay readable when motion is reduced and when JS is off.
  for (const [label, opts] of [["reduced motion", { reducedMotion: "reduce" }], ["JavaScript off", { javaScriptEnabled: false }]]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...opts });
    try {
      const page = await ctx.newPage();
      page.setDefaultTimeout(10000);
      await open(page);
      const height = Math.min(await page.evaluate("document.documentElement.scrollHeight"), 40000);
      for (let y = 0; y <= height; y += 700) { await page.mouse.wheel(0, 700); await page.waitForTimeout(40); }
      await page.waitForTimeout(400);
      const { stopped, groups } = await tryReveals(page, opts.javaScriptEnabled !== false);
      const report = (level, group, why) => { if (group) findings.push({ level, id: "FE-SCROLL-BASE-01", file: t, line: 0, message: `@1280px ${label}: ${group.count} text elements ${why}, e.g. ${group.ex}` }); };
      if (stopped) findings.push({ level: "WARN", id: "FE-SCROLL-BASE-01", file: t, line: 0, message: `@1280px ${label}: the hidden text check stopped early (${stopped}); check the page by hand` });
      else {
        report("FAIL", groups.fail, "stay invisible after scrolling the page and trying nearby controls; the base state must be the visible state");
        report("WARN", groups.warn, "appear only when hovering their container, or belong to a toggle that is not rendered at this width; check them by hand");
        report("WARN", groups.unchecked, `were not checked because the page is over the limit of ${REVEAL_CAP} blocks; check them by hand`);
      }
    } catch (e) { partial.push(`hidden text with ${label} on ${t}: ${String(e.message).split("\n")[0].slice(0, 120)}`); }
    await ctx.close();
  }
}

/** Render pages. Returns {findings, partial, trees, name}, or notRun when no browser started.
 *  partial lists what could not be checked; trees maps a target to its rendered element tree. */
export async function lintRender(targets, { pageLimit = PAGE_LIMIT, roots = [], app = false } = {}) {
  const result = { findings: [], partial: [], trees: new Map() };
  if (!targets.length) return result;
  const { browser, name, error } = await openBrowser();
  if (!browser) return { ...result, notRun: error };
  result.name = name;
  const servers = new Map(), queue = [...targets];
  const serve = (folder) => servers.get(folder) || servers.set(folder, serveFolder(folder)).get(folder);
  const next = async () => {
    for (let t; (t = queue.shift()) !== undefined;) {
      const open = [], part = { findings: [], partial: [], trees: result.trees };
      const own = { newContext: async (o) => { const c = await browser.newContext(o); open.push(c); return c; }, newPage: async (o) => { const p = await browser.newPage(o); open.push(p); return p; } };
      let timer;
      try {
        let url = t;
        if (!/^https?:/.test(t)) {
          const html = readFileSync(t, "utf8");
          url = needsServer(html) ? (await serve(webRoot(t, html, roots.find((d) => !relative(d, t).startsWith(".."))))).url(t) : pathToFileURL(resolve(t)).href;
        }
        const work = renderPage(own, t, url, part, app);
        work.catch(() => {});
        await Promise.race([work, new Promise((_, no) => { timer = setTimeout(() => no(new Error("stopped after " + pageLimit / 1000 + "s")), pageLimit); })]);
      } catch (e) {
        part.partial.push(`render ${t}: ${String(e.message).split("\n")[0].slice(0, 160)}`);
        for (const c of open) Promise.resolve(c.close()).catch(() => {});
      } finally { clearTimeout(timer); }
      result.findings.push(...part.findings); result.partial.push(...part.partial);
    }
  };
  try { await Promise.all(Array.from({ length: 4 }, next)); }
  finally {
    for (const s of servers.values()) s.then((x) => x.close(), () => {});
    await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 8000).unref())]);
  }
  return result;
}

/** Drop a rendered finding that repeats a source finding: the source one has the line number. */
export function withoutRepeats(source, rendered) {
  const key = (f) => f.file + f.id + f.message.replace(/^@\d+px /, "").slice(0, 24);
  const known = new Set(source.map(key));
  return rendered.filter((f) => !known.has(key(f)));
}

/** Read targets into {files, urls: [{url, html}]}. Throws when one is missing. */
export async function readTargets(targets) {
  const files = [], urls = [];
  for (const t of targets) {
    if (/^https?:/.test(t)) { const r = await fetch(t, { signal: AbortSignal.timeout(20000) }).catch((e) => { throw new Error(`could not fetch ${t}: ${e.cause?.code || e.message}`); }); if (!r.ok) throw new Error(`could not fetch ${t}: HTTP ${r.status}`); urls.push({ url: t, html: await r.text() }); }
    else if (existsSync(t)) walkFiles(t, files);
    else throw new Error("not found: " + t);
  }
  // A page's own stylesheets belong to it
  for (const f of [...files]) if (/\.html?$/i.test(f)) for (const c of linkedCss(f, readFileSync(f, "utf8"))) { const p = relative(process.cwd(), c.file); if (!/\.min\.css$/.test(p) && !files.some((x) => resolve(x) === c.file)) files.push(p); }
  return { files: files.map((f) => relative(process.cwd(), f) || f), urls };
}

/** Static findings for everything readTargets returned. */
export function lintSources({ files, urls }, options) {
  return [...files.flatMap((f) => { const s = readFileSync(f, "utf8"); return lintStatic(f, s, /\.html?$/i.test(f) ? linkedCss(f, s) : [], options); }), ...urls.flatMap(({ url, html }) => lintStatic(url, html, null, options))];
}

async function main() {
  const args = process.argv.slice(2);
  const json = args.includes("--json"), render = args.includes("--render");
  const targets = args.filter((a) => !a.startsWith("--"));
  if (!targets.length) { process.stderr.write("usage: ui-lint.mjs <file|dir|url>... [--app] [--render] [--json]\n"); process.exit(3); }
  let input;
  try { input = await readTargets(targets); } catch (e) { process.stderr.write(e.message + "\n"); process.exit(3); }
  if (!input.files.length && !input.urls.length) { process.stdout.write("NOT_RUN no page, stylesheet or component found\n"); process.exit(3); }
  const app = args.includes("--app"), findings = lintSources(input, { app }), missed = [];
  if (!render && input.urls.length) missed.push("structure checks on a URL: add --render");
  if (render) {
    const roots = targets.filter((t) => existsSync(t) && statSync(t).isDirectory());
    const r = await lintRender([...input.files.filter((f) => /\.html?$/i.test(f)), ...input.urls.map((u) => u.url)], { roots, app });
    findings.push(...withoutRepeats(findings, r.findings));
    missed.push(...(r.notRun ? ["render " + r.notRun] : r.partial));
  }
  const code = emit(findings, { json, label: "ui-lint", notRun: missed });
  process.exitCode = missed.length ? 3 : code;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) main();
