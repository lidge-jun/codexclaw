import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { scanExports } from "../scripts/lint-exports.mjs";
import { checkSizeRatchet, diffRegressions, inspectSource, lowerSizeRatchet, sizeFindings } from "../scripts/lint-discipline.mjs";

const scan = source => inspectSource("src/file.ts", source);
const rules = source => inspectSource("file.test.ts", source).findings.map(f => f.rule);

test("computed keys and inline functions obey both caps exactly once", () => {
  const body = "{\n" + "go();\n".repeat(162) + "if (ok) go();\n".repeat(45) + "}";
  const cases = [
    `class C { [sym]() ${body} }`, `const obj = { *[Symbol.iterator]() ${body} };`,
    `arr.map((x) => ${body});`, `useMemo(() => ${body}, []);`, `app.get("/", async () => ${body});`,
    `(() => ${body})();`, `arr.map(function(x) ${body});`, `arr.map(function f(x) ${body});`,
    `const f = x => ${body};`, `class C { f() ${body} }`,
  ];
  assert.deepEqual(cases.map(code => [...scan(code).functions.values()]), cases.map(() => [{ line: 1, lines: 209, branches: 45 }]));
  for (const code of cases) assert.deepEqual(sizeFindings(scan(code)).map(f => f.rule), ["fn-size", "fn-branches"]);
  assert.deepEqual(sizeFindings(scan("arr.map(x => " + "x || ".repeat(41) + "0)")).map(f => f.rule), ["fn-branches"]);
});

test("promise function handlers distinguish an empty body from a documented reason", () => {
  const cases = ["function() {}", "function(e) { /**/ }", "async function named(e) { ; }"];
  assert.deepEqual(cases.map(fn => scan(`p.catch(${fn})`).findings.map(f => f.rule)), cases.map(() => ["empty-catch"]));
  assert.deepEqual(scan("p.catch(function(e) { /* request was cancelled */ }); p.catch(log);").findings, []);
});

test("direct code reads in matchers are checked without flagging unrelated reads", () => {
  const cases = ["/test/.test(readFileSync('main.ts', 'utf8'))", "/x/.exec(await fs.readFile('a.jsx'))",
    "assert.match(readFileSync('main.ts'), /x/)", "s.includes(readFileSync('main.js'))", "s.indexOf(readFile('a.tsx'))"];
  assert.deepEqual(cases.map(rules), cases.map(() => ["test-source-grep"]));
  assert.deepEqual(rules("/x/.test(readFileSync('file.txt')); test('read', () => readFileSync('main.ts'));"), []);
  assert.deepEqual(rules("/ok/.test(x) && readFileSync('main.ts')"), []);
});

test("production skill scripts include every code extension and exclude generated files", () => {
  const paths = ["ts", "tsx", "js", "jsx", "mjs", "cjs"].map(ext => "skills/demo/scripts/a." + ext);
  const excluded = ["fixtures", "dist", "node_modules"].map(dir => `skills/demo/scripts/${dir}/a.ts`);
  const graph = scanExports([...paths, ...excluded], () => "export const dead = 1");
  assert.deepEqual(graph.unusedExports, paths.map(p => p + "::dead").sort());
});

test("type cycles shrink exactly, while runtime and folder cycles always block", t => {
  const pluginRoot = mkdtempSync(join(tmpdir(), "cxc-cycles-"));
  t.after(() => rmSync(pluginRoot, { recursive: true, force: true }));
  const baselinePath = join(pluginRoot, "baseline.json");
  const options = { pluginRoot, baselinePath };
  const dir = join(pluginRoot, "components/a/src");
  mkdirSync(dir, { recursive: true });
  const put = (name, code) => writeFileSync(join(dir, name + ".ts"), code);
  const save = typeCycles => writeFileSync(baselinePath, JSON.stringify({ typeCycles }));
  save([]);
  put("a", "import type { B } from './b.js'; export type A = B");
  put("b", "import type { A } from './a.js'; export type B = A");
  const first = checkSizeRatchet(options);
  assert.match(first.violations.join("\n"), /import-cycle: .*a\.ts.*b\.ts/);
  assert.equal(lowerSizeRatchet(options).ok, false);
  save(first.measured.typeCycles);
  assert.equal(checkSizeRatchet(options).ok, true);
  put("b", "import type { A } from './a.js'; import './c.js'; export type B = A");
  put("c", "import './a.js'");
  assert.match(checkSizeRatchet(options).violations.join("\n"), /import-cycle: .*a\.ts.*b\.ts.*c\.ts.*a\.ts/);
  put("c", "");
  put("a", "import './b.js'");
  put("b", "import './a.js'");
  assert.match(checkSizeRatchet({ ...options, strictExact: false }).violations.join("\n"), /import-cycle:/);
  put("a", ""); put("b", "");
  assert.equal(checkSizeRatchet(options).ok, false);
  assert.equal(checkSizeRatchet({ ...options, strictExact: false }).ok, true);
  assert.ok(lowerSizeRatchet(options).lowered > 0);
  assert.deepEqual(checkSizeRatchet(options).measured.typeCycles, []);
  assert.equal(checkSizeRatchet(options).ok, true);
  for (const folder of ["one", "two"]) mkdirSync(join(dir, folder));
  put("one/a", "import type { B } from '../two/b'");
  put("two/b", "export type B = number");
  put("two/c", "import type { D } from '../one/d'");
  put("one/d", "export type D = number");
  assert.match(checkSizeRatchet(options).violations.join("\n"), /import-cycle: .*one.*two.*one/);
});

test("architecture rejects direct source imports and permits compiled component entry points", t => {
  const pluginRoot = mkdtempSync(join(tmpdir(), "cxc-boundaries-"));
  t.after(() => rmSync(pluginRoot, { recursive: true, force: true }));
  const put = (name, code) => {
    const path = join(pluginRoot, name);
    mkdirSync(resolve(path, ".."), { recursive: true });
    writeFileSync(path, code);
  };
  const options = { pluginRoot, baselinePath: join(pluginRoot, "baseline.json") };
  put("baseline.json", "{}");
  put("components/a/src/x.ts", "import type { Y } from '../../b/src/y.js'; import '../../../gui/src/g'; import '../../../skills/demo/s'");
  put("components/b/src/y.ts", "export type Y = number");
  put("gui/src/g.ts", "");
  put("skills/demo/s.js", "import('../../gui/src/g')");
  put("scripts/run.mjs", "export * from '../gui/src/g'; import '../skills/demo/s'");
  for (const exportsOnly of [true, false]) {
    const { violations } = checkSizeRatchet({ ...options, exportsOnly });
    assert.equal(violations.filter(v => v.startsWith("arch-boundary: ")).length, 6);
    assert.match(violations.join("\n"), /arch-boundary: components\/a\/src\/x\.ts -> components\/b\/src\/y\.ts \(.+\)/);
  }
  put("components/a/src/x.ts", "import type { Y } from '../../b/dist/y.js'");
  put("scripts/run.mjs", ""); put("skills/demo/s.js", "");
  assert.equal(checkSizeRatchet(options).ok, true);
  put("components/b/src/index.ts", "");
  put("components/a/src/sub/direct.ts", "import '../../../b/src'");
  assert.match(checkSizeRatchet(options).violations.join("\n"), /arch-boundary: .*direct\.ts -> .*b\/src\/index\.ts/);
  put("components/a/src/sub/direct.ts", "");
  put("components/b/src/sub/extra.ts", "import '../../../a/dist/x.js'");
  assert.match(checkSizeRatchet(options).violations.join("\n"), /import-cycle: .*components\/a.*components\/b.*components\/a/);
});

test("method budgets include signatures, accessors and object methods, excluding control blocks", () => {
  for (const signature of ["run()", "constructor()", "private static async run<T>(x: T): Promise<T>", "public get value(): number", "protected set value(x: number)", "get data(): { x: number }"]) {
    const method = (lines, branches) => scan(`class C {\n${signature} {\n${"go();\n".repeat(lines - 3)}${"if (ok) go();".repeat(branches)}\n}\n}`);
    assert.deepEqual(sizeFindings(method(200, 40)), []);
    assert.deepEqual(sizeFindings(method(201, 40)).map(f => f.rule), ["fn-size"], signature);
    assert.deepEqual(sizeFindings(method(200, 41)).map(f => f.rule), ["fn-branches"], signature);
  }
  for (const ext of ["js", "cjs", "jsx", "ts", "tsx", "mjs"]) {
    const result = inspectSource("file." + ext, "call();\n".repeat(501));
    assert.deepEqual(sizeFindings(result).map(f => f.rule), ext === "mjs" ? [] : ["file-size"]);
  }
  for (const [prefix, suffix] of [
    ["function f(): { a: number }", ""], ["function f(): Promise<Map<K, { a: [T, U] }>>", ""],
    ["const f: (x: { a: number }) => void = (x) =>", ""], ["const f: () => { ok: boolean } = () =>", ""],
    ["class C { run = (x: number) =>", "}"], ["const api = { run: x =>", "}"], ["exports.f = (x) =>", ""],
    ["class C { run(x: number): [number, string]", "}"], ["class C { prop = 1\n run()", "}"],
    ["class C { @decorator\n run(): Map<K, [T, U]>", "}"],
  ]) {
    const result = scan(prefix + " {\n" + "if (x) run();\n".repeat(200) + "}" + suffix);
    assert.deepEqual(sizeFindings(result).map(f => f.rule), ["fn-size", "fn-branches"], prefix);
  }
  const chain = scan("const f = (x: number) =>\n" + "x\n? 1 :\n".repeat(41) + "0\nconst y = 1");
  assert.deepEqual(chain.functions.get("f"), { line: 1, lines: 84, branches: 41 });
  assert.deepEqual([...scan(`const a = ok && /["']/g.test(x); function after() {}`).functions.keys()], ["after"]);
  const obj = scan("const api = { run() { if (a) { go(); } }, async load() {} };");
  assert.deepEqual([...obj.functions.keys()], ["run", "load"]);
  assert.equal(obj.functions.get("run").branches, 1);
});

test("production type positions distinguish explicit any from property names", () => {
  const bad = ["Array<any>", "Record<string, any>", "Promise<any>", "string | any", "string & any", "any[]", "any[][]", "Map<string, any, T>", "[string, any, number]"];
  const lines = [...bad.map(type => `let x: ${type};`), "type Rows = any[];", "const x = <any>value;",
    "type X = any;", "type Y<T = any> = T;", "type F = () => any;", "let f: (x: string) => any;",
    "type A = [any, string];", "type B = [string, any];", "type P = (any);", "let p: (any);"];
  for (const path of ["src/a.ts", "src/a.tsx"]) {
    assert.deepEqual(inspectSource(path, lines.join("\n")).findings.map(f => [f.rule, f.line]),
      lines.map((_, i) => ["no-explicit-any", i + 1]));
    const safe = 'const o = { x: 1, any: 2 }; type T = { any?: string, any?(): void }; o.any > 1; const obj = { a, any, c }; fn(x, any, y); const label = "Foo<any>"; /* | any */';
    assert.deepEqual(inspectSource(path, safe).findings, []);
    const values = 'const any = 1, company = any, many = (any); const arr = [any, any]; const f = (x: string) => any; fn(any); obj.any; "any"; // any\nfunction get() { return anyValue; }';
    assert.deepEqual(inspectSource(path, values).findings, []);
  }
});

test("explicit any is a production TypeScript regression", t => {
  const safe = 'const label = ": any as any"; /* as any */ let row: Record<string, unknown>; // : any';
  const bad = "let row: any;\nconst value = row as any;";
  for (const path of ["src/view.ts", "src/view.tsx"]) {
    const before = inspectSource(path, safe);
    const after = inspectSource(path, bad);
    assert.deepEqual(before.findings, []);
    assert.deepEqual(after.findings.map(f => [f.rule, f.line]), [["no-explicit-any", 1], ["no-explicit-any", 2]]);
    assert.equal(diffRegressions(before, after).length, 2);
  }
  for (const path of ["file.test.ts", "test/view.tsx", "file.js", "file.mjs"]) assert.deepEqual(inspectSource(path, bad).findings, []);
  const cwd = mkdtempSync(join(tmpdir(), "cxc-any-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  writeFileSync(join(cwd, "input.ts"), bad);
  const result = spawnSync(process.execPath, [resolve(import.meta.dirname, "../bin/cxc.mjs"), "lint", "--files", "input.ts", "--json"], { cwd, encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.deepEqual(JSON.parse(result.stdout).files[0].issues.map(i => i.rule), ["no-explicit-any", "no-explicit-any"]);
});

test("polling includes do-while and single statements but stops at the loop boundary", () => {
  const loops = ["do { setTimeout(next, 1); } while (!ready());", "while (!ready()) setTimeout(next, 1);",
    "for (let n = 0; n < 3; n++) setTimeout(next, n);"];
  assert.deepEqual(loops.map(rules), loops.map(() => ["test-fixed-sleep"]));
  assert.deepEqual(rules("while (pending) tick(); setTimeout(next, 1);"), []);
  assert.deepEqual(rules("do { tick(); } while (pending)\nsetTimeout(next, 1);"), []);
});

test("lexical checks distinguish comments, fixed waits, mock targets and controlled time", () => {
  assert.deepEqual(rules("while (ready()) { tick(); } setTimeout(next, 5);"), []);
  for (const loop of ["while (!ready()) { if (waiting) { setTimeout(next, 10); } }",
    "for (let n = 0; n < 3; n++) { setTimeout(check, n); }",
    "while (pending) { await new Promise(r => setTimeout(r, 10)); }"]) assert.deepEqual(rules(loop), ["test-fixed-sleep"]);
  for (const call of ["sleep(2)", "new Promise(r => setTimeout(r, 100))", "new Promise(r => setTimeout(r, delay))",
    "import { setTimeout } from 'node:timers/promises'; await setTimeout(10)",
    "import { setTimeout as wait } from 'timers/promises'; await wait(10)"]) assert.deepEqual(rules(call), ["test-fixed-sleep"]);
  for (const call of ["assert.ok(Date.now())", "expect(new Date()).toEqual(d)", "expect(x).toBe(Date.now())",
    "const now = Date.now(); assert.ok(now > 0)", "assert.ok(performance.now())"]) assert.deepEqual(rules(call), ["test-wall-clock"]);
  for (const clock of ["clock", "testClock", "fakeClock"]) assert.deepEqual(rules(`assert.equal(Date.now(), ${clock}.now())`), []);
  for (const call of ["vi.mock('./a')", "jest.mock('../a')", "vi.doMock('@/a')", "mock.module('#a')", "vi.mock('~/a')", "jest.mock('src/a')", "new Proxy({}, {})",
    "Proxy.revocable({}, {})", "vi.mock('@app/a')", "jest.mock('@lib/b')", "mock.module('packages/c')"]) {
    assert.deepEqual(rules(call), ["test-internal-mock"], call);
  }
  assert.deepEqual(rules("vi.mock('react'); expect(new Date(0)); setTimeout(fn, 1);"), []);
  for (const check of ["/x/.test(src)", "src.indexOf('x')", "src.match(/x/)", "src.includes('x')", "expect(src).toMatch(/x/)", "expect(src).toContain('x')"]) {
    assert.deepEqual(rules(`const file = join(root, 'view.css'); const src = await readFile(file); ${check}`), ["test-source-grep"]);
  }
  assert.deepEqual(rules("const src = readFileSync('a.js'); assert.match(other, /a/);"), []);
  const allow = "// discipline-allow: test-source-grep exercises source contract\n";
  const read = "const s = readFileSync('file.js'); /foo/.test(s);";
  assert.deepEqual(rules(allow + read), []);
  assert.deepEqual(rules(allow + read + "\ns.indexOf('bar')"), ["test-source-grep"]);
  assert.deepEqual(rules("const s = readFileSync('file.js');\n" + allow + "/foo/.test(s)"), []);
  assert.equal(diffRegressions(scan(""), scan(allow)).length, 1);
  assert.deepEqual(rules("test('a', () => assert.equal(1, 1)); test('b', () => assert.equal(1, 1));"), ["test-duplicate"]);
  for (const code of ["try {} catch { ; }", "try {} catch { /**/ }", "p.catch(() => {})"]) {
    assert.deepEqual(scan(code).findings.map(f => f.rule), ["empty-catch"]);
  }
  for (const binding of ["", "(error)"]) {
    assert.deepEqual(scan(`try {} catch ${binding} { }`).findings.map(f => f.rule), ["empty-catch"]);
    assert.deepEqual(scan(`try {} catch ${binding} { /* reason */ }`).findings, []);
  }
  for (const op of ["===", "!==", "==", "!="]) {
    for (const name of ["process.env.NODE_ENV", "process.env['NODE_ENV']"]) {
      for (const code of [`${name} ${op} 'test'`, `'test' ${op} ${name}`]) assert.deepEqual(scan(code).findings.map(f => f.rule), ["prod-test-env"]);
    }
  }
  const suppressed = scan("// @ts-expect-error: missing upstream type\nf();");
  assert.equal(diffRegressions(scan(""), suppressed).length, 1);
  assert.deepEqual(diffRegressions(suppressed, suppressed), []);
});

test("downstream correction registry fails closed on missing subrules, malformed flags and unknown enforcers", t => {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "cxc-registry-")));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const dir = join(cwd, ".codexclaw", "corrections");
  mkdirSync(dir, { recursive: true });
  const path = join(dir, "registry.json");
  const cli = (...args) => spawnSync(process.execPath, [resolve(import.meta.dirname, "../bin/cxc.mjs"), "correct", "--check", ...args], { cwd, encoding: "utf8" });
  const item = { id: "local", enforcer: "lint-discipline:production", badFixture: "bad.ts", goodFixture: "good.ts", expectedRules: ["empty-catch", "prod-test-env"] };
  writeFileSync(path, JSON.stringify({ rules: [item] }));
  writeFileSync(join(dir, "good.ts"), "close();");
  const bad = ["try {} catch {}", "NODE_ENV === 'test'"];
  writeFileSync(join(dir, "bad.ts"), bad.join("\n"));
  const result = cli("--json");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).registryPath, path);
  for (const [i, id] of item.expectedRules.entries()) {
    writeFileSync(join(dir, "bad.ts"), bad[1 - i]);
    const failure = cli("--registry", path);
    assert.equal(failure.status, 1);
    assert.ok(failure.stderr.includes(id));
  }
  assert.equal(cli("--registry").status, 1);
  assert.equal(cli("--registry", "missing.json").status, 1);
  item.enforcer = "unknown";
  writeFileSync(path, JSON.stringify({ rules: [item] }));
  assert.equal(cli().status, 1);
});

test("typed and default arrows, directives, tags and test options survive lexical boundaries", () => {
  for (const start of ["const f: Handler = ", "export default "]) {
    const result = scan(start + "(n: number) => {\n" + "if (n) run();\n".repeat(41) + "};");
    assert.deepEqual(sizeFindings(result).map(f => f.rule), ["fn-branches"]);
  }
  for (const call of ["describe.only('a', fn)", "describe.skip('a', fn)", "xit('a', fn)", "test.todo('a')",
    "test('a', ctx => ctx.skip())", "test('a', function (c) { c.skip(); })", "test('a', { skip: !false }, fn)",
    "test('a', { skip: 1 }, fn)", "fdescribe('a', fn)", "xdescribe('a', fn)", "fit('a', fn)", "xtest('a', fn)",
    "test('a', { skip: true }, fn)", "it({ only: true }, fn)", "t.skip()", "t.skip(' ')"]) {
    assert.deepEqual(rules(call), ["test-unreasoned-skip"], call);
  }
  assert.deepEqual(rules("test('a', { skip: false }, fn); it('b', { skip: win && 'requires POSIX' }, fn);"), []);
  assert.deepEqual(rules("test('a', { skip: 'reason' }, t => { run({ only: true }); t.skip('reason'); });"), []);
  assert.equal(scan("// SPDX-License-Identifier: MIT\n// @ts-nocheck -- has a reason").findings[0].rule, "comment-suppression");
  for (const directive of ["eslint-disable-next-line", "oxlint-disable", "@ts-ignore", "biome-ignore", "v8 ignore next", "c8 ignore next", "istanbul ignore next"]) {
    const result = scan("// SPDX-License-Identifier: MIT\n// " + directive);
    assert.equal(result.suppressions, 1);
    assert.deepEqual(result.findings.map(f => f.rule), ["comment-suppression"]);
  }
  for (const tag of ["@param name", "@returns", "@param x —", "@returns -", "@returns ..."]) assert.equal(scan("/** " + tag + " */").findings[0].rule, "comment-jsdoc-empty");
  for (const ref of ["refs #42", "closes #123456", "TODO #123", "FIXME #123", "RFC #123", "issue #123", "fixes #123", "org/repo#123", "https://a/#123", "#abc", "color #0123"]) {
    assert.deepEqual(scan("// " + ref).findings, [], ref);
  }
  for (const ref of ["#42", "#123456", "moved in #1234.", "see #42.", "see #123456."]) {
    assert.equal(scan("// " + ref).findings[0].rule, "comment-narration");
  }
});

test("only production imports retire unused exports and runtime cycles block lowering", t => {
  const modules = {
    "skills/demo/scripts/api.mjs": "export const used = 1, dead = 2",
    "gui/src/view.tsx": "export const view = 1\nconst b = 2, c = 3",
    "bin/task.mjs": "export const task = 1",
    "scripts/use.mjs": "import * as a from '../skills/demo/scripts/api.mjs'; a.used(); const obj = { a: 1 }; obj.a;",
    "scripts/index.mjs": "export * from '../gui/src/view.tsx'",
    "scripts/consumer.mjs": "async function run() { const { task } = await import('../bin/task.mjs'); task(); }",
    "scripts/api.mjs": "export const ci = 1, cli = 2, dead = 3",
    "../../.github/scripts/check.mjs": "import {ci} from '../../plugins/codexclaw/scripts/api.mjs'",
    "../../bin/cli.mjs": "import {cli} from '../plugins/codexclaw/scripts/api.mjs'",
  };
  const graph = () => scanExports(Object.keys(modules), path => modules[path]);
  assert.deepEqual(graph().unusedExports, ["scripts/api.mjs::dead", "skills/demo/scripts/api.mjs::dead"]);
  delete modules["scripts/index.mjs"];
  delete modules["scripts/consumer.mjs"];
  assert.deepEqual(graph().unusedExports, ["bin/task.mjs::task", "gui/src/view.tsx::view", "scripts/api.mjs::dead", "skills/demo/scripts/api.mjs::dead"]);
  const pluginRoot = mkdtempSync(join(tmpdir(), "cxc-exports-"));
  t.after(() => rmSync(pluginRoot, { recursive: true, force: true }));
  const put = (path, source) => {
    const file = join(pluginRoot, path);
    mkdirSync(resolve(file, ".."), { recursive: true });
    writeFileSync(file, source);
  };
  const api = "components/sample/src/api.ts";
  const key = api + "::testOnly";
  const baselinePath = join(pluginRoot, "baseline.json");
  const options = { pluginRoot, baselinePath };
  put(api, 'export const live = 1, testOnly = 2; export type Row = number; export default live;');
  put("scripts/nested/barrel.mjs", 'export { live as renamed } from "../../components/sample/dist/api.js";');
  const use = 'import { renamed } from "./nested/barrel.mjs"; import main, { type Row } from "../components/sample/src/api.ts";';
  put("scripts/use.mjs", use);
  for (const file of ["test/run.mjs", "fixtures/run.mjs", "dist/run.mjs", "nested/example.test.mjs"]) {
    put("scripts/" + file, 'import { testOnly } from "../../components/sample/src/api.ts";');
  }
  put("scripts/ns.mjs", 'import * as api from "../components/sample/src/api.ts"; api.live();');
  put("baseline.json", "{}");
  assert.deepEqual(checkSizeRatchet(options).measured.unusedExports, [key]);
  assert.equal(lowerSizeRatchet(options).ok, false);
  put("baseline.json", JSON.stringify({ unusedExports: [key] }));
  assert.equal(checkSizeRatchet(options).ok, true);
  put("scripts/use.mjs", use.replace("type Row", "type Row, testOnly"));
  assert.equal(checkSizeRatchet(options).lowerable.length, 1);
  assert.deepEqual(lowerSizeRatchet(options), { ok: true, lowered: 1 });
  put("scripts/use.mjs", use);
  assert.match(checkSizeRatchet(options).violations[0], /unused-exports.*testOnly/);
  put("scripts/use.mjs", use.replace("type Row", "type Row, testOnly"));
  put("scripts/nested/barrel.mjs", 'import "../use.mjs"; export { live as renamed } from "../../components/sample/src/api.ts";');
  assert.match(lowerSizeRatchet(options).violations.join("\n"), /import-cycle: .*barrel.mjs.*use.mjs.*barrel.mjs/);
});
