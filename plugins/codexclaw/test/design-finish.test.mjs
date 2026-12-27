// design-finish.test.mjs - finish-lint: the typeface of a large headline, unused faces, thin pages.
// The pages repeat, in small form and with a neutral subject, what real pages did. No browser is started.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const scripts = join(dirname(fileURLToPath(import.meta.url)), "..", "skills", "dev-design", "scripts");
const { lintFinish, couldMatch } = await import(pathToFileURL(join(scripts, "finish-lint.mjs")).href);
const { lengthPx } = await import(pathToFileURL(join(scripts, "page-model.mjs")).href);

const face = (name) => '@font-face { font-family: "' + name + '"; src: url(data:font/woff2;base64,d09GMg) format("woff2"); }';
const page = (css, body = "", { head = "", h1 = '<h1 class="title">The kettle that waits</h1>' } = {}) =>
  '<!doctype html><html lang="en"><head><title>Kettle</title>' + head + "<style>h1 { font-size: clamp(3rem, 9vw, 8rem); } " + css + "</style></head><body><main>" + h1 + body + "</main></body></html>";
const lint = (html) => lintFinish("page.html", html);
const got = (html) => lint(html).findings.map((f) => f.level + " " + f.id);
const OWN = face("Kettle Display") + ' h1 { font-family: "Kettle Display", serif; }';
const SYSTEM = "body { font-family: system-ui, sans-serif; }";
const KETTLE = '<svg viewBox="0 0 600 600" role="img" aria-label="A kettle"><ellipse cx="300" cy="360" rx="180" ry="150"/><path d="M200 220h200l-30-60H230z"/><circle cx="300" cy="140" r="18"/><path d="M470 320l90-80"/></svg>';
const FACE = "FE-TYPEFACE-01", UNUSED = "FE-TYPEFACE-02", THIN = "FE-ASSET-SKETCH-01";

test("finish-lint: a sketch with a system headline gets both warnings, and never a FAIL", () => {
  assert.deepEqual(got(page(SYSTEM, KETTLE)), ["WARN " + FACE, "WARN " + THIN]);
});

test("finish-lint: a finished subject with a face that is used is quiet", () => {
  assert.deepEqual(got(page(OWN, '<img src="kettle.avif" alt="A steel kettle">')), []);
  assert.deepEqual(got(page(OWN, "<canvas></canvas>")), []);
  assert.deepEqual(got(page(OWN, KETTLE)), ["WARN " + THIN], "the face is fine, the drawing is still a sketch");
});

test("finish-lint: a face that is embedded and not used, beside a system headline", () => {
  assert.deepEqual(got(page(face("Spare Sans") + SYSTEM, "<canvas></canvas>")), ["WARN " + FACE, "WARN " + UNUSED]);
  assert.deepEqual(got(page(OWN + face("Spare Sans"), "<canvas></canvas>")), ["WARN " + UNUSED]);
  assert.deepEqual(got(page(OWN + face("Spare Sans") + " :root { --text: 'Spare Sans', serif; } p { font: 400 1rem/1.5 var(--text); }", "<canvas></canvas><p>Water</p>")), []);
});

test("finish-lint: a headline face that the page never loads is a FAIL", () => {
  assert.deepEqual(got(page('h1 { font-family: "Kettle Display", serif; }', "<canvas></canvas>")), ["FAIL " + FACE]);
  assert.deepEqual(got(page(":root { --head: 'Kettle Display', serif; } h1 { font: 700 6rem/1 var(--head); }", "<canvas></canvas>")), ["FAIL " + FACE]);
});

test("finish-lint: a face from a font service is named, and it hides no thin page", () => {
  const link = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Kettle+Display:wght@700&family=Spare&display=swap">';
  const r = lint(page('h1 { font-family: "Kettle Display", serif; }', KETTLE, { head: link }));
  assert.deepEqual(r.findings.map((f) => f.level + " " + f.id), ["WARN " + FACE, "WARN " + THIN]);
  assert.match(r.findings[0].message, /comes from another server; embed the file/);
});

test("finish-lint: a declared face that cannot load counts as missing", () => {
  assert.deepEqual(got(page("/* " + face("Kettle Display") + ' */ h1 { font-family: "Kettle Display", serif; }', "<canvas></canvas>")), ["FAIL " + FACE], "a rule in a comment loads nothing");
  assert.deepEqual(got(page('@font-face { font-family: "Kettle Display"; src: local("Kettle Display"); } h1 { font-family: "Kettle Display", serif; }', "<canvas></canvas>")), ["FAIL " + FACE]);
  const dir = mkdtempSync(join(tmpdir(), "cxc-face-")), file = join(dir, "index.html");
  const html = page('@font-face { font-family: "Kettle Display"; src: url("kettle.woff2") format("woff2"); } h1 { font-family: "Kettle Display", serif; }', "<canvas></canvas>");
  try {
    writeFileSync(file, html); assert.deepEqual(lintFinish(file, html).findings.map((f) => f.id), [FACE]);
    writeFileSync(join(dir, "kettle.woff2"), "x"); assert.deepEqual(lintFinish(file, html).findings, []);
    // A picture that a linked stylesheet brings is a picture
    const linked = page(OWN, KETTLE, { head: '<link rel="stylesheet" href="site.css">' });
    writeFileSync(join(dir, "site.css"), "main { color: #111; }"); assert.deepEqual(lintFinish(file, linked).findings.map((f) => f.id), [THIN]);
    writeFileSync(join(dir, "site.css"), 'main { background: url("kettle.avif"); }'); assert.deepEqual(lintFinish(file, linked).findings, []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("finish-lint: a font address counts from the file it stands in", () => {
  const dir = mkdtempSync(join(tmpdir(), "cxc-base-")), file = join(dir, "index.html");
  const rule = (src) => '@font-face { font-family: "Kettle Display"; src: ' + src + '; } h1 { font-family: "Kettle Display", serif; font-size: 90px; }';
  const html = page("", "<canvas></canvas>", { head: '<link rel="stylesheet" href="css/site.css">' }).replace("h1 { font-size: clamp(3rem, 9vw, 8rem); }", "");
  try {
    for (const d of ["css/fonts", "fonts"]) mkdirSync(join(dir, d), { recursive: true });
    for (const f of ["fonts/up.woff2", "css/fonts/beside.woff2", "fonts/kettle display.woff2"]) writeFileSync(join(dir, f), "x");
    writeFileSync(file, html);
    const of = (src) => { writeFileSync(join(dir, "css/site.css"), rule(src)); return lintFinish(file, html).findings.map((f) => f.level + " " + f.id); };
    for (const good of ['url("../fonts/up.woff2")', "url(fonts/beside.woff2)", "url('../fonts/kettle%20display.woff2')", 'url("gone.eot"), url("../fonts/up.woff2") format("woff2")', "url(data:font/woff2;base64,d09GMg)", 'url("/fonts/up.woff2")', 'url("https://example.com/k.woff2")']) assert.deepEqual(of(good), [], good);
    for (const bad of ['url("fonts/up.woff2")', 'local("Kettle Display")', 'url("gone.woff2"), url("gone.woff")']) assert.deepEqual(of(bad), ["FAIL " + FACE], bad);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("finish-lint: a reason for a system headline is shown and clears nothing", () => {
  assert.deepEqual(got(page("/* system-font: the page shows the reader's own machine */ " + SYSTEM, "<canvas></canvas>")), ["WARN " + FACE]);
  assert.deepEqual(got(page('/* system-font: Apple readers know it from their books */ h1 { font-family: "Iowan Old Style", Georgia; }', "<canvas></canvas>")), ["WARN " + FACE]);
  assert.deepEqual(got(page('/* system-font: calm and clean */ h1 { font-family: "Kettle Display", sans-serif; }', "<canvas></canvas>")), ["FAIL " + FACE], "a reason does not load a font");
  assert.deepEqual(got(page("/* system-font: */ " + SYSTEM, "<canvas></canvas>")), ["WARN " + FACE]);
});

test("finish-lint: letters alone, icons, logos, charts and labelled diagrams are no thin page", () => {
  assert.deepEqual(got(page(OWN)), []);
  for (const svg of [
    '<a href="/"><svg viewBox="0 0 200 200"><path d="M0 0h9"/></svg></a>',
    '<svg viewBox="0 0 24 24"><path d="M0 0h9"/></svg>',
    '<svg class="logo" viewBox="0 0 300 90"><path d="M0 0h9"/></svg>',
    '<svg class="line-chart" viewBox="0 0 600 300"><path d="M0 0h9"/></svg>',
    '<svg viewBox="0 0 600 300"><rect/><rect/><text>Water</text><text>Steam</text></svg>',
  ]) assert.deepEqual(got(page(OWN, svg)), [], svg);
  assert.deepEqual(got(page(OWN, KETTLE.replace(/<\/svg>/, "<text>1</text></svg>"))), ["WARN " + THIN], "one label does not make a diagram");
  const drawn = '<svg viewBox="0 0 600 600">' + '<path d="M1 1c2 3 4 5 6 7"/>'.repeat(61) + "</svg>";
  assert.deepEqual(got(page(OWN, drawn)), [], "a worked drawing is left to the eye");
});

test("finish-lint: small headlines, tools and fragments are not judged", () => {
  assert.deepEqual(got(page(SYSTEM + " h1 { font-size: 2rem; }", KETTLE)), []);
  assert.match(lint(page(SYSTEM + " h1 { font-size: 2rem; }", KETTLE)).notes.join(), /under 56 px or hidden, so they are not judged/);
  assert.deepEqual(got("<style>h1 { font-size: 9rem }</style><h1>Kettle</h1>"), []);
});

test("finish-lint: what the source cannot tell is a note and no finding", () => {
  const open = [
    page(SYSTEM, KETTLE, { head: '<link rel="stylesheet" href="https://example.com/a.css">' }),
    page(SYSTEM, KETTLE, { head: '<link rel="stylesheet" href="/site.css">' }),
    page('@import url("faces.css"); ' + SYSTEM, KETTLE),
    page(SYSTEM, KETTLE + '<script src="app.js"></script>'),
    page(SYSTEM, "<canvas></canvas><script>new FontFace('Kettle Display', 'url(k.woff2)')</script>"),
    ...[
      "const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'faces.css'; document.head.append(l);",
      "const s = document.createElement('script'); s.src = 'https://example.com/kit.js'; document.head.append(s);",
      "document.head.insertAdjacentHTML('beforeend', '<style>@font-face{}</style>');",
    ].map((code) => page('h1 { font-family: "Kettle Display", serif; }', "<canvas></canvas><script>" + code + "</script>")),
    page('h1 { font-family: "Kettle Display", serif; }', '<canvas></canvas><script type="module">import "./main.js";</script>'),
    page('h1 { font-family: "Kettle Display", serif; }', "<canvas></canvas>", { head: '<link rel="preload stylesheet" as="style" href="/faces.css">' }),
    page(SYSTEM + " main :is(.title, .lead) { font-family: 'Kettle Display'; }", "<canvas></canvas>"),
  ];
  for (const html of open) { const r = lint(html); assert.deepEqual(r.findings, [], html); assert.match(r.notes.join(), /typeface of the headline/); }
});

test("finish-lint: a functional selector counts by what it targets", () => {
  // Seen on eight real pages: a scope class around the headline, with a rule for its form fields
  const scoped = page(SYSTEM + " .scope :where(button, input) { font: inherit; } .scope > .menu > :is([rel~=home], [data-home]) { font-family: serif; }", "<canvas></canvas>").replace("<main>", '<main class="scope">');
  assert.deepEqual(got(scoped), ["WARN " + FACE]);
  const h1 = { tag: "h1", cls: "title big", attrs: { id: "top" } };
  for (const s of ["h1", ".a > .title", ":is(h1, h2)", "main :where(.x, .title):not(.y)", "*", "#top", "p, .big"]) assert.equal(couldMatch(h1, s), true, s);
  for (const s of ["h2", ".title p", ":is(h2, .lead)", ".title :where(a, [rel~=home])", "h1::before", "[data-a='h1, .title']"]) assert.equal(couldMatch(h1, s), false, s);
});

test("page-model: lengths at 1440 x 900", () => {
  for (const [v, px] of [["4rem", 64], ["clamp(3rem, 9vw, 8rem)", 128], ["calc(2rem + 4vw)", 89.6], ["min(20vh, 10rem)", 160], ["2em", 40]]) assert.ok(Math.abs(lengthPx(v, 20) - px) < 0.01, v + " " + lengthPx(v, 20));
  for (const v of ["large", "var(--x)", "calc(1rem +"]) assert.equal(lengthPx(v), null, v);
});

test("check.mjs: reports the finish, leaves working screens alone, and a note does not change the exit code", () => {
  const dir = mkdtempSync(join(tmpdir(), "cxc-finish-"));
  const check = (html, ...a) => { const f = join(dir, "index.html"); writeFileSync(f, html); return spawnSync(process.execPath, [join(scripts, "check.mjs"), f, ...a], { encoding: "utf8", timeout: 120000 }); };
  try {
    const thin = check(page(SYSTEM, KETTLE));
    assert.match(thin.stdout, /WARN FE-ASSET-SKETCH-01/); assert.match(thin.stdout, /WARN FE-TYPEFACE-01/); assert.equal(thin.status, 2, thin.stdout);
    assert.doesNotMatch(check(page(SYSTEM, KETTLE), "--app").stdout, /FE-TYPEFACE|FE-ASSET-SKETCH/);
    const open = check(page(OWN, '<canvas></canvas><script src="app.js"></script>'));
    assert.match(open.stdout, /NOT_RUN typeface of the headline/); assert.equal(open.status, 0, open.stdout);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
