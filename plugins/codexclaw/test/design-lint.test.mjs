// design-lint.test.mjs — dev-design ui-lint / copy-lint fixtures (static mode).
// Good fixtures and the dev-visualizer assets must produce no FAIL; bad fixtures must
// produce their expected rule ids. Render mode runs when a browser is installed; without one the
// tests only assert that nothing is reported as passed.
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const scripts = join(here, "..", "skills", "dev-design", "scripts");
const fx = join(scripts, "fixtures");
const { lintStatic, lintRender, probeFindings } = await import(pathToFileURL(join(scripts, "ui-lint.mjs")).href);
const { lintCopy } = await import(pathToFileURL(join(scripts, "copy-lint.mjs")).href);

// Starting a browser on a person's machine is opt-in. CI sets this.
const noBrowser = process.env.CXC_RENDER_TESTS !== "1" && "set CXC_RENDER_TESTS=1 to start an installed Chrome";
const { browserCandidates, launchInstalled } = await import(pathToFileURL(join(scripts, "browser.mjs")).href);
const { checkFigure, loadFacts, proofFigures } = await import(pathToFileURL(join(scripts, "figures.mjs")).href);

const run = (name, file) => {
  const text = readFileSync(file, "utf8");
  return [...lintStatic(name, text), ...lintCopy(name, text, { year: 2026 })];
};
const ids = (fs, level) => new Set(fs.filter((f) => !level || f.level === level).map((f) => f.id));

const BAD = {
  "left-accent-card.html": ["FE-SIDE-ACCENT-01"],
  "color-only-edge.html": ["FE-SIDE-ACCENT-01"],
  "rtl-inline-start.html": ["FE-SIDE-ACCENT-01"],
  "colored-buttons.html": ["FE-COLOR-RESTRAINT-01"],
  "brand-two-hues.html": ["FE-COLOR-RESTRAINT-01"],
  "gradient-text.html": ["FE-GRADIENT-TEXT-01", "FE-GRADIENT-02"],
  "transition-all.html": ["FE-AI-TELL-01"],
  "generated-landing.html": ["FE-HERO-GRADIENT-01", "FE-HEADLINE-ACCENT-01", "FE-EYEBROW-01", "FE-SECTION-NUMBER-01", "FE-ICON-TILE-01", "copy-invented-figure"],
  "ai-residue-copy.html": ["copy-residue", "copy-default-cast", "copy-invented-figure", "copy-stale-year", "copy-meta", "copy-em-dash", "copy-stock-phrase"],
  "korean-spec-endings.html": ["copy-spec-ending-ko"],
  "korean-translationese.html": ["copy-translationese-ko", "copy-imperative-chain-ko", "copy-honorific-overuse-ko", "copy-hype-word"],
  "scroll-hidden-base.html": ["FE-SCROLL-BASE-01", "FE-SCROLL-GUARD-01", "FE-SCROLL-NATIVE-01", "FE-SCROLL-ANCHOR-01", "FE-SCROLL-PERF-01"],
};

for (const [name, expected] of Object.entries(BAD)) {
  test(`design-lint bad/${name} reports ${expected.join(", ")}`, () => {
    const got = ids(run(name, join(fx, "bad", name)));
    for (const id of expected) assert.ok(got.has(id), `${name}: expected ${id}, got ${[...got].join(", ")}`);
  });
}

for (const name of readdirSync(join(fx, "good"))) {
  test(`design-lint good/${name} has no FAIL or WARN`, () => {
    const fs = run(name, join(fx, "good", name)).filter((f) => f.level !== "INFO");
    assert.deepEqual(fs, [], JSON.stringify(fs, null, 1));
  });
}

test("design-lint: a colored primary passes with a reason from the design record", () => {
  const page = (note) => "<style>" + note + " .btn { background: #2B59C3; color: #fff; }</style><button class=\"btn\">Send</button>";
  const color = (note) => lintStatic("page.html", page(note), [], { app: true }).filter((f) => f.id === "FE-COLOR-RESTRAINT-01");
  assert.deepEqual(color("/* brand-primary: design record, blue means a confirmed step */"), []);
  const [bare] = color("");
  assert.equal(bare.level, "FAIL");
  assert.match(bare.message, /design record/);
});

test("design-lint: neutral controls are asked of working screens only", () => {
  const page = (body = "") => "<style>:root { --sea: #0e5a6b; --rust: #b5482a; --sand: #ead9b8; } .btn { background: var(--rust); color: #fff; }</style>" + body + '<h1>Two nights on the island</h1><a class="btn" href="/book">Book the boat</a>';
  const color = (html, options) => lintStatic("page.html", html, [], options).filter((f) => /^FE-(COLOR-RESTRAINT|NEUTRAL-RAMP)-01$/.test(f.id)).map((f) => f.level);
  assert.deepEqual(color(page()), []);
  assert.deepEqual(color(page("<table><tr><td>Two nights</td></tr></table>")), [], "a price table does not make a page a tool");
  assert.deepEqual(color(page(), { app: true }), ["FAIL", "WARN"]);
  assert.deepEqual(color(page('<div role="grid"></div>')), ["FAIL", "WARN"]);
  const seen = [{ kind: "btnhue", msg: "chromatic fill on a.btn" }, { kind: "side", msg: "left edge" }, { kind: "side", msg: "left edge" }];
  assert.deepEqual(probeFindings(seen, 390, "p.html", false).map((f) => f.level + " " + f.id), ["WARN FE-SIDE-ACCENT-01"], "the render agrees with the source check");
  assert.deepEqual(probeFindings(seen, 390, "p.html", true).map((f) => f.level), ["FAIL", "WARN"]);
});

test("design-lint: a worn-out device is a WARN, so a direction with a reason can keep it", () => {
  for (const name of ["left-accent-card.html", "gradient-text.html", "generated-landing.html"]) {
    const file = join(fx, "bad", name), device = lintStatic(name, readFileSync(file, "utf8")).filter((f) => f.level !== "INFO");
    assert.ok(device.length && device.every((f) => f.level === "WARN"), name + JSON.stringify(device));
  }
});

test("design-lint: owner-register devices are not flagged", () => {
  const fs = run("korean-hero.html", join(fx, "good", "korean-hero.html"));
  for (const id of ["copy-contrast", "copy-two-fragment", "copy-imperative-chain-ko"]) assert.ok(!ids(fs).has(id), id);
});

test("design-lint: dev-visualizer assets pass (no FAIL)", () => {
  const dir = join(here, "..", "skills", "dev-visualizer", "assets");
  for (const n of readdirSync(dir).filter((n) => n.endsWith(".html"))) {
    const fails = [...run(n, join(dir, n)), ...lintStatic(n, readFileSync(join(dir, n), "utf8"), [], { app: true })].filter((f) => f.level === "FAIL" || f.id === "FE-SIDE-ACCENT-01");
    assert.deepEqual(fails, [], `${n}: ${JSON.stringify(fails)}`);
  }
});

test("design-lint: every reported id is defined in dev-design references", () => {
  const refs = join(here, "..", "skills", "dev-design", "references");
  const corpus = readdirSync(refs, { recursive: true }).filter((p) => p.endsWith(".md")).map((p) => readFileSync(join(refs, p), "utf8")).join("\n");
  const seen = new Set();
  for (const dir of ["bad", "good"]) for (const n of readdirSync(join(fx, dir))) for (const f of run(n, join(fx, dir, n))) seen.add(f.id);
  for (const id of seen) assert.ok(corpus.includes(id), `undefined rule id ${id}`);
  for (const id of ["FE-VISUAL-AUDIT-02", "FE-TYPO-FLOOR-01", "FE-COLOR-CONTRAST-01"]) assert.ok(corpus.includes(id), id);
});

test("design-lint CLI exit codes: 1 on FAIL, 0 on clean, 3 on missing input", () => {
  const ui = join(scripts, "ui-lint.mjs");
  assert.equal(spawnSync(process.execPath, [ui, join(fx, "bad", "colored-buttons.html")]).status, 1);
  assert.equal(spawnSync(process.execPath, [ui, join(fx, "bad", "left-accent-card.html")]).status, 2);
  assert.equal(spawnSync(process.execPath, [ui, join(fx, "good", "neutral-buttons.html")]).status, 0);
  assert.equal(spawnSync(process.execPath, [ui, join(fx, "nope.html")]).status, 3);
  const cp = join(scripts, "copy-lint.mjs");
  assert.equal(spawnSync(process.execPath, [cp, "--year", "2026", join(fx, "bad", "korean-translationese.html")]).status, 2);
  const js = spawnSync(process.execPath, [ui, "--json", join(fx, "bad", "colored-buttons.html")], { encoding: "utf8" });
  assert.ok(JSON.parse(js.stdout).findings.some((f) => f.id === "FE-COLOR-RESTRAINT-01"));
});

test("design-lint --render: hover contrast and rails, or NOT_RUN with exit 3", { skip: noBrowser }, () => {
  const ui = join(scripts, "ui-lint.mjs");
  const good = spawnSync(process.execPath, [ui, "--render", join(fx, "good", "neutral-buttons.html")], { encoding: "utf8", timeout: 120000 });
  if (/NOT_RUN/.test(good.stdout)) { assert.equal(good.status, 3); return; }
  assert.equal(good.status, 0, good.stdout);
  const bad = spawnSync(process.execPath, [ui, "--render", "--json", join(fx, "render-only-hover-contrast.html"), join(fx, "bad", "left-accent-card.html")], { encoding: "utf8", timeout: 120000 });
  const got = JSON.parse(bad.stdout).findings.filter((f) => f.line === 0).map((f) => f.id);
  assert.ok(got.includes("FE-COLOR-CONTRAST-01"), bad.stdout);
  assert.ok(got.includes("FE-SIDE-ACCENT-01"), bad.stdout);
  const js = spawnSync(process.execPath, [ui, "--render", "--json", join(fx, "render-only-js-reveal.html")], { encoding: "utf8", timeout: 120000 });
  assert.ok(JSON.parse(js.stdout).findings.some((f) => f.id === "FE-SCROLL-BASE-01" && f.line === 0), js.stdout);
  // Hero composition is a design choice: a text-led landing and a text/media split are both clean.
  for (const name of ["render-only-text-landing.html", "render-only-video-split.html"]) {
    const hero = spawnSync(process.execPath, [ui, "--render", "--json", join(fx, name)], { encoding: "utf8", timeout: 120000 });
    assert.deepEqual(JSON.parse(hero.stdout).findings.filter((f) => f.level !== "INFO"), [], name + hero.stdout);
  }
  const ok = spawnSync(process.execPath, [ui, "--render", "--json", join(fx, "good", "scroll-guarded.html")], { encoding: "utf8", timeout: 120000 });
  assert.ok(!JSON.parse(ok.stdout).findings.some((f) => f.id === "FE-SCROLL-BASE-01"), ok.stdout);
});

test("design-lint --render: hover and focus menus pass, text nobody can reveal still fails", { skip: noBrowser }, () => {
  const ui = join(scripts, "ui-lint.mjs");
  const render = (name) => spawnSync(process.execPath, [ui, "--render", "--json", join(fx, name)], { encoding: "utf8", timeout: 120000 });
  const menu = render("render-only-hover-menu.html");
  if (/NOT_RUN/.test(menu.stdout)) { assert.equal(menu.status, 3); return; }
  assert.equal(menu.status, 0, menu.stdout);
  const stuck = JSON.parse(render("render-only-stuck-near-menu.html").stdout).findings.filter((f) => f.id === "FE-SCROLL-BASE-01");
  assert.equal(stuck.length, 2, "reduced motion and JavaScript off both fail");
  for (const f of stuck) { assert.equal(f.level, "FAIL"); assert.match(f.message, /: 2 text elements .*p\.fade/); }
});

const REDUCED = "reduced motion", NO_JS = "JavaScript off";
const TOGGLE = `<script>document.querySelectorAll("[aria-controls]").forEach((b) => b.addEventListener("click", () => {
  const open = b.getAttribute("aria-expanded") !== "true";
  b.setAttribute("aria-expanded", String(open)); document.getElementById(b.getAttribute("aria-controls")).classList.toggle("open", open); }));</script>`;
const PANEL = ".panel { visibility: hidden; } .panel.open { visibility: visible; }";
/** name, css, body, then the exact FE-SCROLL-BASE-01 result as "<mode> <level> <text count>". */
const REVEALS = [
  ["a panel its button opens fails only with JavaScript off", PANEL,
    `<button aria-expanded="false" aria-controls="p">Details</button><div id="p" class="panel">Panel text</div>${TOGGLE}`, [`${NO_JS} FAIL 1`]],
  ["a panel whose button does nothing fails in both modes", PANEL,
    `<button aria-expanded="false" aria-controls="p">Details</button><div id="p" class="panel">Panel text</div>`, [`${REDUCED} FAIL 1`, `${NO_JS} FAIL 1`]],
  ["a link that opens a panel does not leave the page", PANEL,
    `<a href="missing.html" aria-expanded="false" aria-controls="p">Details</a><div id="p" class="panel">Panel text</div>${TOGGLE}`, [`${NO_JS} FAIL 1`]],
  ["a panel inside an opened panel is opened too", PANEL,
    `<button aria-expanded="false" aria-controls="p">Details</button><div id="p" class="panel">Panel text <button aria-expanded="false" aria-controls="q">More</button><div id="q"><p class="inner">Inner text</p></div></div>
     <style>.inner { opacity: 0; } .open > .inner { opacity: 1; }</style>${TOGGLE}`, [`${NO_JS} FAIL 3`]],
  ["a panel whose button is not rendered at this width is a warning", PANEL,
    `<button style="display: none" aria-expanded="false" aria-controls="p">Menu</button><div id="p" class="panel">Panel text</div>${TOGGLE}`, [`${REDUCED} WARN 1`, `${NO_JS} WARN 1`]],
  ["a hidden link shown by its own focus passes", ".skip { opacity: 0; } .skip:focus-visible { opacity: 1; }",
    `<div><a class="skip" href="/help">Skip to help</a></div>`, []],
  ["a hidden wrapper shown by focus on the link inside passes", ".skip { opacity: 0; } .skip:focus-within { opacity: 1; }",
    `<div class="skip"><span>Shortcuts</span> <a href="/help">Skip to help</a></div>`, []],
  ["text that stays hidden inside an opened menu fails", "li { position: relative; width: 90px; } li ul { position: absolute; opacity: 0; } li:hover ul, li:focus-within ul { opacity: 1; } .late { opacity: 0; }",
    `<nav><ul><li><a href="#a">Products</a><ul><li><a href="#b">Forms</a></li><li class="late">Never shown</li></ul></li></ul></nav>`, [`${REDUCED} FAIL 1`, `${NO_JS} FAIL 1`]],
  ["a paragraph shown by hovering its section fails with a link beside it", "section { padding: 20px; } section p { opacity: 0; } section:hover p { opacity: 1; }",
    `<section><a href="#a">Read more</a><p>Section text</p></section>`, [`${REDUCED} FAIL 1`, `${NO_JS} FAIL 1`]],
  ["a section under the resting mouse position fails too", "section { position: absolute; inset: 0; } section p { opacity: 0; } section:hover p { opacity: 1; }",
    `<section><a href="#a">Read more</a><p>Section text</p></section>`, [`${REDUCED} FAIL 1`, `${NO_JS} FAIL 1`]],
  ["a hint shown by hovering the link itself passes", "a + p { opacity: 0; } a:hover + p { opacity: 1; }",
    `<section><a href="#a">Read more</a><p>Hint text</p></section>`, []],
  ["a tooltip in a tight wrapper passes", ".wrap { position: relative; display: inline-block; } .tip { position: absolute; top: 100%; opacity: 0; } .wrap:hover .tip { opacity: 1; }",
    `<div class="wrap"><button>Save</button><span class="tip">Saves the file</span></div>`, []],
  ["row actions and card overlays shown only by hovering the container are warnings", ".row { padding: 20px; } .act { opacity: 0; } .row:hover .act { opacity: 1; } .card { position: relative; width: 300px; height: 200px; } .over { position: absolute; inset: 60px 0 0; opacity: 0; } .card:hover .over { opacity: 1; }",
    `<div class="row"><a href="#a">Report</a> <button class="act">Delete</button></div><div class="card"><a href="#c">Card</a><div class="over">Overlay text</div></div>`, [`${REDUCED} WARN 2`, `${NO_JS} WARN 2`]],
  ["blocks past the cap are reported as unchecked", "li { position: relative; width: 90px; } li ul { position: absolute; opacity: 0; } li:hover ul { opacity: 1; }",
    `<nav><ul>${'<li><a href="#a">Item</a><ul><li>Entry</li></ul></li>'.repeat(63)}</ul></nav>`, [`${REDUCED} WARN 3`, `${NO_JS} WARN 3`]],
];

test("design-lint --render: what counts as a way to reveal hidden text", { skip: noBrowser }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "ui-lint-reveal-"));
  try {
    const files = REVEALS.map(([, css, body], i) => {
      const file = join(dir, `${i}.html`);
      writeFileSync(file, `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>t</title><style>body { padding: 40px; } ${css}</style></head><body><h1>Title</h1>${body}</body></html>`);
      return file;
    });
    const { notRun, findings } = await lintRender(files);
    if (notRun) { t.skip(notRun); return; }
    // One test for all cases: subtests would make the suite's test count depend on having a browser.
    const wrong = [];
    for (const [i, [name, , , expected]] of REVEALS.entries()) {
      try {
        const own = findings.filter((f) => f.file === files[i] && f.id === "FE-SCROLL-BASE-01");
        const got = own.map((f) => `${/@1280px ([^:]+):/.exec(f.message)[1]} ${f.level} ${/: (\d+) text/.exec(f.message)[1]}`);
        assert.deepEqual(got, expected, own.map((f) => f.message).join("\n"));
        if (/cap/.test(name)) for (const f of own) assert.match(f.message, /not checked.*limit of 60 blocks/);
      } catch (e) { wrong.push(name + ": " + e.message); }
    }
    assert.deepEqual(wrong, []);
    const leaves = join(dir, "leaves.html");
    writeFileSync(leaves, `<!doctype html><title>t</title><style>${PANEL}</style><button aria-expanded="false" aria-controls="p" onclick="location.href='0.html'">Go</button><div id="p" class="panel">Panel text</div>`);
    const left = (await lintRender([leaves])).findings.filter((f) => f.id === "FE-SCROLL-BASE-01" && f.message.includes(REDUCED));
    assert.deepEqual(left.map((f) => f.level), ["WARN"], "a page that navigates away is not reported as clean");
    assert.match(left[0].message, /stopped early/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("design-lint: inline scroll styles are checked without a crash", () => {
  const smooth = lintStatic("s.html", `<main style="scroll-behavior: smooth"><p>x</p></main>`);
  assert.ok(smooth.some((f) => f.id === "FE-SCROLL-NATIVE-01" && f.level === "INFO"), JSON.stringify(smooth));
  const timeline = lintStatic("t.html", `<p style="animation: rise linear both; animation-timeline: view()">x</p>`);
  assert.ok(timeline.some((f) => f.id === "FE-SCROLL-GUARD-01" && f.level === "INFO"), JSON.stringify(timeline));
  assert.ok(!timeline.some((f) => f.level === "FAIL"), JSON.stringify(timeline));
});

test("design-lint: scroll checks distinguish guarded from unguarded timelines", () => {
  const guarded = `<style>@keyframes r{from{opacity:0}} @supports (animation-timeline: view()){@media (prefers-reduced-motion: no-preference){.r{animation:r linear both;animation-timeline:view();animation-range:entry 0% cover 30%}}}</style><main><p class="r">x</p></main>`;
  assert.ok(!lintStatic("g.html", guarded).some((f) => /FE-SCROLL/.test(f.id)), "guarded reveal is clean");
  const order = lintStatic("o.html", `<style>@supports (animation-timeline: view()){@media (prefers-reduced-motion: no-preference){.r{animation-timeline:view();animation:r linear both}}}</style>`);
  assert.ok(order.some((f) => f.id === "FE-SCROLL-GUARD-01" && f.level === "FAIL"), "longhand before shorthand fails");
  const clip = lintStatic("c.html", `<style>body{overflow-x:hidden} @supports (animation-timeline: view()){@media (prefers-reduced-motion: no-preference){.r{animation:r linear both;animation-timeline:view()}}}</style>`);
  assert.ok(clip.some((f) => f.id === "FE-SCROLL-GUARD-01" && /overflow/.test(f.message)), "overflow hidden wrapper warns");
  const passive = lintStatic("p.html", `<script>addEventListener('scroll',()=>x(),{passive:true});</script>`);
  assert.ok(!passive.some((f) => f.id === "FE-SCROLL-PERF-01"), "passive listener is clean");
});

test("design-lint: FE-NEUTRAL-RAMP-01 flags warm neutrals only in work tools", () => {
  const css = `<style>:root{--bg:#f5f5f4;--line:#e4e4e0;--line-2:#d6d6d1}</style>`;
  const tool = lintStatic("t.html", css + "<table><tr><td>1</td></tr></table>", [], { app: true });
  assert.ok(tool.some((f) => f.id === "FE-NEUTRAL-RAMP-01"), "warm grays in a tool warn");
  const page = lintStatic("p.html", css + "<main><p>editorial</p></main>");
  assert.ok(!page.some((f) => f.id === "FE-NEUTRAL-RAMP-01"), "editorial page is not flagged");
  const cool = lintStatic("c.html", `<style>:root{--bg:#f3f3f3;--line:#e5e5e5;--line-2:#d0d7de}</style><table></table>`, [], { app: true });
  assert.ok(!cool.some((f) => f.id === "FE-NEUTRAL-RAMP-01"), "achromatic and cool grays pass");
});

test("design-lint: structure signs are found in Tailwind components", () => {
  const card = (t) => `<div className="rounded-xl p-6"><Zap className="h-6 w-6" /><svg className="h-6" /><h3>${t}</h3><p>One plain sentence about it.</p></div>`;
  const page = `const steps = [{ n: "01", t: "a" }, { n: "02", t: "b" }, { n: "03", t: "c" }];
export default function Page() { const [open, setOpen] = useState<boolean>(false); return (
  <main><section className="bg-gradient-to-br from-indigo-500 to-purple-600" onClick={() => setOpen(!open)}>
    <span className="text-sm uppercase tracking-widest">New release</span>
    <h1 className="text-6xl">Ship work <span className="italic">faster</span></h1></section>
    <div className="grid grid-cols-3">${card("One")}${card("Two")}${card("Three")}</div></main>); }`;
  const got = ids(lintStatic("page.tsx", page));
  for (const id of ["FE-HERO-GRADIENT-01", "FE-EYEBROW-01", "FE-HEADLINE-ACCENT-01", "FE-SECTION-NUMBER-01", "FE-ICON-TILE-01"]) assert.ok(got.has(id), id + " missing from " + [...got]);
});

test("design-lint: style from a linked stylesheet counts, an unread one is not guessed", () => {
  const page = '<link rel="stylesheet" href="a.css"><section class="top"><h1>Plain <em>words</em></h1></section>';
  const css = [{ file: "a.css", text: ".top { background: linear-gradient(90deg, #4f46e5, #9333ea) } em { font-style: normal }" }];
  assert.deepEqual([...ids(lintStatic("p.html", page, css))], ["FE-HERO-GRADIENT-01"]);
  assert.deepEqual(lintStatic("p.html", page, null), []);
});

test("design-lint: © and arrows are text, a rocket is an emoji icon", () => {
  const emoji = (s) => lintStatic("p.html", `<a href="/x">${s}</a>`).filter((f) => f.id === "FE-AI-TELL-01").length;
  assert.deepEqual(["© Crown copyright", "Docs ↗", "✓ Saved", "🚀 Launch", "⚙️ Settings"].map(emoji), [0, 0, 0, 1, 1]);
});

test("copy-lint: proof figures against a fact list", () => {
  const dir = mkdtempSync(join(tmpdir(), "facts-"));
  try {
    const path = join(dir, "brief.md");
    writeFileSync(path, "# Brief\n- 12,480 teams, billing export 2026-12\n- 38% fewer reopened tickets\n- 고객사 3만 곳\nDo not use 4.9/5, unverified.\n");
    const facts = loadFacts(path);
    const state = (s) => proofFigures([{ text: s, line: 1 }]).map((f) => checkFigure(f, facts));
    assert.deepEqual(state("Trusted by 12,480 teams"), ["listed"]);
    assert.deepEqual(state("12K+ teams"), ["listed"], "rounding down is fair");
    assert.deepEqual(state("13K+ teams"), ["missing"]);
    assert.deepEqual(state("12,480 invoices sent"), ["other"]);
    assert.deepEqual(state("38% fewer reopened tickets"), ["listed"]);
    assert.deepEqual(state("Rated 4.9/5"), ["missing"], "a figure the brief forbids is not a fact");
    assert.deepEqual(state("30,000곳이 선택"), ["listed"]);
    for (const s of ["20% off", "Up to 10 members", "10,000 events per month", "Open 24/7", "Step 4/5", "Since 2019", "SOC 2", "v1.4.2", "$12 a month", "3개월 무료", "Call 010-1234-5678"]) assert.deepEqual(state(s), [], s);
    const page = '<h1>Relay</h1><b data-count="8200">0</b> <p>teams</p><p>What our customers say</p>';
    const bare = lintCopy("p.html", page, { year: 2026 });
    assert.deepEqual(bare.map((f) => f.level + " " + f.id).sort(), ["WARN copy-fake-proof", "WARN copy-invented-figure"]);
    for (const f of bare) assert.match(f.message, /not checked against a fact list/);
    assert.deepEqual(lintCopy("p.html", page, { year: 2026, facts }).map((f) => f.level), ["FAIL", "FAIL"]);
    assert.equal(spawnSync(process.execPath, [join(scripts, "copy-lint.mjs"), join(fx, "good", "chart.html"), "--facts", join(dir, "none.md")]).status, 3);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("browser: no browser or a broken one is an error, and no profile is left", async () => {
  const left = () => readdirSync(tmpdir()).filter((n) => n.startsWith("ui-lint-browser-"));
  const before = new Set(left());
  assert.match((await launchInstalled([])).error, /no Chrome, Edge or Chromium/);
  assert.match((await launchInstalled([process.execPath])).error, /exited|closed/);
  assert.deepEqual(left().filter((n) => !before.has(n) && existsSync(join(tmpdir(), n))), []);
  assert.deepEqual(browserCandidates({ CHROME_PATH: process.execPath }, "win32", "/none")[0], process.execPath);
});

test("design-lint --render: a page that hangs or stays empty is not a pass", { skip: noBrowser }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "ui-lint-hang-"));
  try {
    const [hang, empty] = ["hang.html", "empty.html"].map((n) => join(dir, n));
    writeFileSync(hang, "<title>t</title><p>Text</p><script>addEventListener('load', () => { for (;;); })</script>");
    writeFileSync(empty, '<title>t</title><div id="root"></div><script type="module" src="/src/main.tsx"></script>');
    const r = await lintRender([hang, empty], { pageLimit: 15000 });
    if (r.notRun) { t.skip(r.notRun); return; }
    assert.ok(r.partial.some((p) => p.includes(hang) && /stopped after/.test(p)), r.partial.join("\n"));
    assert.ok(r.partial.some((p) => p.includes(empty) && /no visible text/.test(p)), r.partial.join("\n"));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("check.mjs: one report, facts, and what did not run", () => {
  const check = (...a) => spawnSync(process.execPath, [join(scripts, "check.mjs"), ...a], { encoding: "utf8", timeout: 120000 });
  const bad = check(join(fx, "bad", "generated-landing.html"));
  assert.match(bad.stdout, /WARN copy-invented-figure .*not checked against a fact list/);
  assert.match(bad.stdout, /NOT_RUN seo-lint: add --public/);
  assert.match(bad.stdout, /NOT_RUN proof figures/);
  assert.match(bad.stdout, /NOT_RUN color rules of working screens: add --app/);
  assert.match(bad.stdout, /NOT_RUN render: .*add --render/, "no browser starts unless asked");
  assert.doesNotMatch(bad.stdout, /RAN render/);
  assert.equal(bad.status, 2, bad.stdout);
  const pub = JSON.parse(check(join(fx, "seo", "bad"), "--public", "--json").stdout);
  assert.ok(pub.ran.includes("seo-lint") && pub.findings.some((f) => f.id.startsWith("SEO-")));
  assert.equal(check("nope.html").status, 3);
  assert.equal(check("--fact", "x.md", "page.html").status, 3, "a mistyped option is not ignored");
  const css = check(join(scripts, "fixtures", "none")); assert.equal(css.status, 3);
});
