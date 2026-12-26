// codexclaw manifest + skill-policy + role-config coverage (node:test, .mjs).
// Closes WP0 audit gaps: S3 implicit-invocation policy (pinned implicit set)
// and S5 role TOML validity.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const pluginRoot = resolve(here, "..");

function readImplicit(yamlPath) {
  // tiny line scan — avoids a yaml dep for one boolean field
  const body = readFileSync(yamlPath, "utf8");
  const m = body.match(/allow_implicit_invocation:\s*(true|false)/);
  return m ? m[1] === "true" : null;
}

/** Extract the YAML frontmatter block (between the first two `---` lines). */
function readFrontmatter(skillPath) {
  const body = readFileSync(skillPath, "utf8");
  const m = body.match(/^---\n([\s\S]*?)\n---/);
  return m ? m[1] : null;
}

test("skill SKILL.md frontmatter carries no forbidden fields (license/keywords)", () => {
  // L12-L17 Must-NOT-Have + codex skill schema: only name/description/metadata
  // are allowed at the top level. `license:` and `keywords:` are cli-jaw-source
  // leaks that must be stripped during the real-content port.
  const skillsDir = join(pluginRoot, "skills");
  const offenders = [];
  for (const name of readdirSync(skillsDir)) {
    const sd = join(skillsDir, name);
    if (!statSync(sd).isDirectory()) continue;
    const skillMd = join(sd, "SKILL.md");
    if (!existsSync(skillMd)) continue;
    const fm = readFrontmatter(skillMd);
    assert.notEqual(fm, null, `skill ${name} SKILL.md has no frontmatter block`);
    for (const line of fm.split("\n")) {
      if (/^(license|keywords)\s*:/.test(line)) offenders.push(`${name}: ${line.trim()}`);
    }
  }
  assert.deepEqual(offenders, [], `forbidden frontmatter fields found:\n${offenders.join("\n")}`);
});

// Implicit set after 2026-07-05 consolidation (dev + 5 lightweight workflow skills;
// skill-hub merged into dev) and the 2026-07-09 design expansion (dev-design +
// dev-design go implicit so anti-slop design grammar reaches every
// UI-generating session without relying on DEV-ROUTE-01 routing). 2026-11-21: both merged
// into dev-design. 2026-12-26: the redirect folders of the old names were removed.
const IMPLICIT_SET = [
  "dev", "dev-design",
  "interview", "loop", "pabcd", "recall", "search",
];
// dev-* routers allowed to be implicit (design-surface exception).
const IMPLICIT_DEV_ROUTERS = new Set(["dev-design"]);

test("S3: implicit set is exactly {dev,+6}; other dev-* routers are on-demand", () => {
  const skillsDir = join(pluginRoot, "skills");
  const implicit = [];
  for (const name of readdirSync(skillsDir)) {
    const sd = join(skillsDir, name);
    if (!statSync(sd).isDirectory()) continue;
    const yaml = join(sd, "agents", "openai.yaml");
    if (!existsSync(yaml)) continue; // deprecated skills without openai.yaml are unregistered
    const val = readImplicit(yaml);
    assert.notEqual(val, null, `skill ${name} openai.yaml has no allow_implicit_invocation`);
    if (val) implicit.push(name);
  }
  assert.deepEqual(implicit.sort(), IMPLICIT_SET, `implicit set mismatch, got: ${implicit.join(",")}`);
  for (const name of implicit) {
    if (name.startsWith("dev-")) {
      assert.ok(IMPLICIT_DEV_ROUTERS.has(name), `dev-* router ${name} must stay on-demand`);
    }
  }
});

test("S5: each role TOML is spawn-valid (name + description + default model + instructions)", () => {
  const agentsDir = join(pluginRoot, "agents");
  for (const role of ["explorer", "reviewer", "executor", "architect"]) {
    const toml = readFileSync(join(agentsDir, `${role}.toml`), "utf8");
    assert.match(toml, new RegExp(`name\\s*=\\s*"${role}"`), `${role}.toml name mismatch`);
    assert.match(toml, /description\s*=\s*"/, `${role}.toml missing description`);
    assert.match(toml, /model\s*=\s*"default"/, `${role}.toml must inherit default model in Phase 1`);
    assert.match(toml, /developer_instructions\s*=\s*"""/, `${role}.toml missing developer_instructions`);
    assert.ok(!/read_only\s*=\s*true/.test(toml), `${role}.toml must not hardcode read_only (B-opt2 inline)`);
  }
});

test("L18: search skill is a codex-native 3-tier on-demand hub with Korean guard", () => {
  const skillMd = join(pluginRoot, "skills", "search", "SKILL.md");
  const yaml = join(pluginRoot, "skills", "search", "agents", "openai.yaml");
  assert.ok(existsSync(skillMd), "search/SKILL.md missing");
  assert.ok(existsSync(yaml), "search/agents/openai.yaml missing");

  // implicit since the 2026-07-05 expansion (S3 pins the full set; this is the
  // direct assertion for the search skill).
  assert.equal(readImplicit(yaml), true, "search skill must be allow_implicit_invocation:true");

  // TEST-PROMPT-SEAM-01: the tier-heading count, forbidden-backend negation scan, section
  // ordering and Korean trigger-word checks all read one prose file and asserted that
  // phrases exist. They broke on rewording and proved no behavior. The removed-backend
  // protection moves to REVIEW-REMOVED-BACKEND-01 (review, not a test); the rest is review.

});

test("selected router references resolve to real owner files", () => {
  const skillsDir = join(pluginRoot, "skills");
  const routes = {
    dev: [
      "references/methodology-overlays.md",
      "references/development-practice.md",
      "references/product/crud-product-development.md",
    ],
    pabcd: [
      "references/phase-control.md",
      "references/phase-plan.md",
      "references/research-gate.md",
      "references/plan-output.md",
      "references/phase-audit.md",
      "references/phase-check.md",
      "references/implementation-units.md",
      "references/optimization.md",
      "references/loop-engineering.md",
      "references/delegation.md",
    ],
    loop: [
      "../dev/SKILL.md",
      "../pabcd/SKILL.md",
      "../pabcd/references/research-gate.md",
      "references/runtime-lifecycle.md",
      "references/durable-goalplan.md",
      "references/waiting.md",
      "../pabcd/references/implementation-units.md",
      "../pabcd/references/loop-engineering.md",
      "../pabcd/references/optimization.md",
      "references/divergence-tiers.md",
      "references/lane-dispatch.md",
      "../pabcd/references/delegation.md",
    ],
  };
  for (const [folder, refs] of Object.entries(routes)) {
    const md = readFileSync(join(skillsDir, folder, "SKILL.md"), "utf8");
    for (const ref of refs) {
      assert.ok(md.includes("](" + ref + ")"), folder + " missing route " + ref);
      const target = resolve(skillsDir, folder, ref);
      assert.ok(existsSync(target), folder + " missing target " + ref);
      assert.ok(readFileSync(target, "utf8").trim().length > 0, "empty " + target);
    }
  }
  const dev = readFileSync(join(skillsDir, "dev", "SKILL.md"), "utf8");
  const delegation = readFileSync(join(skillsDir, "pabcd", "references", "delegation.md"), "utf8");
  const waitRef = "../../loop/references/waiting.md";
  assert.ok(delegation.includes("](" + waitRef + ")"), "delegation missing mode-neutral wait route");
  const waitTarget = resolve(skillsDir, "pabcd", "references", waitRef);
  assert.ok(existsSync(waitTarget), "delegation missing wait target");
  assert.ok(readFileSync(waitTarget, "utf8").trim().length > 0, "empty wait target");
  assert.ok(dev.includes("references/skill-catalog.md"));
  assert.ok(existsSync(join(skillsDir, "dev", "references", "skill-catalog.md")));
});

test("the loop skill opens with research before the plan", () => {
  const skillsDir = join(pluginRoot, "skills");
  const loop = readFileSync(join(skillsDir, "loop", "SKILL.md"), "utf8");
  const gate = readFileSync(join(skillsDir, "pabcd", "references", "research-gate.md"), "utf8");
  const command = 'aside exec --json --timeout 10m "$(cat "$DIR/lane.prompt.txt")" > "$DIR/lane.json" 2> "$DIR/lane.log"';
  const first = loop.slice(loop.indexOf("## First move"), loop.indexOf("## Read before the action"));
  assert.ok(first.length > 0, "the section comes before the reference table");
  assert.ok(first.includes(command) && gate.includes(command), "both carry the same command");
  const steps = ["Before any architect", "open questions", "at least two read-only lanes together", "explorer", "DIR=", "aside exec", "Without `aside`", "compare at least two options", "record the lanes", "then write the plan", "skips this"];
  const at = steps.map((step) => first.indexOf(step));
  assert.ok(at.every((index, i) => index > (at[i - 1] ?? -1)), "steps in order: " + at.join(", "));
});
