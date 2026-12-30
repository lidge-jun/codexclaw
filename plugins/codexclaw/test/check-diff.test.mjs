import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { gitEnv } from "../components/pabcd-state/src/source-identity.ts";

test("diff policy freezes ceilings, checks newly covered blobs and lists new test paths", t => {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-diff-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const options = { cwd, encoding: "utf8", env: { ...gitEnv(), CI_TRAIN: "false" } };
  const git = (...args) => execFileSync("git", args, options).trim();
  git("init", "-q");
  git("config", "user.name", "Fixture");
  git("config", "user.email", "fixture@example.invalid");
  const plugin = join(cwd, "plugins/codexclaw");
  const scripts = join(plugin, "scripts");
  const corrections = join(plugin, "corrections");
  const skill = "skills/tester/scripts/report.mjs";
  mkdirSync(scripts, { recursive: true });
  mkdirSync(corrections, { recursive: true });
  mkdirSync(join(plugin, "skills/tester/scripts"), { recursive: true });
  const size = join(scripts, "size-ratchet-baseline.json");
  const prompt = join(scripts, "prompt-architecture-baseline.json");
  const registry = join(corrections, "registry.json");
  const report = "run();\n".repeat(601);
  const source = "export const used = 1, old = 2;\n";
  writeFileSync(join(plugin, skill), report);
  writeFileSync(join(scripts, "api.mjs"), source);
  writeFileSync(join(scripts, "consumer.mjs"), 'import { used } from "./api.mjs";');
  const snapshot = (...parents) => {
    git("add", "-A");
    return git("commit-tree", git("write-tree"), ...parents, "-m", "fixture");
  };
  const ceiling = { "scripts/existing.mjs": 700 };
  const budgets = { routers: { dev: 7900 }, idDefinitions: { rule: ["a", "b"] } };
  const baseRegistry = {
    version: 1,
    rules: [
      { id: "CORR-001", enforcer: "lint-discipline:comment", expectedRules: ["comment-divider", "comment-length"] },
      { id: "CORR-002", enforcer: "lint-discipline:passthrough-wrapper", expectedRules: ["passthrough-wrapper"] },
    ],
  };
  writeFileSync(size, JSON.stringify({ files: ceiling }));
  writeFileSync(prompt, JSON.stringify(budgets));
  writeFileSync(registry, JSON.stringify(baseRegistry));
  const base = snapshot();
  const check = ({ files = ceiling, prompts = budgets, reg = baseRegistry, unusedExports, script = source, consumer = true, lines = report }, error) => {
    if (files) writeFileSync(size, JSON.stringify({ files, unusedExports }));
    else rmSync(size);
    if (prompts) writeFileSync(prompt, JSON.stringify(prompts));
    else rmSync(prompt);
    if (reg === null) rmSync(registry, { force: true });
    else if (typeof reg === "string") writeFileSync(registry, reg);
    else writeFileSync(registry, JSON.stringify(reg));
    writeFileSync(join(scripts, "api.mjs"), script);
    writeFileSync(join(scripts, "consumer.mjs"), consumer ? 'import { used } from "./api.mjs";' : "");
    writeFileSync(join(plugin, skill), lines);
    writeFileSync(join(cwd, "new.test.mjs"), "test('new', fn);");
    const head = snapshot("-p", base);
    const cli = resolve(import.meta.dirname, "../../../.github/scripts/check-diff.mjs");
    const result = spawnSync(process.execPath, [cli, base, head], options);
    assert.equal(result.status, error ? 1 : 0, result.stderr);
    if (error) assert.match(result.stderr, error);
    return result.stdout;
  };
  check({ files: { "scripts/existing.mjs": 701 } }, /anti-tamper.*raised/);
  check({ files: null }, /anti-tamper.*deleted/);
  check({ prompts: { ...budgets, routers: { dev: 7901 } } }, /anti-tamper.*raised/);
  check({ prompts: null }, /anti-tamper.*deleted/);
  check({ prompts: { ...budgets, routers: { loop: 10 } } }, /anti-tamper.*loop/);
  check({ prompts: { ...budgets, idDefinitions: { rule: ["a", "c"] } } }, /anti-tamper.*rule/);
  check({ reg: null }, /anti-tamper.*registry\.json was deleted/);
  check({ reg: "{invalid" }, /anti-tamper fail-closed: invalid registry/);
  check({ reg: { version: 1, rules: [baseRegistry.rules[0]] } }, /anti-tamper: deleted correction rule 'CORR-002'/);
  check({
    reg: {
      version: 1,
      rules: [
        { ...baseRegistry.rules[0], expectedRules: ["comment-divider"] },
        baseRegistry.rules[1],
      ],
    },
  }, /anti-tamper: correction rule 'CORR-001' removed expectedRule 'comment-length'/);
  check({
    reg: {
      version: 1,
      rules: [
        { ...baseRegistry.rules[0], enforcer: "lint-discipline:size" },
        baseRegistry.rules[1],
      ],
    },
  }, /anti-tamper: correction rule 'CORR-001' enforcer changed/);
  const files = { ...ceiling, [skill]: 601 };
  check({ files, lines: report.replace("run", "edit") }, /anti-tamper.*report/);
  check({ files: { ...files, [skill]: 602 } }, /anti-tamper.*report/);
  check({ unusedExports: ["scripts/api.mjs::used"], consumer: false }, /anti-tamper.*used/);
  check({ unusedExports: ["scripts/api.mjs::old"], script: source + "\n" }, /anti-tamper.*old/);
  const output = check({
    files: { ...files, "scripts/existing.mjs": 699 },
    unusedExports: ["scripts/api.mjs::old"],
    prompts: { ...budgets, routers: { dev: 7899 } },
    reg: {
      version: 1,
      rules: [
        { ...baseRegistry.rules[0], expectedRules: ["comment-divider", "comment-length", "comment-todo"] },
        baseRegistry.rules[1],
        { id: "CORR-003", enforcer: "lint-discipline:size", expectedRules: ["fn-branches"] },
      ],
    },
  });
  assert.match(output, /::warning::[^\n]*new\.test\.mjs/);
  assert.match(output, /::warning::Self-grading surface modified/);
});

test("diff policy blocks weakening tsconfig strictness or package.json scripts.typecheck", t => {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-diff-ts-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const options = { cwd, encoding: "utf8", env: { ...gitEnv(), CI_TRAIN: "false" } };
  const git = (...args) => execFileSync("git", args, options).trim();
  git("init", "-q");
  git("config", "user.name", "Fixture");
  git("config", "user.email", "fixture@example.invalid");
  mkdirSync(join(cwd, "plugins/codexclaw/gui"), { recursive: true });
  mkdirSync(join(cwd, ".github/workflows"), { recursive: true });
  const tsCi = join(cwd, "tsconfig.ci.json");
  const tsGui = join(cwd, "plugins/codexclaw/gui/tsconfig.json");
  const pkgPath = join(cwd, "package.json");
  const ciPath = join(cwd, ".github/workflows/ci.yml");
  const baseTsCi = {
    compilerOptions: {
      strict: true,
      noImplicitOverride: true,
      noImplicitReturns: true,
      noFallthroughCasesInSwitch: true,
      verbatimModuleSyntax: true,
      erasableSyntaxOnly: true,
      noEmit: true,
    },
    include: ["plugins/codexclaw/components/*/src/**/*.ts"],
  };
  const baseTsGui = { compilerOptions: { strict: true, noEmit: true }, include: ["src"] };
  const basePkg = {
    name: "fixture",
    scripts: {
      typecheck: "tsc -p tsconfig.ci.json --noEmit && tsc -p plugins/codexclaw/gui/tsconfig.json --noEmit",
    },
  };
  const baseCi = [
    "jobs:",
    "  gates:",
    "    steps:",
    "      - run: node plugins/codexclaw/scripts/gate.mjs",
    "      - run: node .github/scripts/run-trusted-base-policy.mjs base head",
    "  test:",
    "    steps:",
    "      - run: npm run typecheck",
    "      - run: npm test",
  ].join("\n") + "\n";
  const snapshot = (...parents) => {
    git("add", "-A");
    return git("commit-tree", git("write-tree"), ...parents, "-m", "fixture");
  };
  writeFileSync(tsCi, JSON.stringify(baseTsCi, null, 2));
  writeFileSync(tsGui, JSON.stringify(baseTsGui, null, 2));
  writeFileSync(pkgPath, JSON.stringify(basePkg, null, 2));
  writeFileSync(ciPath, baseCi);
  const base = snapshot();
  const cli = resolve(import.meta.dirname, "../../../.github/scripts/check-diff.mjs");
  const check = ({ ci = baseTsCi, gui = baseTsGui, pkg = basePkg, workflow = baseCi }, error) => {
    if (ci === null) rmSync(tsCi, { force: true });
    else writeFileSync(tsCi, typeof ci === "string" ? ci : JSON.stringify(ci, null, 2));
    if (gui === null) rmSync(tsGui, { force: true });
    else writeFileSync(tsGui, typeof gui === "string" ? gui : JSON.stringify(gui, null, 2));
    if (pkg === null) rmSync(pkgPath, { force: true });
    else writeFileSync(pkgPath, typeof pkg === "string" ? pkg : JSON.stringify(pkg, null, 2));
    if (workflow === null) rmSync(ciPath, { force: true });
    else writeFileSync(ciPath, workflow);
    const head = snapshot("-p", base);
    const result = spawnSync(process.execPath, [cli, base, head], options);
    assert.equal(result.status, error ? 1 : 0, result.stderr);
    if (error) assert.match(result.stderr, error);
    return result.stdout;
  };

  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, strictFunctionTypes: false } } }, /anti-tamper.*strictFunctionTypes/);
  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, noImplicitReturns: false } } }, /anti-tamper.*noImplicitReturns/);
  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, noCheck: true } } }, /anti-tamper.*noCheck/);
  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, NOCHECK: true } } }, /anti-tamper.*noCheck/i);
  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, useUnknownInCatchVariables: false } } }, /anti-tamper.*useUnknownInCatchVariables/);
  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, alwaysStrict: false } } }, /anti-tamper.*alwaysStrict/);
  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, exactOptionalPropertyTypes: false } } }, /anti-tamper.*exactOptionalPropertyTypes/);
  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, noUncheckedIndexedAccess: false } } }, /anti-tamper.*noUncheckedIndexedAccess/);
  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, noPropertyAccessFromIndexSignature: false } } }, /anti-tamper.*noPropertyAccessFromIndexSignature/);
  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, allowUnreachableCode: true } } }, /anti-tamper.*allowUnreachableCode/);
  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, allowUnusedLabels: true } } }, /anti-tamper.*allowUnusedLabels/);
  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, ignoreDeprecations: "5.0" } } }, /anti-tamper.*ignoreDeprecations/);
  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, STRICT: false } } }, /anti-tamper.*(?:duplicate|STRICT|strict)/);
  check({ ci: { ...baseTsCi, compilerOptions: { ...baseTsCi.compilerOptions, noUnusedLocals: false } } }, /anti-tamper.*noUnusedLocals/);
  check({ ci: { ...baseTsCi, exclude: ["plugins/codexclaw/components/**"] } }, /anti-tamper.*added exclude pattern/);
  check({ ci: { ...baseTsCi, files: [] } }, /anti-tamper.*added files array/);
  check({ ci: { ...baseTsCi, extends: "./weak.json" } }, /anti-tamper.*added extends/);
  check({ ci: { ...baseTsCi, include: [] } }, /anti-tamper.*removed include pattern/);
  check({ ci: null }, /anti-tamper.*tsconfig\.ci\.json was deleted/);
  check({ ci: "{bad" }, /anti-tamper fail-closed: invalid tsconfig/);
  check({ gui: { ...baseTsGui, compilerOptions: { strict: false, noEmit: true } } }, /anti-tamper.*strict/);
  check({ pkg: { name: "fixture", scripts: { typecheck: "tsc -p tsconfig.ci.json --noEmit" } } }, /anti-tamper.*gui\/tsconfig\.json/);
  check({ pkg: { name: "fixture", scripts: { typecheck: "tsc -p tsconfig.ci.json --noEmit || true && tsc -p plugins/codexclaw/gui/tsconfig.json --noEmit" } } }, /anti-tamper.*tsconfig\.ci\.json/);
  check({ pkg: { name: "fixture", scripts: {} } }, /anti-tamper.*scripts\.typecheck was deleted/);
  check({ workflow: baseCi.replace("      - run: npm run typecheck\n", "") }, /anti-tamper.*removed required gate command 'npm run typecheck'/);
  check({ workflow: baseCi.replace("      - run: npm run typecheck", "      # - run: npm run typecheck") }, /anti-tamper.*removed required gate command 'npm run typecheck'/);
  check({ workflow: baseCi.replace("      - run: npm test", "      - run: npm test || true") }, /anti-tamper.*removed required gate command 'npm test'/);
  check({ workflow: baseCi.replace("      - run: node plugins/codexclaw/scripts/gate.mjs\n", "") }, /anti-tamper.*removed required gate command 'gate\.mjs'/);
  check({ workflow: baseCi.replace("      - run: node .github/scripts/run-trusted-base-policy.mjs base head\n", "") }, /anti-tamper.*removed required gate command 'run-trusted-base-policy\.mjs'/);
  check({ workflow: null }, /anti-tamper.*\.github\/workflows\/ci\.yml was deleted/);

  const okOut = check({
    ci: {
      ...baseTsCi,
      compilerOptions: { ...baseTsCi.compilerOptions, noUnusedLocals: true, noUnusedParameters: true },
      include: [...baseTsCi.include, "plugins/codexclaw/gui/vite.config.ts"],
    },
    pkg: {
      name: "fixture",
      scripts: {
        typecheck: "tsc -p tsconfig.ci.json --noEmit && tsc -p plugins/codexclaw/gui/tsconfig.json --noEmit",
        lint: "echo ok",
      },
    },
    workflow: baseCi + "      - run: echo ok\n",
  });
  assert.match(okOut, /::warning::Self-grading surface modified/);
});

test("diff policy enforces structural per-job ci.yml and package.json script anti-tamper", t => {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-diff-ci-struct-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const options = { cwd, encoding: "utf8", env: { ...gitEnv(), CI_TRAIN: "false" } };
  const git = (...args) => execFileSync("git", args, options).trim();
  git("init", "-q");
  git("config", "user.name", "Fixture");
  git("config", "user.email", "fixture@example.invalid");
  mkdirSync(join(cwd, ".github/workflows"), { recursive: true });
  const repoRoot = resolve(import.meta.dirname, "../../..");
  const realCi = readFileSync(join(repoRoot, ".github/workflows/ci.yml"), "utf8");
  const realPkg = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8"));
  const ciPath = join(cwd, ".github/workflows/ci.yml");
  const pkgPath = join(cwd, "package.json");
  writeFileSync(ciPath, realCi);
  writeFileSync(pkgPath, JSON.stringify(realPkg, null, 2));
  const snapshot = (...parents) => {
    git("add", "-A");
    return git("commit-tree", git("write-tree"), ...parents, "-m", "fixture");
  };
  const base = snapshot();
  const cli = resolve(repoRoot, ".github/scripts/check-diff.mjs");
  const check = ({ workflow = realCi, pkg = realPkg }, error) => {
    writeFileSync(ciPath, workflow);
    writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));
    const head = snapshot("-p", base);
    const result = spawnSync(process.execPath, [cli, base, head], options);
    assert.equal(result.status, error ? 1 : 0, result.stderr);
    if (error) assert.match(result.stderr, error);
    return result.stdout;
  };

  check({ workflow: realCi.replace("      - run: npm test\n", "") }, /anti-tamper.*job 'test-macos' removed required gate command 'npm test'/);
  check({
    workflow: realCi.replace('node "$TMP_POLICY/run-trusted-base-policy.mjs" "$BASE_REF" "$HEAD_REF" | tee "$TMP_POLICY/base.stdout"\n', ""),
  }, /anti-tamper.*job 'gates' removed required gate command '\$TMP_POLICY\/run-trusted-base-policy\.mjs'/);
  check({
    workflow: realCi.replace('node .github/scripts/run-trusted-base-policy.mjs "$BASE_REF" "$HEAD_REF" | tee "$TMP_POLICY/head.stdout"\n', ""),
  }, /anti-tamper.*job 'gates' removed required gate command 'run-trusted-base-policy\.mjs'/);
  check({
    workflow: realCi.replace("      - run: npm run typecheck", "      - if: false\n        run: npm run typecheck"),
  }, /anti-tamper.*job 'test' removed required gate command 'npm run typecheck'/);
  check({
    workflow: realCi.replace("      - run: npm run typecheck", "      - if: ${{ false }}\n        run: npm run typecheck"),
  }, /anti-tamper.*job 'test' removed required gate command 'npm run typecheck'/);
  check({
    workflow: realCi.replace("      - run: npm run typecheck", "      - continue-on-error: true\n        run: npm run typecheck"),
  }, /anti-tamper.*job 'test' removed required gate command 'npm run typecheck'/);
  check({
    workflow: realCi.replace("      - run: npm run typecheck", "      - name: npm run typecheck\n        run: echo ok"),
  }, /anti-tamper.*job 'test' removed required gate command 'npm run typecheck'/);
  check({
    workflow: realCi.replace("    needs: [gates, test, test-macos, test-windows]", "    needs: [gates, test, test-windows]"),
  }, /anti-tamper.*removed 'test-macos' from ci\.needs/);
  check({
    workflow: realCi.replace("\n    if: always()\n", "\n"),
  }, /anti-tamper.*dropped 'if: always\(\)' on job 'ci'/);
  check({
    pkg: { ...realPkg, scripts: { ...realPkg.scripts, test: "echo ok" } },
  }, /anti-tamper.*scripts\.test was neutered or weakened/);
  check({
    pkg: { ...realPkg, scripts: { ...realPkg.scripts, gate: "true" } },
  }, /anti-tamper.*scripts\.gate was neutered or weakened/);
  check({
    pkg: { ...realPkg, scripts: { ...realPkg.scripts, build: "node plugins/codexclaw/scripts/build.mjs || true" } },
  }, /anti-tamper.*scripts\.build was neutered or weakened/);
  check({
    workflow: realCi + "\n# harmless trailing comment\n",
    pkg: { ...realPkg, scripts: { ...realPkg.scripts, extra: "echo harmless" } },
  });
});
