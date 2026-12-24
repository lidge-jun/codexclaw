// design-direction.test.mjs: one direction process, no look recipes, short reading sets.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const skills = join(dirname(fileURLToPath(import.meta.url)), "..", "skills");
const design = join(skills, "dev-design");
const text = (file) => readFileSync(file, "utf8");
const size = (paths) => paths.reduce((n, p) => n + statSync(join(design, p)).size, 0);
const router = () => text(join(design, "SKILL.md"));
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
const docs = (dir) => walk(dir).filter((f) => /\.(md|ya?ml)$/.test(f));
// The "Before building" cell of one row in the reading order table.
const before = (task) => router().split("\n").find((l) => l.startsWith("| " + task + " |")).split("|")[2];

test("an app screen reads its short set first and the defect list later", () => {
  const app = ["SKILL.md", "references/build/routing-defaults.md", "references/build/crud-ui.md"];
  assert.ok(size(app) <= 11800, String(size(app)));
  for (const p of app.slice(1)) assert.ok(before("App screen").includes(p), p);
  assert.doesNotMatch(before("App screen"), /anti-slop/);
});

test("a small fix opens one reference and no process or defect list", () => {
  assert.match(before("Small fix"), /one reference/);
  assert.doesNotMatch(before("Small fix"), /\]\(/);
});

test("removed look recipes stay removed, including plain-text mentions", () => {
  const gone = /UX-DEFAULT-ISM-01|UX-DIAL-PRESET-01|UX-IMAGE-FIRST-01|UX-CONCEPT-GEN-01|UX-INTENT-01|UX-AUDIENCE-01|UX-TYPE-01|FE-HERO-LIGHT-CENTER-01|FE-IMAGE-ANCHOR-ROTATION-01|DESIGN_VARIANCE|MOTION_INTENSITY|VISUAL_DENSITY|Design\s+Read|landing floor|element ledger|intent-discovery|design-read|concept-exploration|design-isms|design-trends|product-personalities|compositional-patterns|layout-macrostructures|design-award-sources|korean-design-vocabulary|iterative-design|prototype-variants|design-intake|section-level-sourcing|anti-slop-enforcement/;
  for (const f of docs(skills)) assert.doesNotMatch(text(f), gone, f);
});

test("shipped skills do not name the owner's reference site", () => {
  for (const f of docs(skills)) assert.doesNotMatch(text(f), /trygoat/i, f);
});

test("directions are compared as box layouts and the critic checks the habit skeleton first", () => {
  const process = join(design, "references/direction/direction-process.md");
  assert.ok(statSync(process).size <= 6325, String(statSync(process).size));
  const step = (n) => text(process).split(/^## /m).find((s) => s.startsWith(n + ".")).replace(/\s+/g, " ");
  assert.match(step(2), /one fresh low-cost subagent only the brief, without this skill, the record or your ideas/);
  assert.match(step(2), /box layout it would build at 1440 and 390 px, positions and order only/);
  assert.match(step(2), /Without a subagent, .* had not read this file, and say so in the record/);
  assert.match(step(3), /grey box layout at 1440 and 390 px/);
  assert.match(step(3), /differ in where the main regions sit, not only in picture, copy or color/);
  assert.match(step(4), /layout from step 2, region by region.*same main regions in the same places/);
  assert.match(step(4), /data-heavy screen usefulness wins: .* record that openly instead of calling it new/);
  assert.match(step(3), /data-heavy app screen.*working order of the job/);
  assert.match(step(4), /Rework a direction once .* choose the most specific one and record its weakness/);
  assert.match(step(4), /skeleton comes from the scene while the main task stays clear/);
  assert.match(step(7), /the habit layout and the captures/);
  const questions = step(7).slice(step(7).indexOf("in this order:"));
  assert.match(questions, /^in this order: - Does the first viewport still have the habit skeleton\?.*returns to step 3 before any polishing/);
  assert.match(before("App screen"), /data-heavy screen with an open layout adds \[finding a direction\]/);
});

test("no other text sets the page structure or a preset look", () => {
  const copy = text(join(design, "references/copy/copy-process.md"));
  assert.match(copy, /design record decides the first view and the order/);
  assert.doesNotMatch(copy, /Order sections by|hero: headline|sits next to the product visual/);
  for (const p of ["layout-discipline.md", "mobile-ux.md"]) {
    const hero = text(join(design, "references/build", p)).split(/^##+ /m).find((s) => /^(Hero\n|Mobile Hero)/.test(s));
    assert.match(hero, /390 px layout in the design record/, p);
    assert.doesNotMatch(hero, /text-3xl|60vh|stack/i, p);
  }
  assert.doesNotMatch(text(join(skills, "pabcd/references/catalog-discovery.yaml")), /implies_token/);
});

test("shipped skills do not name the comparison briefs", () => {
  for (const f of docs(skills)) assert.doesNotMatch(text(f), /umbrella|우산|blood bank|혈액|courier/i, f);
});

test("a landing page reads the direction process first, within its byte cap", () => {
  const landing = ["SKILL.md", "references/direction/direction-process.md", "references/copy/copy-process.md",
    "references/copy/copy-registers.md", "references/build/routing-defaults.md",
    "references/build/aesthetics.md", "references/build/layout-discipline.md"];
  assert.ok(size(landing) <= 46000, String(size(landing)));
  const row = before("Landing or brand page");
  for (const p of landing.slice(1)) assert.ok(row.includes(p), p);
  assert.ok(row.trimStart().startsWith("[Finding a direction]"), row);
  assert.doesNotMatch(row, /anti-slop/);
});
