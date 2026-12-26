// design-direction.test.mjs: a short route to the first build, one home per topic, no look recipes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const skills = join(dirname(fileURLToPath(import.meta.url)), "..", "skills");
const design = join(skills, "dev-design");
const text = (file) => readFileSync(file, "utf8");
const chars = (paths) => paths.reduce((n, p) => n + text(join(design, p)).length, 0);
const router = text(join(design, "SKILL.md"));
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
const docs = (dir) => walk(dir).filter((f) => /\.(md|ya?ml)$/.test(f));
const section = (n) => router.split(/^## /m).find((s) => s.startsWith(n + "."));

const DIRECTION = "references/direction/direction-process.md", APP = "references/build/app-screens.md";
const PAGE_EXISTS = "\n## When the page exists";
/** Markdown files a text links to, relative to the skill. */
const links = (from, body) => [...body.matchAll(/\]\(([^)#]+\.md)/g)].map((m) => relative(design, join(design, dirname(from), m[1])));

test("a persuading page and a working screen read little before the first build", () => {
  // Limits are the sizes of these sets before 2026-12-26, in characters. They may only go down.
  assert.ok(chars(["SKILL.md", DIRECTION]) <= 12733, String(chars(["SKILL.md", DIRECTION])));
  assert.ok(chars(["SKILL.md", APP]) <= 9283, String(chars(["SKILL.md", APP])));
});

test("before the page exists SKILL.md sends the reader to one file per surface", () => {
  const [before, after] = router.split(PAGE_EXISTS);
  assert.deepEqual(links("SKILL.md", section(1)), [DIRECTION, APP]);
  assert.deepEqual(links("SKILL.md", before).filter((p) => ![DIRECTION, APP].includes(p)), ["references/build/anti-slop.md"]);
  assert.match(section(4), /anti-slop\.md/);
  for (const p of ["references/build/seo-baseline.md", "references/build/korea-2026.md", "references/index.md"]) assert.ok(links("SKILL.md", after).includes(p), p);
  // The two files read before building must not open a chain of further reading.
  for (const p of [DIRECTION, APP]) assert.deepEqual(links(p, text(join(design, p))), [], p);
});

test("every reference is reachable from SKILL.md, the topic index or the stack index", () => {
  const hubs = ["SKILL.md", "references/index.md", "references/stack-index.md", "references/copy/copy-process.md"];
  const linked = new Set(hubs.flatMap((h) => [...text(join(design, h)).matchAll(/\]\(([^)#]+\.md)/g)]
    .map((m) => join(dirname(join(design, h)), m[1]))));
  const lost = docs(join(design, "references")).filter((f) => !linked.has(f)).map((f) => relative(design, f));
  assert.deepEqual(lost.filter((f) => !hubs.includes(f)), []);
  for (const f of linked) assert.ok(existsSync(f), f);
});

test("removed look recipes stay removed, including plain-text mentions", () => {
  const gone = /UX-DEFAULT-ISM-01|UX-DIAL-PRESET-01|UX-IMAGE-FIRST-01|UX-CONCEPT-GEN-01|UX-INTENT-01|UX-AUDIENCE-01|UX-TYPE-01|FE-HERO-LIGHT-CENTER-01|FE-IMAGE-ANCHOR-ROTATION-01|DESIGN_VARIANCE|MOTION_INTENSITY|VISUAL_DENSITY|Design\s+Read|landing floor|element ledger|intent-discovery|design-read|concept-exploration|design-isms|design-trends|product-personalities|compositional-patterns|layout-macrostructures|design-award-sources|korean-design-vocabulary|iterative-design|prototype-variants|design-intake|section-level-sourcing|anti-slop-enforcement/;
  for (const f of docs(skills)) assert.doesNotMatch(text(f), gone, f);
});

test("shipped skills do not name the owner's reference site or the comparison briefs", () => {
  for (const f of docs(skills)) assert.doesNotMatch(text(f), /trygoat|umbrella|우산|blood bank|혈액|courier|maccy|잎집/i, f);
});

test("a direction is chosen from three finished first screens, and the critic is asked for a preference first", () => {
  const process = text(join(design, DIRECTION));
  const step = (n) => process.split(/^## /m).find((s) => s.startsWith(n + ".")).replace(/\s+/g, " ");
  assert.match(step(2), /calculators, tables and tool demos go below, unless the brief asks/);
  assert.match(step(3), /real words, pictures and colors\. They differ in composition, in scale and in where the color areas lie/);
  assert.match(step(4), /1440 x 900 and 390 x 844 and look at them side by side/);
  assert.match(step(4), /Without a browser, say that you chose without seeing them/);
  const questions = step(7).slice(step(7).indexOf("in this order:"));
  assert.match(questions, /^in this order: - Which one would you choose, and what attracts you\?/);
});

test("a familiar layout is allowed, and nothing is chosen from grey boxes", () => {
  const gone = /habit (version|layout|skeleton)|gr[ae]y[- ]box|everything around it stays quiet|layout you would build by habit/i;
  for (const f of docs(design)) assert.doesNotMatch(text(f), gone, f);
});

test("a working screen shows one urgent item first and levels by more than color", () => {
  const urgent = text(join(design, APP)).split(/^## /m).find((s) => s.startsWith("What is urgent")).replace(/\s+/g, " ");
  assert.match(urgent, /\*\*One item comes first\*\*/);
  assert.match(urgent, /State never depends on color alone/);
});

test("copy starts from facts and the first screen holds the offer", () => {
  const copy = text(join(design, "references/copy/copy-process.md"));
  assert.match(copy, /1\. \*\*List the facts\.\*\*/);
  assert.match(copy, /first screen holds the offer and one action/);
});
