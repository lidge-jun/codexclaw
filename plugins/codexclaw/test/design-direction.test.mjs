// design-direction.test.mjs: what an agent reads before it builds, by task.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const skills = join(dirname(fileURLToPath(import.meta.url)), "..", "skills");
const design = join(skills, "dev-design");
const text = (file) => readFileSync(file, "utf8");
const size = (paths) => paths.reduce((n, p) => n + statSync(join(design, p)).size, 0);
const router = () => text(join(design, "SKILL.md"));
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
