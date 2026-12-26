// design-direction.test.mjs: a short route to the first build, one home per topic, no look recipes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const skills = join(dirname(fileURLToPath(import.meta.url)), "..", "skills");
const design = join(skills, "dev-design");
const text = (file) => readFileSync(file, "utf8");
const size = (paths) => paths.reduce((n, p) => n + statSync(join(design, p)).size, 0);
const router = text(join(design, "SKILL.md"));
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
const docs = (dir) => walk(dir).filter((f) => /\.(md|ya?ml)$/.test(f));
const section = (n) => router.split(/^## /m).find((s) => s.startsWith(n + "."));

const LANDING = ["SKILL.md", "references/direction/direction-process.md", "references/copy/copy-process.md"];
const APP = ["SKILL.md", "references/build/app-screens.md"];

test("a landing page and an app screen read little before the first build", () => {
  assert.ok(size(LANDING) <= 15000, String(size(LANDING)));
  assert.ok(size(APP) <= 10000, String(size(APP)));
  for (const p of LANDING.slice(1)) assert.ok(section(3).includes(p), p);
  assert.ok(section(1).includes(APP[1]));
});

test("the list of unwanted signs is read only after the page was looked at", () => {
  for (const n of [1, 2, 3, 4]) assert.doesNotMatch(section(n), /anti-slop\.md/, "step " + n);
  assert.match(section(5), /anti-slop\.md/);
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

test("a direction is compared with the habit version, and the critic checks that first", () => {
  const process = text(join(design, LANDING[1]));
  const step = (n) => process.split(/^## /m).find((s) => s.startsWith(n + ".")).replace(/\s+/g, " ");
  assert.match(step(2), /only the brief, without this skill/);
  assert.match(step(3), /differ in where the main regions sit/);
  assert.match(step(4), /habit version region by region/);
  assert.match(step(6), /Memorable element:/);
  const questions = step(7).slice(step(7).indexOf("in this order:"));
  assert.match(questions, /^in this order: - Does the first viewport still have the habit skeleton\?/);
});

test("copy starts from facts and the design record sets the order", () => {
  const copy = text(join(design, LANDING[2]));
  assert.match(copy, /1\. \*\*List the facts\.\*\*/);
  assert.match(copy, /design record decides the first view and the order/);
});
