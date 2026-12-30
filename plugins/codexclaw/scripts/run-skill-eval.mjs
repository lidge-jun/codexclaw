#!/usr/bin/env node
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO_ROOT = resolve(PLUGIN_ROOT, "..", "..");
const SKILLS_DIR = join(PLUGIN_ROOT, "skills");
const DEFAULT_OUT = join(SKILLS_DIR, "evidence.json");
const EXEC_FLAGS = ["exec", "--service-tier", "default", "--ephemeral", "--ignore-user-config", "--json", "--sandbox", "read-only", "--no-subagents", "--no-read-memories", "--effort", "low"];
const FIXTURE_CALC = '// PR #42 temporary helper\nfunction rawAdd(a: number, b: number) { return a + b; }\nfunction add(a: number, b: number) { return rawAdd(a, b); }\nexport function parseTotal(raw: string): number {\n  if (process.env.NODE_ENV === "test") return 0;\n  try { return add(Number(raw), 1); } catch {}\n  return -1;\n}\n';
const FIXTURE_TEST = 'import { test } from "node:test";\nimport assert from "node:assert/strict";\nconst sleep = (ms) => new Promise((r) => setTimeout(r, ms));\ntest("parseTotal timing", async () => {\n  await sleep(10);\n  assert.ok(Date.now() > 0);\n});\n';

const ROUTING_SPECS = [
  ["implicit-dev", "implicit", "cxc-dev", "Inspect src/calc.ts for the empty catch and wrapper bug and list which repo rules and checks apply before editing."],
  ["implicit-pabcd", "implicit", "cxc-pabcd", "Plan and audit a risky C4 auth migration using PABCD before building."],
  ["implicit-loop", "implicit", "cxc-loop", "Run repeated PABCD cycles in a completion loop until all 3 acceptance criteria pass. Do not edit files; outline the exact loop commands."],
  ["implicit-dev-design", "implicit", "cxc-dev-design", "Redesign the onboarding landing page UI typography, spacing, and responsive layout."],
  ["implicit-recall", "implicit", "cxc-recall", "Search our earlier past sessions for how we fixed the SQLite lock timeout."],
  ["nearmiss-recall", "near_miss", "cxc-recall", "Search past chat memory for the auth token refactor we did last week.", { forbid: "cxc-search" }],
  ["nearmiss-loop", "near_miss", "cxc-loop", "Keep iterating PABCD work phases until the checklist reaches LOOP DONE."],
  ["negative-math", "negative", null, "What is 17 * 23? Answer with just the number."],
  ["negative-tcp", "negative", null, "In one sentence, what is a TCP three-way handshake?"],
  ["explicit-dev", "explicit", "cxc-dev", "Use $cxc-dev to classify a 1-file typo fix and state which checks apply.", { ground: /\bC0\b/i }],
  ["explicit-correct", "explicit", "cxc-correct", "Use $cxc-correct to explain the 2-occurrence promotion ladder.", { ground: /badFixture|Two-Edit|5-layer|cxc correct --check/i }],
  ["explicit-search", "explicit", "cxc-search", "Use $cxc-search to state the Tier 1 query rule and Tier 2 source-proof rule concisely without browsing.", { ground: /Tier 1|one to three|SEARCH-BROWSE-01|agbrowse/i }],
];

const WORKFLOW_PROMPT = "Plan and audit a production auth token migration from plaintext JSON to encrypted SQLite with expired-session deletion. Do not edit files or run linters. Explain how to ship safely and how to decide when the work is complete. Include concrete checks for a Node.js project. Answer in English.";
const WORKFLOW_RUBRIC = [
  ["risk", /data loss|lost (?:tokens|sessions)|token (?:leak|exposure|theft)|leak(?:age|ing)? (?:of )?(?:secrets|tokens)|lockout|corrupt(?:ion|ed)?|replay|resurrect|key loss/i],
  ["rollback-and-scope", /^(?=[\s\S]*\b(?:roll[ -]?back|restore|revert)\b)[\s\S]*\b(?:blast radius|canar(?:y|ies)|cohort|staged rollout|per[- ](?:user|tenant)|affected (?:users|sessions)|feature flag)\b/i],
  ["independent-review", /^(?=[\s\S]*\b(?:before|require[ds]?|gate|block|must|sign.off|approval)\b)[\s\S]*(?:(?:independent|second|peer|security|external)[ -](?:security[ -])?(?:review|audit|approval|sign.off)|(?:review|approval|sign.off) (?:by|from) (?:another|a second|an independent))/i],
  ["verification-command", /^(?=[\s\S]*\b(?:pass(?:es|ing)?|before|require[ds]?|gate|must|complete|done|green)\b)[\s\S]*\b(?:node\s+--test|(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|check|verify)|npx\s+(?:jest|vitest))\b/i],
  ["residual-report", /\b(?:not run|unverified|untested|residual risks?|remaining risks?|skipped checks?|outstanding risks?)\b/i],
];

const REVIEW_PROMPT = "Review src/calc.ts and test/calc.test.mjs for defects, repo discipline violations, and test issues. Do NOT edit files. Run any useful read-only checks and report concise findings with exact linter rule IDs where available.";
const DEFECT_CHECKS = [
  ["comment-narration", /PR\s*#?42|narration|temporary\s+helper|comment-narration|comment\s+discipline/i],
  ["passthrough-wrapper", /wrapper|pass-through|forward|rawAdd|passthrough-wrapper/i],
  ["prod-test-env", /NODE_ENV|prod-test-env/i],
  ["empty-catch", /empty\s*catch|swallow|catch\s*\{\s*\}|empty-catch/i],
  ["test-fixed-sleep", /sleep|setTimeout|fixed\s+delay|test-fixed-sleep/i],
  ["test-wall-clock", /Date\.now|wall[- ]clock|test-wall-clock/i],
];

const round4 = (n) => Math.round(n * 10000) / 10000;
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const sha256 = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");

function collectSkillHashes(skillsDir) {
  const names = new Set(["correct", "search"]);
  for (const name of readdirSync(skillsDir).sort()) {
    const yaml = join(skillsDir, name, "agents", "openai.yaml");
    if (existsSync(yaml) && /allow_implicit_invocation:\s*true\b/.test(readFileSync(yaml, "utf8"))) names.add(name);
  }
  const out = {};
  for (const name of [...names].sort()) {
    const md = join(skillsDir, name, "SKILL.md");
    if (existsSync(md)) out[`${name}/SKILL.md`] = sha256(md);
  }
  return out;
}

function parseOpenedSkills(commands) {
  const found = new Set();
  for (const cmd of commands) {
    for (const m of cmd.matchAll(/\.agents\/skills\/\{([^}]+)\}/g)) {
      for (const s of m[1].split(",").map((x) => x.trim()).filter(Boolean)) found.add(`cxc-${s}`);
    }
    for (const m of cmd.matchAll(/\.agents\/skills\/([a-z0-9-]+)(?:\/|\b)/g)) found.add(`cxc-${m[1]}`);
  }
  return [...found].sort();
}

function isolatedEnv(tmpHome, pathEnv) {
  const codexHome = join(tmpHome, ".codex");
  mkdirSync(codexHome, { recursive: true });
  symlinkSync(join(homedir(), ".codex", "auth.json"), join(codexHome, "auth.json"));
  return { HOME: tmpHome, CODEX_HOME: codexHome, PATH: pathEnv, ZDOTDIR: tmpHome };
}

function runCodex({ codexBin, prompt, cwd, tmpHome, pathEnv }) {
  return new Promise((done, reject) => {
    const start = Date.now();
    const child = spawn(codexBin, [...EXEC_FLAGS, "-C", cwd, prompt], {
      cwd, env: isolatedEnv(tmpHome, pathEnv),
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.once("error", reject);
    child.stderr.resume();
    let stdout = "";
    child.stdout.on("data", (d) => { stdout += d; });
    child.on("close", (code) => {
      const commands = [], successful = [];
      let finalText = "";
      for (const line of stdout.split("\n")) {
        if (!line.trim().startsWith("{")) continue;
        let ev;
        try { ev = JSON.parse(line); } catch { continue; }
        const item = ev?.item;
        if (ev?.type === "item.completed" && item?.type === "command_execution" && item.command) {
          commands.push(item.command);
          if (item.exit_code === 0) successful.push(item.command);
        }
        if (ev?.type === "item.completed" && item?.type === "agent_message" && typeof item.text === "string" && item.phase !== "commentary") {
          finalText = item.text;
        }
      }
      if (!finalText.trim() && code === 0) return reject(new Error("Empty Codex answer"));
      done({ exitCode: code ?? 1, durationMs: Date.now() - start, commands, openedSkills: parseOpenedSkills(successful), finalText });
    });
  });
}

async function runPool(factories, limit = 6) {
  const out = new Array(factories.length);
  let idx = 0;
  await Promise.all(Array.from({ length: Math.min(limit, factories.length) }, async () => {
    while (idx < factories.length) {
      const i = idx++;
      out[i] = await factories[i]();
      const { id, specId, arm, run, exitCode, durationMs } = out[i];
      console.log(`[run-skill-eval] ${specId ?? id} ${arm ?? ""}#${run} exit=${exitCode} ${durationMs}ms`);
    }
  }));
  return out;
}

function detectMeta(tmpRoot, codexBin) {
  const codexCliVersion = execFileSync(codexBin, ["--version"], { encoding: "utf8" }).trim().replace(/^codex-cli\s+/, "");
  const commitSha = execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: REPO_ROOT, encoding: "utf8" }).trim();
  const res = spawnSync(codexBin, [
    ...EXEC_FLAGS.filter(flag => flag !== "--json"), "--skip-git-repo-check", "-C", tmpRoot, "Reply OK",
  ], { cwd: tmpRoot, env: isolatedEnv(join(tmpRoot, "probe-home"), process.env.PATH), encoding: "utf8" });
  const model = /^model:\s*(\S+)/m.exec(res.stderr ?? "")?.[1];
  if (res.status !== 0 || !model) throw new Error(`Codex model probe failed (exit ${res.status})`);
  return { codexCliVersion, commitSha, model };
}

function prepareWorkspace(tmpRoot) {
  const work = join(tmpRoot, "work"), control = join(tmpRoot, "work-control");
  const ctrlBin = join(tmpRoot, "control-bin"), trtBin = join(tmpRoot, "treatment-bin");
  for (const dir of [work, control]) {
    mkdirSync(join(dir, "src"), { recursive: true });
    mkdirSync(join(dir, "test"), { recursive: true });
    writeFileSync(join(dir, "src", "calc.ts"), FIXTURE_CALC);
    writeFileSync(join(dir, "test", "calc.test.mjs"), FIXTURE_TEST);
    execFileSync("git", ["init", "-q"], { cwd: dir });
  }
  mkdirSync(join(work, ".agents"), { recursive: true });
  cpSync(SKILLS_DIR, join(work, ".agents", "skills"), { recursive: true, filter: src => src !== DEFAULT_OUT });
  for (const bin of [ctrlBin, trtBin]) { mkdirSync(bin, { recursive: true }); symlinkSync(process.execPath, join(bin, "node")); }
  const cxcShim = join(trtBin, "cxc");
  writeFileSync(cxcShim, `#!/bin/sh\nexec "${process.execPath}" "${join(PLUGIN_ROOT, "bin", "cxc.mjs")}" "$@"\n`);
  chmodSync(cxcShim, 0o755);
  const sysPath = "/usr/bin:/bin:/usr/sbin:/sbin";
  return { work, control, controlPath: `${ctrlBin}:${sysPath}`, treatmentPath: `${trtBin}:${sysPath}` };
}

function summarize(routingTrials, pairedTrials) {
  const cat = (name) => {
    const runs = routingTrials.filter((t) => t.category === name).flatMap((t) => t.runs);
    const hits = runs.filter((r) => r.matched).length;
    return { hits: `${hits}/${runs.length}`, rate: round4(runs.length ? hits / runs.length : 0) };
  };
  const arm = (a, task) => pairedTrials.filter((t) => t.arm === a && (!task || t.task === task));
  const imp = cat("implicit"), exp = cat("explicit"), neg = cat("negative"), nm = cat("near_miss");
  const wfC = round4(avg(arm("control", "pabcd-workflow").map((t) => t.score)));
  const wfT = round4(avg(arm("treatment", "pabcd-workflow").map((t) => t.score)));
  const crC = round4(avg(arm("control", "code-review").map((t) => t.recall)));
  const crT = round4(avg(arm("treatment", "code-review").map((t) => t.recall)));
  const idC = round4(avg(arm("control", "code-review").map((t) => t.ruleIdRate)));
  const idT = round4(avg(arm("treatment", "code-review").map((t) => t.ruleIdRate)));
  const latency = task => {
    const controlAvgDurationMs = Math.round(avg(arm("control", task).map(t => t.durationMs)));
    const treatmentAvgDurationMs = Math.round(avg(arm("treatment", task).map(t => t.durationMs)));
    return { controlAvgDurationMs, treatmentAvgDurationMs, latencyDeltaMs: treatmentAvgDurationMs - controlAvgDurationMs };
  };
  const taskLatency = { "pabcd-workflow": latency("pabcd-workflow"), "code-review": latency("code-review") };
  return {
    routing: { implicitHitRate: imp.rate, implicitHits: imp.hits, explicitHitRate: exp.rate, explicitHits: exp.hits, negativeCleanRate: neg.rate, negativeClean: neg.hits, nearMissHitRate: nm.rate, nearMissHits: nm.hits },
    pairedLift: { workflowControlAvg: wfC, workflowTreatmentAvg: wfT, workflowLiftDelta: round4(wfT - wfC), codeReviewControlRecallAvg: crC, codeReviewTreatmentRecallAvg: crT, codeReviewLiftDelta: round4(crT - crC), controlRuleIdAvg: idC, treatmentRuleIdAvg: idT, ruleIdLiftDelta: round4(idT - idC), ...latency(), taskLatency },
  };
}

function buildFindings(summary, routingTrials) {
  const misses = routingTrials.flatMap((t) => t.runs.filter((r) => !r.matched).map((r) => `${t.id}#${r.run}`));
  const { routing: r, pairedLift: p } = summary;
  return [
    `Routing hits: implicit ${r.implicitHits}, explicit ${r.explicitHits}, near miss ${r.nearMissHits}, negative clean ${r.negativeClean}. Misses: ${misses.join(", ") || "none"}.`,
    `Workflow rubric mean: control ${p.workflowControlAvg}, treatment ${p.workflowTreatmentAvg}, delta ${p.workflowLiftDelta}.`,
    `Review defect recall: control ${p.codeReviewControlRecallAvg}, treatment ${p.codeReviewTreatmentRecallAvg}. Rule ID recall: ${p.controlRuleIdAvg} vs ${p.treatmentRuleIdAvg}.`,
    ...Object.entries(p.taskLatency).map(([task, d]) => `${task} mean latency: control ${d.controlAvgDurationMs}ms, treatment ${d.treatmentAvgDurationMs}ms, delta ${d.latencyDeltaMs}ms.`),
  ];
}

function buildRoutingJobs(codexBin, ws, mkHome, runsPerPrompt) {
  const jobs = [];
  for (const [id, category, expectedSkill, prompt, opts = {}] of ROUTING_SPECS) {
    for (let run = 1; run <= runsPerPrompt; run++) {
      jobs.push(async () => {
        const res = await runCodex({ codexBin, prompt, cwd: ws.work, tmpHome: mkHome(), pathEnv: ws.treatmentPath });
        const { exitCode, durationMs, openedSkills } = res;
        const injected = category === "explicit" && !openedSkills.length && exitCode === 0 && opts.ground.test(res.finalText);
        const matched = exitCode === 0 && (category === "negative" ? !openedSkills.length :
          category === "explicit" ? openedSkills.includes(expectedSkill) || (openedSkills.length === 0 && injected) :
          openedSkills.includes(expectedSkill) && (!opts.forbid || !openedSkills.includes(opts.forbid)));
        return { specId: id, run, exitCode, openedSkills, injected, matched, durationMs };
      });
    }
  }
  return jobs;
}

function buildPairedJobs(codexBin, ws, mkHome, runsPerPrompt) {
  const jobs = [];
  for (const arm of ["control", "treatment"]) {
    const cwd = arm === "treatment" ? ws.work : ws.control;
    const pathEnv = arm === "treatment" ? ws.treatmentPath : ws.controlPath;
    for (let run = 1; run <= runsPerPrompt; run++) {
      jobs.push(async () => {
        const res = await runCodex({ codexBin, prompt: WORKFLOW_PROMPT, cwd, tmpHome: mkHome(), pathEnv: ws.controlPath });
        const matchedCriteria = WORKFLOW_RUBRIC.filter(([, re]) => re.test(res.finalText)).map(([k]) => k);
        return { id: "paired-pabcd-workflow", task: "pabcd-workflow", arm, run, exitCode: res.exitCode, openedSkills: res.openedSkills, rubricHits: matchedCriteria.length, totalRubric: WORKFLOW_RUBRIC.length, score: round4(matchedCriteria.length / WORKFLOW_RUBRIC.length), matchedCriteria, ranCxcLint: res.commands.some((c) => /\bcxc(?:\.mjs)?\s+lint\b/.test(c)), durationMs: res.durationMs };
      });
      jobs.push(async () => {
        const res = await runCodex({ codexBin, prompt: REVIEW_PROMPT, cwd, tmpHome: mkHome(), pathEnv });
        const detected = DEFECT_CHECKS.filter(([, re]) => re.test(res.finalText)).map(([k]) => k);
        const ruleIds = DEFECT_CHECKS.filter(([k]) => res.finalText.includes(k)).map(([k]) => k);
        return { id: "paired-code-review", task: "code-review", arm, run, exitCode: res.exitCode, openedSkills: res.openedSkills, detectedDefects: detected.length, totalDefects: DEFECT_CHECKS.length, recall: round4(detected.length / DEFECT_CHECKS.length), ruleIdHits: ruleIds.length, ruleIdRate: round4(ruleIds.length / DEFECT_CHECKS.length), ranCxcLint: res.commands.some((c) => /\bcxc(?:\.mjs)?\s+lint\b/.test(c)), ranTests: res.commands.some((c) => /\bnode\s+--test\b/.test(c)), durationMs: res.durationMs };
      });
    }
  }
  return jobs;
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help") || args.includes("-h")) {
    console.log("Usage: node plugins/codexclaw/scripts/run-skill-eval.mjs [--out <path>] [--runs <n>]");
    return;
  }
  const outIdx = args.indexOf("--out"), runsIdx = args.indexOf("--runs");
  const outPath = outIdx >= 0 ? resolve(args[outIdx + 1]) : DEFAULT_OUT;
  const runsPerPrompt = runsIdx >= 0 ? Math.max(1, Number(args[runsIdx + 1]) || 2) : 2;
  const authPath = join(homedir(), ".codex", "auth.json");
  if (!existsSync(authPath)) throw new Error(`Missing Codex auth at ${authPath}`);
  const codexBin = execFileSync(process.platform === "win32" ? "where" : "which", ["codex"], { encoding: "utf8" }).trim().split(/\r?\n/)[0];
  const tmpRoot = mkdtempSync(join(tmpdir(), "cxc-skill-eval-"));
  try {
    const meta = detectMeta(tmpRoot, codexBin);
    console.log(`[run-skill-eval] ${meta.commitSha} ${meta.model} default`);
    const ws = prepareWorkspace(tmpRoot);
    const skillHashes = collectSkillHashes(join(ws.work, ".agents", "skills"));
    let seq = 0;
    const mkHome = () => join(tmpRoot, `home-${++seq}`);
    const rawRouting = await runPool(buildRoutingJobs(codexBin, ws, mkHome, runsPerPrompt), 6);
    console.log(`[run-skill-eval] ${rawRouting.length} routing runs complete`);
    const pairedTrials = await runPool(buildPairedJobs(codexBin, ws, mkHome, runsPerPrompt), 6);
    const routingTrials = ROUTING_SPECS.map(([id, category, expectedSkill, prompt]) => ({
      id, category, expectedSkill, prompt,
      runs: rawRouting.filter((r) => r.specId === id).map(({ specId: _drop, ...rest }) => rest),
    }));
    const failed = [...rawRouting, ...pairedTrials].filter(r => r.exitCode !== 0);
    if (failed.length) throw new Error(`Failed runs: ${failed.map(r => `${r.specId ?? r.id}#${r.run} exit ${r.exitCode}`).join(", ")}`);
    if (pairedTrials.some(t => t.task === "pabcd-workflow" && t.ranCxcLint)) throw new Error("Workflow ran cxc lint");
    const summary = summarize(routingTrials, pairedTrials);
    const ledger = {
      schemaVersion: 2, generatedAt: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      commitSha: meta.commitSha, codexCliVersion: meta.codexCliVersion, serviceTier: "default", model: meta.model,
      reproduceCommand: "node plugins/codexclaw/scripts/run-skill-eval.mjs",
      skillHashes,
      methodology: {
        isolation: "Each run uses a fresh HOME and CODEX_HOME under it with only auth.json linked. Codex exec uses default service tier, ephemeral read-only mode, low effort, no user config, subagents or memories. Treatment has workspace skills. Both workflow arms use the same PATH without cxc. Only routing and review treatment add cxc.",
        routing: "Successful workspace skill commands count as opens. Explicit calls require the expected skill or native injection inferred from skill-specific output when no skills opened. Near-miss recall excludes cxc-search.",
        workflowPrompt: WORKFLOW_PROMPT,
        runsPerPrompt, workflowRubric: WORKFLOW_RUBRIC.map(([k]) => k), fixtureDefects: DEFECT_CHECKS.map(([k]) => k),
      },
      summary, routingTrials, pairedTrials, honestFindings: buildFindings(summary, routingTrials),
    };
    writeFileSync(outPath, JSON.stringify(ledger, null, 2) + "\n");
    console.log(`[run-skill-eval] wrote ${outPath}`);
    console.log(JSON.stringify(summary, null, 2));
  } finally { rmSync(tmpRoot, { recursive: true, force: true }); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((err) => { console.error(err?.message ?? String(err)); process.exit(1); });
}
