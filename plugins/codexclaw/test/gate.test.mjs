/**
 * gate.test.mjs — L18 (E8) enforcement gate. Asserts the live tree is drift-free AND
 * that each check actually fires on synthetic drift (negative controls), so the gate is
 * provably not a no-op. Imports the pure check functions from scripts/gate.mjs.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, cpSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { diffRegressions, inspectSource } from "../scripts/lint-discipline.mjs";
import { checkCorrections } from "../scripts/check-corrections.mjs";

import {
  runGate, checkStatusSync, checkForbiddenClaims, checkDevlogHygiene, checkEvidenceLedger,
  DEVLOG_MARKDOWN_BYTE_BUDGET, parseIndexRows, leadingStatusToken, STATUS_TOKENS, FORBIDDEN_PATTERNS, REPO_ROOT,
} from "../scripts/gate.mjs";

test("L18: the live repo passes the full gate (no drift, no false-enforcement)", () => {
  const result = runGate();
  assert.equal(result.ok, true, `gate must be green on the live tree; violations:\n${result.violations.join("\n")}`);
});

test("L18: parseIndexRows extracts ln/decade/decision/impl", () => {
  const rows = parseIndexRows("| L9 | 090 | scope text | DONE | PLANNED |\nnoise\n| L10 | 100 | x | DONE | DONE |");
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], { ln: "L9", decade: "090", decision: "DONE", impl: "PLANNED" });
});

test("L18: leadingStatusToken reads the token before qualifiers", () => {
  assert.equal(leadingStatusToken("Status: DONE (parity plan only; runtime deferred) · 2026"), "DONE");
  assert.equal(leadingStatusToken("Status: PLANNED (root-cause) · x"), "PLANNED");
  assert.equal(leadingStatusToken("no status here"), null);
});

test("L18: forbidden-claims regex catches false enforcement but a gate-ok escape clears it", () => {
  const falseLine = "The hook automatically loads the dev skill on every turn.";
  assert.ok(FORBIDDEN_PATTERNS.some((re) => re.test(falseLine)), "should flag false auto-load claim");
  // a claim with the escape comment must NOT be flagged by the corpus scan
  const dir = mkdtempSync(join(tmpdir(), "gate-fc-"));
  try {
    const sd = join(dir, "plugins", "codexclaw", "skills", "x");
    mkdirSync(sd, { recursive: true });
    writeFileSync(join(sd, "SKILL.md"), "ok line\nThe hook automatically loads the dev skill. <!-- gate-ok: verified false-example w/ escape -->\n");
    const res = checkForbiddenClaims(dir);
    assert.equal(res.ok, true, `escape must clear the claim; got ${res.violations.join("; ")}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("L18: checkForbiddenClaims FIRES on a false claim with no escape (negative control)", () => {
  const dir = mkdtempSync(join(tmpdir(), "gate-fc2-"));
  try {
    const sd = join(dir, "plugins", "codexclaw", "skills", "x");
    mkdirSync(sd, { recursive: true });
    writeFileSync(join(sd, "SKILL.md"), "The hook automatically injects the dev skill.\n");
    const res = checkForbiddenClaims(dir);
    assert.equal(res.ok, false);
    assert.match(res.violations[0], /false-enforcement claim/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("L18: checkForbiddenClaims SCANS structure/*.md and FIRES on a bare assertion (G7)", () => {
  const dir = mkdtempSync(join(tmpdir(), "gate-fc-struct-"));
  try {
    const sd = join(dir, "structure");
    mkdirSync(sd, { recursive: true });
    writeFileSync(join(sd, "10_routing.md"), "Routing is real: the hook automatically loads the dev skill on match.\n");
    const res = checkForbiddenClaims(dir);
    assert.equal(res.ok, false, "structure/*.md must be in scope for the forbidden-claims scan");
    assert.match(res.violations[0], /structure\/10_routing\.md:1: false-enforcement claim/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("L18: checkForbiddenClaims does NOT flag NEGATED or META structure lines (G7 false-positive guard)", () => {
  const dir = mkdtempSync(join(tmpdir(), "gate-fc-neg-"));
  try {
    const sd = join(dir, "structure");
    mkdirSync(sd, { recursive: true });
    // line 1 negates the phrase; line 2 cites it as an example/violation — both safe.
    writeFileSync(join(sd, "30_register.md"),
      "No hook enforces skill load; the main-agent side is self-enforced wording.\n" +
      "A sentence like \"hook automatically loads the X skill\" is a forbidden example.\n");
    const res = checkForbiddenClaims(dir);
    assert.equal(res.ok, true, `negated/meta lines must not flag; got ${res.violations.join("; ")}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("L18: checkStatusSync FIRES on decision/loop-doc token drift (negative control)", () => {
  const dir = mkdtempSync(join(tmpdir(), "gate-ss-"));
  try {
    const mh = join(dir, "devlog", "_plan", "mvp_hard");
    mkdirSync(mh, { recursive: true });
    writeFileSync(join(mh, "000_INDEX.md"),
      "| Ln | decade | scope | decision-state | impl-state |\n|--|--|--|--|--|\n| L1 | 010 | x | DONE | DONE |\n");
    writeFileSync(join(mh, "010_x.md"), "# L1\n\nStatus: PLANNED (drift) · 2026\n");
    const res = checkStatusSync(dir);
    assert.equal(res.ok, false);
    assert.match(res.violations[0], /decision-state 'DONE' != loop doc leading status 'PLANNED'/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("L18: checkStatusSync FIRES on a non-LOCKED status token (negative control)", () => {
  const dir = mkdtempSync(join(tmpdir(), "gate-ss2-"));
  try {
    const mh = join(dir, "devlog", "_plan", "mvp_hard");
    mkdirSync(mh, { recursive: true });
    writeFileSync(join(mh, "000_INDEX.md"),
      "| Ln | decade | scope | decision-state | impl-state |\n|--|--|--|--|--|\n| L1 | 010 | x | WIP | DONE |\n");
    writeFileSync(join(mh, "010_x.md"), "# L1\n\nStatus: WIP · 2026\n");
    const res = checkStatusSync(dir);
    assert.equal(res.ok, false);
    assert.match(res.violations.join("\n"), /not in the LOCKED enum/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("reference relocation retains false-enforcement detection", () => {
  const dir = mkdtempSync(join(tmpdir(), "gate-reference-"));
  try {
    for (const folder of ["references", "reference"]) {
      const refs = join(dir, "plugins", "codexclaw", "skills", "x", folder, "nested");
      mkdirSync(refs, { recursive: true });
      const path = join(refs, "method.md");
      writeFileSync(path, "The hook automatically injects the dev skill.\n");
      const negative = checkForbiddenClaims(dir);
      assert.equal(negative.ok, false);
      assert.equal(negative.violations.length, 1);
      assert.ok(negative.violations[0].includes(`${folder}/nested/method.md:1:`));
      writeFileSync(path, "The hook does not automatically inject the dev skill.\n");
      assert.equal(checkForbiddenClaims(dir).ok, true);
      writeFileSync(path, "The hook automatically injects the dev skill. <!-- gate-ok: fixture -->\n");
      assert.equal(checkForbiddenClaims(dir).ok, true);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("lint-discipline catches test slop, low-value comments, wrappers, shims and enforces shrink-only budgets", () => {
  const scanTest = (text) => inspectSource("ui.spec.tsx", text);
  const dup = 'test("a", () => { const x = 1; assert.equal(x, 1); });\ntest("b", () => { const x = 1; assert.equal(x, 1); });';
  assert.equal(scanTest(dup).declarations, 2);
  assert.ok(scanTest(dup).findings.some((f) => f.rule === "test-duplicate"));
  for (const bad of [
    'vi.mock("../hooks/useSave");',
    "assert.ok(el.classList.contains('x'));",
    "expect(el).toHaveStyle({});",
    'const src = readFileSync("src/a.ts"); assert.match(src, /call/);',
    'test.only("x", () => { assert.equal(1, 1); });',
    'test("w", async () => { await sleep(50); });',
  ]) {
    assert.ok(scanTest(bad).findings.length >= 1, bad);
  }
  assert.deepEqual(scanTest('jest.mock("react"); assert.match(readFileSync("output.txt"), /ok/);').findings, []);

  const scan = (text) => inspectSource("src/a.ts", text);
  const clean = 'const s = "// TODO"; /* skip\n this */\n\n// TODO #12\nrun();';
  assert.equal(scan(clean).lines, 2);
  assert.deepEqual(scan(clean).findings, []);
  assert.deepEqual(scan("// Workaround for WebKit issue #1234\nconst cancel = () => controller.abort();").findings, []);
  assert.deepEqual(scan('/* @license MIT\nA\nB\nC\n*/\nconst pattern = /\\/\\/ TODO/;').findings, []);
  assert.deepEqual(inspectSource("index.ts", 'export * from "./api";').findings, []);
  assert.deepEqual(scan("// @ts-expect-error: external API lacks an overload\nf(1);").findings, []);
  for (const bad of [
    "// TODO", "// @ts-ignore", "// eslint-disable -- blanket", "// Arrange", "// const x = 1;",
    "/** @param {number} a */", "// Save result\nfunction saveResult() {}", "// ---", "// #123",
    "// Batch 1", "// PR #42", "// for now", "// why\n".repeat(5), "const f = x => g(x);",
    'export { x } from "./x";',
  ]) {
    assert.ok(scan(bad).findings.length >= 1, bad);
  }
  assert.deepEqual(scan("export const f = x => g(x); const h = x => g(x + 1);").findings, []);

  const fn = (lines, branches) => scan(`function f(){\n${"run();\n".repeat(lines - 3)}${"if(x) run();".repeat(branches)}\n}`);
  const base = fn(210, 42);
  assert.deepEqual(diffRegressions(base, fn(210, 42)), []);
  assert.deepEqual(diffRegressions(base, fn(209, 41)), []);
  assert.equal(diffRegressions(base, fn(211, 43)).length, 2, "shrink-only rejects any growth on oversized function");
  assert.equal(diffRegressions(scan(""), fn(201, 41)).length, 2);

  // Anti-gaming: string-literal fake allow and 1-char reasons must NOT suppress findings.
  const fakeAllow = 'const s = "// discipline-allow: test-fixed-sleep legitimate reason";\ntest("w", async () => { await sleep(50); });';
  assert.ok(scanTest(fakeAllow).findings.some((f) => f.rule === "test-fixed-sleep"), "string literal must not forge allow");
  const shortReason = '// discipline-allow: test-fixed-sleep x\ntest("w", async () => { await sleep(50); });';
  assert.ok(scanTest(shortReason).findings.some((f) => f.rule === "test-fixed-sleep"), "1-char reason must not suppress");
  const realAllow = '// discipline-allow: test-fixed-sleep exercises timeout boundary\ntest("w", async () => { await sleep(50); });';
  assert.equal(scanTest(realAllow).findings.filter((f) => f.rule === "test-fixed-sleep").length, 0);

  // Finding #5 regressions: no wildcard comment allow, object-return-type arrow tracking, node:test options object not flagged as duplicate body.
  const bogusAllow = "// discipline-allow: bogus-rule 12345678\n// eslint-disable\nconst x = 1;";
  assert.ok(scan(bogusAllow).findings.some((f) => f.rule === "comment-suppression"), "unrelated allow must not bypass comment-suppression");
  const typedArrow = `export const huge = (x: number): { ok: boolean } => {\n${"if (x) run();\n".repeat(42)}return { ok: true };\n};`;
  assert.equal(scan(typedArrow).functions.get("huge")?.branches, 42, "arrow with inline object return type must be measured");
  const optTests = 'test("a", { skip: process.platform === "win32" }, () => { assert.equal(1, 1); });\ntest("b", { skip: process.platform === "win32" }, () => { assert.equal(2, 2); });';
  assert.equal(scanTest(optTests).findings.filter((f) => f.rule === "test-duplicate").length, 0, "distinct test bodies sharing node:test options must not flag duplicate");

  const corr = checkCorrections();
  assert.equal(corr.ok, true, corr.violations.join("\n"));
  assert.ok(corr.checked >= 6);

  const dv = mkdtempSync(join(tmpdir(), "gate-devlog-"));
  try {
    mkdirSync(join(dv, "devlog", "_plan", "demo"), { recursive: true });
    writeFileSync(join(dv, "devlog", "_plan", "demo", "000_plan.md"), "# ok\n");
    const cleanDv = checkDevlogHygiene(dv, { maxBytes: 100 });
    assert.equal(cleanDv.ok, true);
    assert.equal(cleanDv.totalMarkdownBytes, 5);
    const overBudget = checkDevlogHygiene(dv, { maxBytes: 4 });
    assert.equal(overBudget.ok, false);
    assert.match(overBudget.violations[0], /exceeds budget 4 bytes/);
    writeFileSync(join(dv, "devlog", "_plan", "demo", "shot.png"), "x");
    const bad = checkDevlogHygiene(dv);
    assert.equal(bad.ok, false);
    assert.match(bad.violations[0], /devlog-hygiene/);
  } finally { rmSync(dv, { recursive: true, force: true }); }

  const liveDv = checkDevlogHygiene();
  assert.equal(liveDv.ok, true, liveDv.violations.join("\n"));
  assert.ok(liveDv.totalMarkdownBytes > 0 && liveDv.totalMarkdownBytes <= DEVLOG_MARKDOWN_BYTE_BUDGET);
});

test("L18: checkEvidenceLedger fails closed on empty object, tampered skillHashes, and summary drift", () => {
  const dir = mkdtempSync(join(tmpdir(), "gate-ev-"));
  try {
    const devDir = join(dir, "plugins", "codexclaw", "skills", "dev");
    mkdirSync(join(devDir, "agents"), { recursive: true });
    const skillBody = "---\nname: cxc-dev\ndescription: \"x\"\n---\n# dev\n";
    writeFileSync(join(devDir, "SKILL.md"), skillBody);
    writeFileSync(join(devDir, "agents", "openai.yaml"), "policy:\n  allow_implicit_invocation: true\n");
    const evPath = join(dir, "plugins", "codexclaw", "skills", "evidence.json");
    const liveHash = createHash("sha256").update(skillBody).digest("hex");

    writeFileSync(evPath, "{}\n");
    const emptyRes = checkEvidenceLedger(dir);
    assert.equal(emptyRes.ok, false, "empty {} evidence.json must fail closed");
    assert.match(emptyRes.violations.join("\n"), /skillHashes/);

    const hit = { exitCode: 0, openedSkills: ["cxc-dev"], matched: true };
    const runs = fields => [1, 2].map(run => ({ ...hit, ...fields, run }));
    const control = { exitCode: 0, arm: "control", durationMs: 100, openedSkills: [] };
    const treatment = { exitCode: 0, arm: "treatment", durationMs: 150, openedSkills: ["cxc-dev"] };
    const workflow = { id: "w", task: "pabcd-workflow", ranCxcLint: false, totalRubric: 2 };
    const review = { id: "c", task: "code-review", totalDefects: 2 };
    const validLedger = {
      schemaVersion: 2, generatedAt: "2026-12-29T18:35:14Z", codexCliVersion: "0.180.0", model: "example", commitSha: "abcdef01",
      skillHashes: { "dev/SKILL.md": liveHash },
      methodology: { runsPerPrompt: 2, workflowRubric: ["a", "b"], fixtureDefects: ["x", "y"] },
      summary: {
        routing: {
          implicitHits: "2/2", implicitHitRate: 1,
          explicitHits: "2/2", explicitHitRate: 1,
          negativeClean: "2/2", negativeCleanRate: 1,
          nearMissHits: "2/2", nearMissHitRate: 1,
        },
        pairedLift: {
          workflowControlAvg: 0.5, workflowTreatmentAvg: 1, workflowLiftDelta: 0.5,
          codeReviewControlRecallAvg: 0.5, codeReviewTreatmentRecallAvg: 1, codeReviewLiftDelta: 0.5,
          controlRuleIdAvg: 0, treatmentRuleIdAvg: 1, ruleIdLiftDelta: 1,
          taskLatency: {
            "pabcd-workflow": { controlAvgDurationMs: 100, treatmentAvgDurationMs: 150, latencyDeltaMs: 50 },
            "code-review": { controlAvgDurationMs: 100, treatmentAvgDurationMs: 150, latencyDeltaMs: 50 },
          },
          controlAvgDurationMs: 100, treatmentAvgDurationMs: 150, latencyDeltaMs: 50,
        },
      },
      routingTrials: [
        { id: "i", category: "implicit", expectedSkill: "cxc-dev", runs: runs() },
        { id: "e", category: "explicit", expectedSkill: "cxc-dev", runs: runs({ openedSkills: [], injected: true }) },
        { id: "n", category: "negative", expectedSkill: null, runs: runs({ openedSkills: [] }) },
        { id: "m", category: "near_miss", expectedSkill: "cxc-dev", runs: runs() },
      ],
      pairedTrials: [1, 2].flatMap(run => [
        { ...workflow, ...control, run, score: 0.5, matchedCriteria: ["a"], rubricHits: 1 },
        { ...workflow, ...treatment, run, score: 1, matchedCriteria: ["a", "b"], rubricHits: 2 },
        { ...review, ...control, run, recall: 0.5, ruleIdRate: 0, detectedDefects: 1, ruleIdHits: 0 },
        { ...review, ...treatment, run, recall: 1, ruleIdRate: 1, detectedDefects: 2, ruleIdHits: 2 },
      ]),
    };
    writeFileSync(evPath, JSON.stringify(validLedger));
    assert.equal(checkEvidenceLedger(dir).ok, true, "valid ledger must pass");

    const rejected = [];
    for (const mutate of [
      d => { d.schemaVersion = 999; }, d => { d.generatedAt = "2026-02-30T00:00:00Z"; },
      d => { d.codexCliVersion = "0.0.0"; }, d => { d.model = " "; }, d => { d.commitSha = "invalid"; },
      d => { d.routingTrials[2].runs[0].exitCode = 1; }, d => { d.pairedTrials[2].exitCode = 1; },
      d => { d.routingTrials[0].runs[0].openedSkills = []; }, d => { d.routingTrials[1].runs[0].injected = false; },
      d => { d.routingTrials[0].expectedSkill = "cxc-other"; d.routingTrials[0].runs[0].openedSkills = ["cxc-other"]; },
      d => { d.routingTrials.push({ category: "implicit", expectedSkill: "cxc-dev", runs: [] }); },
      d => { d.pairedTrials[1].ranCxcLint = true; }, d => { d.summary.routing.implicitHitRate = 0.9999; },
      d => { d.routingTrials[1].runs[0].openedSkills = ["cxc-search"]; },
      d => { Object.assign(d.pairedTrials[1], { rubricHits: 0, matchedCriteria: [] }); },
      d => { Object.assign(d.pairedTrials[3], { detectedDefects: 0, ruleIdHits: 0 }); },
      d => { d.pairedTrials[1].matchedCriteria = ["a", "a"]; },
      d => { d.pairedTrials[1].matchedCriteria = ["a", " "]; },
      d => { d.pairedTrials[1].matchedCriteria = []; },
      d => { d.pairedTrials[3].ruleIdHits = 0; },
      d => { d.pairedTrials[3].detectedDefects = 0; },
      d => { d.pairedTrials[1].openedSkills = []; },
      d => { d.pairedTrials[3].openedSkills = [" "]; },
      d => { d.routingTrials[0].runs[1].run = 1; },
      d => { d.pairedTrials[4].run = 1; },
      d => { d.pairedTrials[3].run = 3; },
      d => { d.pairedTrials.pop(); },
      d => { d.methodology.runsPerPrompt = 3; },
      d => { d.summary.pairedLift.taskLatency["code-review"].latencyDeltaMs = 0; },
      d => { Object.assign(d.pairedTrials[1], { rubricHits: 1, totalRubric: 1, matchedCriteria: ["a"], score: 1 }); },
      d => { Object.assign(d.pairedTrials[3], { detectedDefects: 1, totalDefects: 1, ruleIdHits: 1, recall: 1, ruleIdRate: 1 }); },
      d => { d.pairedTrials[1].matchedCriteria = ["a", "unknown-criterion"]; },
      d => {
        for (const r of d.routingTrials[0].runs) { r.openedSkills = []; r.matched = false; }
        d.summary.routing.implicitHits = "0/2"; d.summary.routing.implicitHitRate = 0;
      },
      d => {
        for (const t of d.pairedTrials.filter(x => x.task === "pabcd-workflow" && x.arm === "treatment")) {
          t.matchedCriteria = []; t.rubricHits = 0; t.score = 0;
        }
        d.summary.pairedLift.workflowTreatmentAvg = 0; d.summary.pairedLift.workflowLiftDelta = -0.5;
      },
    ]) {
      const altered = structuredClone(validLedger);
      mutate(altered);
      writeFileSync(evPath, JSON.stringify(altered));
      if (checkEvidenceLedger(dir).ok) rejected.push(String(mutate));
    }
    assert.deepEqual(rejected, []);

    const badHash = { ...validLedger, skillHashes: { "dev/SKILL.md": "0".repeat(64) } };
    writeFileSync(evPath, JSON.stringify(badHash));
    const hashRes = checkEvidenceLedger(dir);
    assert.equal(hashRes.ok, false, "tampered skillHashes must fail");
    assert.match(hashRes.violations.join("\n"), /mismatch|drift/);

    const badSummary = {
      ...validLedger,
      summary: { ...validLedger.summary, routing: { ...validLedger.summary.routing, implicitHits: "1/2" } },
    };
    writeFileSync(evPath, JSON.stringify(badSummary));
    const sumRes = checkEvidenceLedger(dir);
    assert.equal(sumRes.ok, false, "summary disagreement with raw trials must fail");
    assert.match(sumRes.violations.join("\n"), /implicitHits/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
