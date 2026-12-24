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
