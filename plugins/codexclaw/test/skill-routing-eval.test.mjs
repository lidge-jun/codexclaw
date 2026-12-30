import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BUDGET,
  checkPromptArchitecture,
  extractTriggers,
  frontmatterDescription,
  yamlScalar,
} from "../scripts/check-prompt-architecture.mjs";

const pluginRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const skillsDir = join(pluginRoot, "skills");

function loadSkillCatalog() {
  const implicit = new Map();
  const explicitAlias = new Map();
  for (const folder of readdirSync(skillsDir).sort()) {
    const dir = join(skillsDir, folder);
    const skillMd = join(dir, "SKILL.md");
    if (!statSync(dir).isDirectory() || !existsSync(skillMd)) continue;
    const raw = readFileSync(skillMd, "utf8");
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(raw)?.[1] ?? "";
    const skillName = yamlScalar(fm, "name");
    explicitAlias.set(folder.toLowerCase(), folder);
    if (skillName) explicitAlias.set(skillName.toLowerCase(), folder);
    const yaml = join(dir, "agents", "openai.yaml");
    if (!existsSync(yaml)) continue;
    if (yamlScalar(readFileSync(yaml, "utf8"), "allow_implicit_invocation") !== "true") continue;
    implicit.set(folder, extractTriggers(frontmatterDescription(raw)));
  }
  return { implicit, explicitAlias };
}

function matchTrigger(prompt, token) {
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (/^[a-z0-9 _/-]+$/i.test(token)) {
    return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i").test(prompt);
  }
  return prompt.toLowerCase().includes(token.toLowerCase());
}

function explicitMention(prompt, explicitAlias) {
  for (const m of prompt.matchAll(/\$(?:codexclaw:)?([a-z0-9][a-z0-9-]*)/gi)) {
    const folder = explicitAlias.get(m[1].toLowerCase());
    if (folder) return folder;
  }
  return null;
}

function routePrompt(prompt, catalog, { omitSkillDescriptions = false } = {}) {
  const explicit = explicitMention(prompt, catalog.explicitAlias);
  if (explicit) return explicit;
  if (omitSkillDescriptions) return null;

  const candidates = [];
  for (const [skill, tokens] of catalog.implicit) {
    const matched = tokens.filter((tok) => matchTrigger(prompt, tok));
    if (matched.length === 0) continue;
    let maxLen = 0;
    let maxWords = 0;
    for (const tok of matched) {
      if (tok.length > maxLen) maxLen = tok.length;
      const words = tok.trim().split(/\s+/).length;
      if (words > maxWords) maxWords = words;
    }
    candidates.push({ skill, maxLen, maxWords, count: matched.length });
  }
  if (candidates.length === 0) return null;
  candidates.sort((a, b) =>
    (b.maxLen - a.maxLen)
    || (b.maxWords - a.maxWords)
    || (b.count - a.count)
    || a.skill.localeCompare(b.skill),
  );
  return candidates[0].skill;
}

test("every shipped SKILL.md is <= 7,900 bytes (Codex 8KB truncation safe)", () => {
  const result = checkPromptArchitecture({ pluginRoot });
  const sizes = Object.entries(result.sizes);
  assert.ok(sizes.length > 0, "no shipped SKILL.md files found");
  for (const [name, bytes] of sizes) {
    assert.ok(bytes <= 7900, `${name}/SKILL.md is ${bytes}B (exceeds 7900B cap)`);
    assert.ok(bytes <= (BUDGET.router[name] ?? BUDGET.router.default), `${name} exceeds configured router budget`);
  }
});

test("zero orphan .md files under any skill references/ or reference/", () => {
  const result = checkPromptArchitecture({ pluginRoot });
  assert.deepEqual(result.orphans, [], `orphan reference files: ${result.orphans.join(", ")}`);
});

test("implicit skills have disjoint triggers and route prompts with deterministic 1-winner disambiguation", () => {
  const result = checkPromptArchitecture({ pluginRoot });
  assert.deepEqual(result.triggerOverlaps, [], `trigger overlaps: ${JSON.stringify(result.triggerOverlaps)}`);
  const catalog = loadSkillCatalog();
  assert.equal(catalog.implicit.size, 5);

  const positiveCases = [
    ["Please fix the crash in parser.ts", "dev"],
    ["Can you refactor this helper and open a stacked PR?", "dev"],
    ["Redesign the landing page with responsive Tailwind styles", "dev-design"],
    ["랜딩 페이지 디자인 좀 깔끔하게 다듬어줘", "dev-design"],
    ["Recall what we decided in our previous session", "recall"],
    ["지난번 세션에서 했던 작업 기억나?", "recall"],
    ["Let's plan this migration using PABCD", "pabcd"],
    ["요구사항 정리부터 단계별로 진행하자", "pabcd"],
    ["Run HOTL mode and continue until done", "loop"],
    ["끝까지 해줘 루프 돌려", "loop"],
  ];
  for (const [prompt, expected] of positiveCases) {
    assert.equal(routePrompt(prompt, catalog), expected, `prompt "${prompt}"`);
  }

  const nearMissCases = [
    ["Run repeated PABCD cycles until tests pass", "loop"],
    ["Do a chat search for our release checklist", "recall"],
    ["Run a memory search on the auth decision", "recall"],
  ];
  for (const [prompt, expected] of nearMissCases) {
    assert.equal(routePrompt(prompt, catalog), expected, `near-miss "${prompt}"`);
  }

  const explicitCases = [
    ["$cxc-interview fix the crash in parser.ts", false, "interview"],
    ["$cxc-qa refactor this helper", false, "qa"],
    ["$cxc-search look up the latest React 19 docs and changelog", false, "search"],
    ["$cxc-search 최신 가격 정보 웹검색해서 찾아줘", true, "search"],
    ["$cxc-interview clarify requirements", true, "interview"],
    ["$codexclaw:cxc-loop continue until done", true, "loop"],
    ["$cxc-dev-security review auth flow", true, "dev-security"],
    ["Please fix the crash in parser.ts", true, null],
  ];
  for (const [prompt, omitSkillDescriptions, expected] of explicitCases) {
    assert.equal(
      routePrompt(prompt, catalog, { omitSkillDescriptions }),
      expected,
      `explicit/omit=${omitSkillDescriptions} prompt "${prompt}"`,
    );
  }

  const negativeCases = [
    "Good morning, how is the weather in Seoul?",
    "Explain what a closure is in JavaScript.",
    "Summarize this paragraph in two sentences.",
    "Look up the latest React 19 docs and changelog",
  ];
  for (const prompt of negativeCases) {
    assert.equal(routePrompt(prompt, catalog), null, `negative prompt "${prompt}" should not trigger implicit skills`);
  }
});
