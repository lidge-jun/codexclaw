// design-lint.test.mjs — dev-design ui-lint / copy-lint fixtures (static mode).
// Good fixtures and the dev-visualizer assets must produce no FAIL; bad fixtures must
// produce their expected rule ids. Render mode is exercised only when playwright-core can
// be imported, and then only asserts it never reports a pass when it did not run.
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const scripts = join(here, "..", "skills", "dev-design", "scripts");
const fx = join(scripts, "fixtures");
const { lintStatic, lintRender } = await import(pathToFileURL(join(scripts, "ui-lint.mjs")).href);
const { lintCopy } = await import(pathToFileURL(join(scripts, "copy-lint.mjs")).href);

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
  const color = (note) => lintStatic("page.html", page(note)).filter((f) => f.id === "FE-COLOR-RESTRAINT-01");
  assert.deepEqual(color("/* brand-primary: design record, blue means a confirmed step */"), []);
  const [bare] = color("");
  assert.equal(bare.level, "FAIL");
  assert.match(bare.message, /design record/);
});

test("design-lint: owner-register devices are not flagged", () => {
  const fs = run("korean-hero.html", join(fx, "good", "korean-hero.html"));
  for (const id of ["copy-contrast", "copy-two-fragment", "copy-imperative-chain-ko"]) assert.ok(!ids(fs).has(id), id);
});

test("design-lint: dev-visualizer assets pass (no FAIL)", () => {
  const dir = join(here, "..", "skills", "dev-visualizer", "assets");
  for (const n of readdirSync(dir).filter((n) => n.endsWith(".html"))) {
    const fails = run(n, join(dir, n)).filter((f) => f.level === "FAIL");
    assert.deepEqual(fails, [], `${n}: ${JSON.stringify(fails)}`);
  }
});

test("design-lint: every reported id is defined in dev-design references", () => {
  const refs = join(here, "..", "skills", "dev-design", "references");
  const corpus = ["build/anti-slop.md", "build/color-system.md", "build/slop-consensus-2026.md", "build/visual-audit-loop.md", "build/scroll-interaction.md", "copy/copy-tells.md"].map((p) => readFileSync(join(refs, p), "utf8")).join("\n");
  const seen = new Set();
  for (const dir of ["bad", "good"]) for (const n of readdirSync(join(fx, dir))) for (const f of run(n, join(fx, dir, n))) seen.add(f.id);
  for (const id of seen) assert.ok(corpus.includes(id), `undefined rule id ${id}`);
  for (const id of ["FE-VISUAL-AUDIT-02", "FE-TYPO-FLOOR-01", "FE-COLOR-CONTRAST-01"]) assert.ok(corpus.includes(id) || readFileSync(join(refs, "build/color-system.md"), "utf8").includes(id), id);
});

test("design-lint CLI exit codes: 1 on FAIL, 0 on clean, 3 on missing input", () => {
  const ui = join(scripts, "ui-lint.mjs");
  assert.equal(spawnSync(process.execPath, [ui, join(fx, "bad", "left-accent-card.html")]).status, 1);
  assert.equal(spawnSync(process.execPath, [ui, join(fx, "good", "neutral-buttons.html")]).status, 0);
  assert.equal(spawnSync(process.execPath, [ui, join(fx, "nope.html")]).status, 3);
  const cp = join(scripts, "copy-lint.mjs");
  assert.equal(spawnSync(process.execPath, [cp, "--year", "2026", join(fx, "bad", "korean-translationese.html")]).status, 2);
  const js = spawnSync(process.execPath, [ui, "--json", join(fx, "bad", "colored-buttons.html")], { encoding: "utf8" });
  assert.ok(JSON.parse(js.stdout).findings.some((f) => f.id === "FE-COLOR-RESTRAINT-01"));
});

test("design-lint --render: hover contrast and rails, or NOT_RUN with exit 3", () => {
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

test("design-lint --render: hover and focus menus pass, text nobody can reveal still fails", () => {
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

test("design-lint --render: what counts as a way to reveal hidden text", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "ui-lint-reveal-"));
  try {
    const files = REVEALS.map(([, css, body], i) => {
      const file = join(dir, `${i}.html`);
      writeFileSync(file, `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>t</title><style>body { padding: 40px; } ${css}</style></head><body><h1>Title</h1>${body}</body></html>`);
      return file;
    });
    const { notRun, findings } = await lintRender(files);
    if (notRun) { t.skip(notRun); return; }
    for (const [i, [name, , , expected]] of REVEALS.entries()) {
      await t.test(name, () => {
        const own = findings.filter((f) => f.file === files[i] && f.id === "FE-SCROLL-BASE-01");
        const got = own.map((f) => `${/@1280px ([^:]+):/.exec(f.message)[1]} ${f.level} ${/: (\d+) text/.exec(f.message)[1]}`);
        assert.deepEqual(got, expected, own.map((f) => f.message).join("\n"));
        if (/cap/.test(name)) for (const f of own) assert.match(f.message, /not checked.*limit of 60 blocks/);
      });
    }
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
  const tool = lintStatic("t.html", css + "<table><tr><td>1</td></tr></table>");
  assert.ok(tool.some((f) => f.id === "FE-NEUTRAL-RAMP-01"), "warm grays in a table page warn");
  const page = lintStatic("p.html", css + "<main><p>editorial</p></main>");
  assert.ok(!page.some((f) => f.id === "FE-NEUTRAL-RAMP-01"), "editorial page is not flagged");
  const cool = lintStatic("c.html", `<style>:root{--bg:#f3f3f3;--line:#e5e5e5;--line-2:#d0d7de}</style><table></table>`);
  assert.ok(!cool.some((f) => f.id === "FE-NEUTRAL-RAMP-01"), "achromatic and cool grays pass");
});
