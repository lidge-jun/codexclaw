import { after, test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, rmSync, mkdirSync, writeFileSync, existsSync, readFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync, spawnSync } from "node:child_process";
import { type OrchestrateCommitHooks, parseOrchestrateCliArgs, renderOrchestrateHelp, renderOrchestrateParseError, runOrchestrateCli, resolveSession } from "../src/orchestrate-cli.ts";
import { writeState, readState, defaultState, STATE_DIR, SESSIONS_SUBDIR, LEDGER_FILE } from "../src/state.ts";
import {
  buildGoalplan,
  effectiveActiveWorkPhaseId,
  goalplanWriteLockDir,
  readGoalplan,
  writeGoalplan,
  type Goalplan,
} from "../src/goalplan.ts";
import { captureSourceIdentity } from "../src/source-identity.ts";
import { defaultInterview, DIMENSIONS } from "../src/interview.ts";

const expectedTaskFields = [
  { id: "t-1", dependsOn: [], outcome: "first task verified" },
  { id: "t-2", dependsOn: ["t-1"], outcome: "second task verified" },
];

function taskFields(plan: Goalplan) {
  return plan.workPhases[0].tasks.map(({ id, dependsOn, outcome }) => ({ id, dependsOn, outcome }));
}

function readyInterview() {
  const t = defaultInterview();
  for (const d of DIMENSIONS) t.dimensions[d] = { level: "max", known: ["x"], unknown: [], confidence: 1 };
  t.scanRounds = 1;
  t.lastScanRoundId = 1;
  return t;
}

const root = mkdtempSync(join(tmpdir(), "codexclaw-cli-"));
after(() => rmSync(root, { recursive: true, force: true }));

function freshCwd(): string {
  return mkdtempSync(join(root, "case-"));
}
function seedPlanUnit(cwd: string): string {
  const unit = join(cwd, "devlog", "_plan", "000000_test-unit");
  mkdirSync(unit, { recursive: true });
  writeFileSync(join(unit, "000_plan.md"), "# 000 — test plan\n", "utf8");
  return "devlog/_plan/000000_test-unit";
}
function seedSession(cwd: string, id: string, phase: ReturnType<typeof defaultState>["phase"] = "IDLE"): void {
  writeState(cwd, { ...defaultState(id), phase });
}
function ledgerLines(cwd: string): Array<Record<string, unknown>> {
  const p = join(cwd, STATE_DIR, LEDGER_FILE);
  if (!existsSync(p)) return [];
  return readFileSync(p, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
}

test("wp3: explicit agent CLI enters P/I; adjacent work edges remain gated", () => {
  for (const phase of ["P", "I"] as const) {
    const cwd = freshCwd();
    seedSession(cwd, "wp3-cli-entry", "IDLE");
    const result = runOrchestrateCli({ verb: phase, attest: null,
      session: "wp3-cli-entry", cwd, json: false });
    assert.equal(result.code, 0, result.output);
    assert.equal(readState(cwd, "wp3-cli-entry").phase, phase);
    const rows = ledgerLines(cwd);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].from, "IDLE");
    assert.equal(rows[0].to, phase);
    assert.equal(rows[0].reason, "cli");
    if (phase === "P") {
      const denied = runOrchestrateCli({ verb: "A", attest: null,
        session: "wp3-cli-entry", cwd, json: false });
      assert.equal(denied.code, 1);
      assert.equal(readState(cwd, "wp3-cli-entry").phase, "P");
      assert.equal(ledgerLines(cwd).length, 1);
    }
  }
});

test("parseOrchestrateCliArgs: verb + structural --attest (single quoted token)", () => {
  const r = parseOrchestrateCliArgs(["a", "--attest", '{"from":"P","to":"A","did":"x y z"}'], "/tmp");
  assert.ok("verb" in r);
  assert.equal(r.verb, "A");
  assert.deepEqual(r.attest, { from: "P", to: "A", did: "x y z" });
});

test("parseOrchestrateCliArgs: unknown verb -> error", () => {
  const r = parseOrchestrateCliArgs(["idle"], "/tmp");
  assert.ok("error" in r);
});

test("parseOrchestrateCliArgs: help tokens return help result", () => {
  for (const argv of [["--help"], ["-h"], ["help"], ["status", "--help"]]) {
    const r = parseOrchestrateCliArgs(argv, "/tmp");
    assert.ok("help" in r, `${argv.join(" ")} should parse as help`);
  }
});

test("parseOrchestrateCliArgs: malformed --attest sets attestError, no throw", () => {
  const r = parseOrchestrateCliArgs(["a", "--attest", "{nope}"], "/tmp");
  assert.ok("verb" in r);
  assert.ok(r.attestError);
});

const FILE_ATTEST = '{"from":"P","to":"A","did":"wrote the plan from a file"}';

const crlf = '{\r\n"from":"P",\r\n"to":"A",\r\n"did":"crlf attest"\r\n}\r\n';
for (const [name, content, flags, did] of [
  ["session", FILE_ATTEST, ["--session", "s1"], "wrote the plan from a file"],
  ["late --cwd", FILE_ATTEST, [], "wrote the plan from a file"],
  ["CRLF", crlf, [], "crlf attest"],
  ["UTF-8 BOM", "\uFEFF" + FILE_ATTEST, [], "wrote the plan from a file"],
] as const) {
  test(`--attest-file resolves against --cwd with ${name}`, () => {
    const cwd = freshCwd();
    writeFileSync(join(cwd, "att.json"), content, "utf8");
    const r = parseOrchestrateCliArgs(["a", ...flags, "--attest-file", "att.json", "--cwd", cwd], "/unused");
    assert.ok("verb" in r);
    assert.equal(r.attestError, undefined);
    assert.equal(r.attest?.from, "P");
    assert.equal(r.attest?.did, did);
  });
}

test("#31: --attest-file on a missing path sets attestError", () => {
  const cwd = freshCwd();
  const r = parseOrchestrateCliArgs(["a", "--attest-file", "nope.json", "--cwd", cwd], "/unused");
  assert.ok("verb" in r);
  assert.match(r.attestError ?? "", /could not read the attest file/);
  assert.equal(r.attest, null);
});

test("#31: --attest and --attest-file together are rejected", () => {
  const cwd = freshCwd();
  writeFileSync(join(cwd, "att.json"), FILE_ATTEST, "utf8");
  const r = parseOrchestrateCliArgs(
    ["a", "--attest", FILE_ATTEST, "--attest-file", "att.json", "--cwd", cwd],
    "/unused",
  );
  assert.ok("verb" in r);
  assert.match(r.attestError ?? "", /not both/);
});

test("#31: --attest-file with no argument sets attestError", () => {
  const r = parseOrchestrateCliArgs(["a", "--attest-file"], "/tmp");
  assert.ok("verb" in r);
  assert.match(r.attestError ?? "", /requires a path argument/);
});

test("#31: win32 help shows the file form; posix help keeps the inline examples", () => {
  const win = renderOrchestrateHelp("win32");
  assert.match(win, /--attest-file/);
  assert.ok(!win.includes("--attest '{"), "win32 help must not suggest inline JSON");
  const linux = renderOrchestrateHelp("linux");
  assert.ok(linux.includes("--attest '{"), "posix help keeps the inline examples");
  assert.match(linux, /--attest <json> \| --attest-file <path>/);
});

test("orchestrate help exits 0 and does not mutate state or ledger", () => {
  const empty = freshCwd();
  const parsed = parseOrchestrateCliArgs(["--help"], empty);
  assert.ok("help" in parsed);
  const help = runOrchestrateCli(parsed);
  assert.equal(help.code, 0);
  assert.match(help.output, /cxc orchestrate/);
  assert.equal(existsSync(join(empty, STATE_DIR, SESSIONS_SUBDIR)), false);
  assert.equal(existsSync(join(empty, STATE_DIR, LEDGER_FILE)), false);

  const existing = freshCwd();
  seedSession(existing, "s1", "P");
  const statePath = join(existing, STATE_DIR, SESSIONS_SUBDIR, "s1.json");
  const ledgerPath = join(existing, STATE_DIR, LEDGER_FILE);
  writeFileSync(ledgerPath, '{"x":1}\n');
  const before = [statePath, ledgerPath].map(path => readFileSync(path));
  assert.equal(runOrchestrateCli({ help: true, cwd: existing }).code, 0);
  assert.deepEqual([statePath, ledgerPath].map(path => readFileSync(path)), before);
});

for (const attestError of [undefined, "attest JSON is not valid JSON"]) {
  test(`P->A refuses ${attestError ?? "missing attestation"} without changing the session`, () => {
    const cwd = freshCwd();
    seedSession(cwd, "s1", "P");
    const r = runOrchestrateCli({ verb: "A", attest: null, attestError, session: "s1", cwd, json: false });
    assert.equal(r.code, 1);
    assert.match(r.output, /current=P/);
    assert.match(r.output, attestError ? /attest JSON is not valid JSON/ : /attestation|did/i);
    assert.equal(readState(cwd, "s1").phase, "P");
    assert.deepEqual(ledgerLines(cwd), []);
  });
}

test("AGENT-GATED: P->A WITH valid --attest advances + ledger reason 'cli'", () => {
  const cwd = freshCwd();
  seedSession(cwd, "s2", "P");
  const planUnit = seedPlanUnit(cwd);
  const r = runOrchestrateCli({ verb: "A", attest: { from: "P", to: "A", did: "audited", planUnit, research: { size: "skip", reason: "test fixture, no outside facts" } }, session: "s2", cwd, json: false });
  assert.equal(r.code, 0);
  assert.equal(readState(cwd, "s2").phase, "A");
  const led = ledgerLines(cwd);
  assert.equal(led.at(-1)?.reason, "cli");
  assert.equal(led.at(-1)?.to, "A");
});

test("PLAN-GATE: P->A requires a real plan and inherits its minimum workClass", () => {
  const cwd = freshCwd();
  seedSession(cwd, "sg", "P");
  const go = (planUnit?: string, workClass?: string) => runOrchestrateCli({
    verb: "A", session: "sg", cwd, json: false,
    attest: { from: "P", to: "A", did: "audited the plan", planUnit, workClass, research: { size: "skip", reason: "test fixture, no outside facts" } },
  });
  const bare = go();
  assert.equal(bare.code, 1);
  assert.match(bare.output, /planUnit/);
  assert.match(bare.output, /cxc plan init/);
  assert.equal(readState(cwd, "sg").phase, "P");
  const ghost = go("devlog/_plan/000000_missing");
  assert.equal(ghost.code, 1);
  assert.match(ghost.output, /does not exist/);
  const planUnit = seedPlanUnit(cwd);
  writeFileSync(join(cwd, planUnit, "000_plan.md"), "# Plan\nClass: C4\n");
  const lower = go(planUnit, "C2");
  assert.equal(lower.code, 1);
  assert.match(lower.output, /workClass downgrade from C4 to C2/);
  assert.equal(readState(cwd, "sg").phase, "P");
  assert.deepEqual(ledgerLines(cwd), []);
  const ok = go(planUnit);
  assert.equal(ok.code, 0, ok.output);
  assert.equal(readState(cwd, "sg").phase, "A");
  assert.equal(readState(cwd, "sg").workClass, "C4");
  const bypass = runOrchestrateCli({ verb: "B", session: "sg", cwd, json: false, attest: { from: "A", to: "B", did: "audited", workClass: "C2", auditOutput: "VERDICT: PASS", auditVerdict: "pass" } });
  assert.equal(bypass.code, 1);
  assert.equal(readState(cwd, "sg").phase, "A");
});

test("RESEARCH-GATE-01: a refused P->A changes nothing; an accepted one records the research entry", () => {
  const cwd = freshCwd();
  seedSession(cwd, "sr", "P");
  const planUnit = seedPlanUnit(cwd);
  const go = (research?: { size: string; reason?: string; record?: string }) =>
    runOrchestrateCli({ verb: "A", attest: { from: "P", to: "A", did: "wrote the plan", planUnit, ...(research ? { research } : {}) }, session: "sr", cwd, json: false });
  const before = readFileSync(join(cwd, STATE_DIR, "sessions", "sr.json"), "utf8");
  const bare = go();
  assert.equal(bare.code, 1);
  assert.match(bare.output, /P -> A requires "research"/);
  assert.equal(go({ size: "standard", record: "001_research.md" }).code, 1);
  assert.equal(readFileSync(join(cwd, STATE_DIR, "sessions", "sr.json"), "utf8"), before);
  assert.deepEqual(ledgerLines(cwd), []);
  const research = { size: "skip", reason: "follows src/client.ts:42" };
  const ok = go(research);
  assert.equal(ok.code, 0, ok.output);
  assert.equal(readState(cwd, "sr").phase, "A");
  assert.deepEqual(ledgerLines(cwd).at(-1)?.research, research);
});

test("260714 wp4: goalplan-bound gated edge requires matching workPhaseId", () => {
  const cwd = freshCwd();
  writeState(cwd, { ...defaultState("wb", "unit-bind"), phase: "B" as never, slug: "unit-bind" });
  const plan = buildGoalplan({ objective: "binding test" });
  plan.slug = "unit-bind";
  plan.workPhases = [
    { id: "wp1", title: "one", status: "in_progress", tasks: [], criteriaIds: [] },
    { id: "wp2", title: "two", status: "pending", tasks: [], criteriaIds: [] },
  ];
  writeGoalplan(cwd, plan);
  const missing = runOrchestrateCli({ verb: "C", attest: { from: "B", to: "C", did: "built it" }, session: "wb", cwd, json: false });
  assert.equal(missing.code, 1);
  assert.match(missing.output, /workPhaseId/);
  assert.equal(readState(cwd, "wb").phase, "B");
  const wrong = runOrchestrateCli({ verb: "C", attest: { from: "B", to: "C", did: "built it", workPhaseId: "wp2" }, session: "wb", cwd, json: false });
  assert.equal(wrong.code, 1);
  assert.match(wrong.output, /LOOP-UNIT-CHAIN-01/);
  const ok = runOrchestrateCli({ verb: "C", attest: { from: "B", to: "C", did: "built it", workPhaseId: "wp1" }, session: "wb", cwd, json: false });
  assert.equal(ok.code, 0, ok.output);
  assert.equal(readState(cwd, "wb").phase, "C");
});

test("WP3: A->B without auditOutput is rejected; with verdict, advances", () => {
  const cwd = freshCwd();
  seedSession(cwd, "s2b", "A");
  const bare = runOrchestrateCli({ verb: "B", attest: { from: "A", to: "B", did: "audited it myself" }, session: "s2b", cwd, json: false });
  assert.equal(bare.code, 1);
  assert.match(bare.output, /auditOutput/);
  assert.equal(readState(cwd, "s2b").phase, "A");
  const withAudit = runOrchestrateCli({
    verb: "B",
    attest: { from: "A", to: "B", did: "audit folded back", auditOutput: "reviewer: GO; refs verified", auditVerdict: "pass" },
    session: "s2b", cwd, json: false,
  });
  assert.equal(withAudit.code, 0);
  assert.equal(readState(cwd, "s2b").phase, "B");
});

test("A->B CLI rejects auditVerdict=fail with blocked reason", () => {
  const cwd = freshCwd();
  seedSession(cwd, "s2c", "A");
  const r = runOrchestrateCli({
    verb: "B",
    attest: { from: "A", to: "B", did: "audit found blockers", auditOutput: "VERDICT: FAIL", auditVerdict: "fail" },
    session: "s2c", cwd, json: false,
  });
  assert.equal(r.code, 1);
  assert.match(r.output, /blocked/);
  assert.match(r.output, /SAME reviewer/);
  assert.equal(readState(cwd, "s2c").phase, "A");
});

test("C->D with failing exitCode is rejected (gated check)", () => {
  const cwd = freshCwd();
  seedSession(cwd, "s3", "C");
  const r = runOrchestrateCli({ verb: "D", attest: { from: "C", to: "D", did: "ran", checkOutput: "x", exitCode: 1 }, session: "s3", cwd, json: false });
  assert.equal(r.code, 1);
  assert.equal(readState(cwd, "s3").phase, "C");
});

test("G1: C->D with passing attest CLOSES to IDLE (D is not a resting state)", () => {
  const cwd = freshCwd();
  seedSession(cwd, "s3c", "C");
  const r = runOrchestrateCli({ verb: "D", attest: { from: "C", to: "D", did: "checks passed", checkOutput: "tests 1 pass 1", exitCode: 0 }, session: "s3c", cwd, json: false });
  assert.equal(r.code, 0);
  assert.match(r.output, /→ IDLE/);
  const st = readState(cwd, "s3c");
  assert.equal(st.phase, "IDLE", "CLI D must close the cycle to IDLE, not rest at D");
  const led = ledgerLines(cwd);
  const last = led.at(-1);
  assert.equal(last?.from, "C");
  assert.equal(last?.to, "IDLE");
  assert.equal(last?.reason, "done");
  assert.equal(led.filter((l) => l.to === "D").length, 0, "no intermediate phase=D ledger row");
});

test("G2: explicit --session with an UNKNOWN id refuses to mutate (no divergent session minted)", () => {
  const cwd = freshCwd();
  seedSession(cwd, "real-sess", "P");
  const r = runOrchestrateCli({ verb: "A", attest: { from: "P", to: "A", did: "x" }, session: "ghost-9999", cwd, json: false });
  assert.equal(r.code, 1);
  assert.match(r.output, /unknown session 'ghost-9999'/);
  assert.ok(!existsSync(join(cwd, STATE_DIR, SESSIONS_SUBDIR, "ghost-9999.json")), "no divergent session file may be written");
});

test("G2: reserved 'cli' key may bootstrap a terminal session even with no file yet", () => {
  const cwd = freshCwd();
  mkdirSync(join(cwd, STATE_DIR, SESSIONS_SUBDIR), { recursive: true });
  const r = runOrchestrateCli({ verb: "I", attest: { from: "IDLE", to: "I", did: "interview start" }, session: "cli", cwd, json: false });
  assert.equal(r.code, 0, r.output);
  assert.equal(readState(cwd, "cli").phase, "I");
});

test("illegal edge from IDLE is refused", () => {
  const cwd = freshCwd();
  seedSession(cwd, "s4", "IDLE");
  const r = runOrchestrateCli({ verb: "C", attest: null, session: "s4", cwd, json: false });
  assert.equal(r.code, 1);
  assert.match(r.output, /illegal transition|attestation/i);
});

test("status renders phase; reset clears to IDLE", () => {
  const cwd = freshCwd();
  seedSession(cwd, "s5", "C");
  const st = runOrchestrateCli({ verb: "status", attest: null, session: "s5", cwd, json: false });
  assert.match(st.output, /session=s5/);
  assert.match(st.output, /phase=C/);
  const rs = runOrchestrateCli({ verb: "reset", attest: null, session: "s5", cwd, json: false });
  assert.equal(rs.code, 0);
  assert.match(rs.output, /current=C -> IDLE/);
  assert.equal(readState(cwd, "s5").phase, "IDLE");
  const noop = runOrchestrateCli({ verb: "reset", attest: null, session: "s5", cwd, json: false });
  assert.equal(noop.code, 0);
  assert.match(noop.output, /current=IDLE/);
});

test("mutating verb with no session and empty dir -> error (no silent divergence)", () => {
  const cwd = freshCwd();
  const r = runOrchestrateCli({ verb: "P", attest: null, cwd, json: false });
  assert.equal(r.code, 1);
  assert.match(r.output, /require an explicit --session/);
});

test("G3: mutating verb WITHOUT --session refuses even when sessions exist (fork-FSM fix)", () => {
  const cwd = freshCwd();
  seedSession(cwd, "victim", "P");
  const r = runOrchestrateCli({ verb: "A", attest: { from: "P", to: "A", did: "foreign audit" }, cwd, json: false });
  assert.equal(r.code, 1);
  assert.match(r.output, /require an explicit --session/);
  assert.equal(readState(cwd, "victim").phase, "P");
  const rr = runOrchestrateCli({ verb: "reset", attest: null, cwd, json: false });
  assert.equal(rr.code, 1);
  assert.match(rr.output, /require an explicit --session/);
  assert.equal(readState(cwd, "victim").phase, "P");
  const planUnit = seedPlanUnit(cwd);
  const ok = runOrchestrateCli({ verb: "A", attest: { from: "P", to: "A", did: "owner audit", planUnit, research: { size: "skip", reason: "test fixture, no outside facts" } }, cwd, json: false, session: "victim" });
  assert.equal(ok.code, 0);
  assert.equal(readState(cwd, "victim").phase, "A");
});

test("status with no session reports it without creating one", () => {
  const cwd = freshCwd();
  const r = runOrchestrateCli({ verb: "status", attest: null, cwd, json: false });
  assert.equal(r.code, 0);
  assert.match(r.output, /no active session/);
  assert.equal(existsSync(join(cwd, STATE_DIR, SESSIONS_SUBDIR)), false);
});

test("parse error renderer includes phase for an explicit existing session", () => {
  const cwd = freshCwd();
  seedSession(cwd, "s1", "P");
  const parsed = parseOrchestrateCliArgs(["wat", "--session", "s1", "--cwd", cwd], "/unused");
  assert.ok("error" in parsed);
  if (!("error" in parsed)) return;
  const out = renderOrchestrateParseError(parsed);
  assert.match(out, /current=P/);
  assert.match(out, /run cxc orchestrate --help/);
  assert.equal(readState(cwd, "s1").phase, "P");
  assert.deepEqual(ledgerLines(cwd), []);
});

test("resolveSession: explicit wins; latest-mtime otherwise; null on empty", () => {
  const cwd = freshCwd();
  assert.equal(resolveSession(cwd), null);
  const dir = join(cwd, STATE_DIR, SESSIONS_SUBDIR);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "old.json"), "{}");
  writeFileSync(join(dir, "new.json"), "{}");
  const past = Date.now() / 1000 - 100;
  utimesSync(join(dir, "old.json"), past, past);
  assert.equal(resolveSession(cwd), "new");
  assert.equal(resolveSession(cwd, "explicit"), "explicit");
});

function distCli(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  return resolve(here, "..", "dist", "cli.js");
}

function runDistStatus(cwd: string): { status: number | null; stdout: string } {
  let last = { status: null as number | null, stdout: "" };
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = spawnSync(process.execPath, [distCli(), "orchestrate", "status", "--session", "binsess", "--cwd", cwd], { encoding: "utf8" });
    last = { status: res.status, stdout: res.stdout ?? "" };
    if (res.status === 0 && /phase=P/.test(last.stdout)) return last;
  }
  return last;
}

test("dist cli: `cli.js orchestrate status` runs end-to-end", () => {
  const cwd = freshCwd();
  seedSession(cwd, "binsess", "P");
  const res = runDistStatus(cwd);
  assert.equal(res.status, 0);
  assert.match(res.stdout, /phase=P/);
});

test("dist cli: unknown orchestrate verb reports current phase with explicit session", () => {
  const cwd = freshCwd();
  seedSession(cwd, "binsess", "P");
  const res = spawnSync(process.execPath, [distCli(), "orchestrate", "wat", "--session", "binsess", "--cwd", cwd], { encoding: "utf8" });
  assert.equal(res.status, 1);
  assert.match(res.stderr, /current=P/);
  assert.match(res.stderr, /cxc orchestrate --help/);
  assert.equal(readState(cwd, "binsess").phase, "P");
  assert.deepEqual(ledgerLines(cwd), []);
});

test("G20: I->P needs the interview flag — refused without it, advances with it (no --attest)", () => {
  const denied = freshCwd();
  try {
    seedSession(denied, "s1", "I");
    const r = runOrchestrateCli({ verb: "P", attest: null, session: "s1", cwd: denied, json: false });
    assert.equal(r.code, 1, "I->P without the interview flag must be refused");
    assert.match(r.output, /interview/i);
    assert.equal(readState(denied, "s1").phase, "I");
  } finally { rmSync(denied, { recursive: true, force: true }); }

  const allowed = freshCwd();
  try {
    writeState(allowed, { ...defaultState("s1"), phase: "I", interview: readyInterview() });
    const r = runOrchestrateCli({ verb: "P", attest: null, session: "s1", cwd: allowed, json: false });
    assert.equal(r.code, 0, `I->P with the interview flag should advance: ${r.output}`);
    assert.equal(readState(allowed, "s1").phase, "P");
  } finally { rmSync(allowed, { recursive: true, force: true }); }
});

test("I->P agent override succeeds with an unready interview", () => {
  const cwd = freshCwd();
  seedSession(cwd, "s1", "I");
  const r = runOrchestrateCli({
    verb: "P",
    attest: { from: "I", to: "P", did: "interview done", override: true },
    session: "s1",
    cwd,
    json: false,
  });
  assert.equal(r.code, 0, r.output);
  assert.match(r.output, /agent override/);
  assert.equal(readState(cwd, "s1").phase, "P");
  assert.equal(readState(cwd, "s1").interview, null);
  const last = ledgerLines(cwd).at(-1);
  assert.equal(last?.actor, "agent");
  assert.equal(last?.override, true);
  assert.deepEqual(last?.scanEvidence, { scanRounds: 0, highContradictionCount: 0 });
});

test("I->P agent override without override flag is soft-gate blocked", () => {
  const cwd = freshCwd();
  seedSession(cwd, "s1", "I");
  const r = runOrchestrateCli({
    verb: "P",
    attest: { from: "I", to: "P", did: "interview done" },
    session: "s1",
    cwd,
    json: false,
  });
  assert.equal(r.code, 1);
  assert.match(r.output, /soft-gate/);
  assert.equal(readState(cwd, "s1").phase, "I");
});

test("I->P with a ready interview uses the normal path without override", () => {
  const cwd = freshCwd();
  writeState(cwd, { ...defaultState("s1"), phase: "I", interview: readyInterview() });
  const r = runOrchestrateCli({ verb: "P", attest: null, session: "s1", cwd, json: false });
  assert.equal(r.code, 0, r.output);
  assert.equal(readState(cwd, "s1").phase, "P");
  assert.equal(ledgerLines(cwd).at(-1)?.override, undefined);
});

for (const [name, from, to, did, error] of [
  ["empty did", "I", "P", "", /placeholder/i],
  ["placeholder did", "I", "P", "done", /placeholder/i],
  ["mismatched edge", "P", "A", "interview complete with evidence", /from\/to must be I\/P/i],
] as const) {
  test(`I->P agent override rejects ${name}`, () => {
    const cwd = freshCwd();
    seedSession(cwd, "s1", "I");
    const r = runOrchestrateCli({
      verb: "P", attest: { from, to, did, override: true }, session: "s1", cwd, json: false,
    });
    assert.equal(r.code, 1);
    assert.match(r.output, error);
    assert.equal(readState(cwd, "s1").phase, "I");
  });
}

test("I->P agent override preserves existing partial tracker", () => {
  const cwd = freshCwd();
  const partial = defaultInterview(3);
  partial.dimensions.goal = { level: "max", known: ["real-goal"], unknown: [], confidence: 0.9 };
  partial.contradictions = [{ contradictionId: "c1", severity: "medium", summary: "test contradiction" }];
  partial.assumptions = [{ id: "a1", text: "test assumption", recorded: true }];
  writeState(cwd, { ...defaultState("s1"), phase: "I", interview: partial });

  const r = runOrchestrateCli({
    verb: "P",
    attest: { from: "I", to: "P", did: "interview complete despite partial tracker", override: true },
    session: "s1", cwd, json: false,
  });
  assert.equal(r.code, 0, r.output);
  const after = readState(cwd, "s1");
  assert.equal(after.phase, "P");
  assert.equal(after.interview?.roundId, 3);
  assert.equal(after.interview?.contradictions?.length, 1);
  assert.equal(after.interview?.assumptions?.length, 1);
  assert.equal(after.interview?.dimensions?.goal?.known?.[0], "real-goal");
});

test("G20: abort-to-I edges P->I, A->I, B->I are ungated (no --attest)", () => {
  for (const from of ["P", "A", "B"] as const) {
    const cwd = freshCwd();
    seedSession(cwd, "s1", from);
    const r = runOrchestrateCli({ verb: "I", attest: null, session: "s1", cwd, json: false });
    assert.equal(r.code, 0, `${from}->I should be free: ${r.output}`);
    assert.equal(readState(cwd, "s1").phase, "I");
  }
});

test("G20: illegal edge I->B is refused (no attest can force a non-adjacency)", () => {
  const cwd = freshCwd();
  seedSession(cwd, "s1", "I");
  const r = runOrchestrateCli({ verb: "B", attest: null, session: "s1", cwd, json: false });
  assert.equal(r.code, 1);
  assert.equal(readState(cwd, "s1").phase, "I");
});

function seedBoundCycleAtC(cwd: string, id: string, slug: string, taskStatus: "pending" | "done") {
  const plan = buildGoalplan({ objective: "cycle completion gate" });
  plan.slug = slug;
  plan.workPhases = [
    {
      id: "wp-1",
      title: "first",
      status: "in_progress",
      tasks: [{
        id: "t-1",
        title: "the work",
        status: taskStatus,
        ...(taskStatus === "done" ? { outcome: "focused tests passed" } : {}),
      }],
      criteriaIds: [],
    },
    { id: "wp-2", title: "second", status: "pending", tasks: [], criteriaIds: [] },
  ];
  plan.activeWorkPhaseId = "wp-1";
  writeGoalplan(cwd, plan);
  const epoch = "c-test-epoch";
  writeState(cwd, { ...defaultState(id), phase: "C", slug, checkEpoch: epoch, flags: { interview: false, auditPassed: true, checkPassed: false } });
  seedReceipt(cwd, id, epoch);
}

function seedReceipt(cwd: string, id: string, epoch: string): string {
  const dir = join(cwd, STATE_DIR, "evidence", id);
  mkdirSync(dir, { recursive: true });
  const p = join(dir, "test-receipt.json");
  writeFileSync(p, JSON.stringify({
    kind: "test",
    sourceIdentity: captureSourceIdentity(cwd, { excludeCodexclawArtifacts: true }),
    command: "npm test",
    exitCode: 0,
    createdAt: new Date().toISOString(),
    ownerSessionId: id,
    checkEpoch: epoch,
  }));
  return p;
}

function goalplanPath(cwd: string, slug: string): string {
  return join(cwd, STATE_DIR, "goalplans", slug, "goalplan.json");
}

const dAttest = (id: string) => JSON.stringify({
  from: "C", to: "D", did: "ran the suite", checkOutput: "722 pass", exitCode: 0, workPhaseId: "wp-1",
  testReceiptPath: `.codexclaw/evidence/${id}/test-receipt.json`,
});

test("D-close is refused while the active work-phase still has open tasks, and writes nothing", () => {
  const cwd = gitRepo();
  const id = "cycle-pending";
  seedBoundCycleAtC(cwd, id, "cycle-gate-pending", "pending");
  const before = readFileSync(goalplanPath(cwd, "cycle-gate-pending"), "utf8");

  const r = runOrchestrateCli(parsedDclose(cwd, id));

  assert.equal(r.code, 1);
  assert.match(r.output, /open task/);
  assert.match(r.output, /t-1/);
  assert.match(r.output, /CYCLE-COMPLETION-01/);
  assert.equal(readState(cwd, id).phase, "C");
  assert.equal(ledgerLines(cwd).length, 0);
  assert.equal(readFileSync(goalplanPath(cwd, "cycle-gate-pending"), "utf8"), before);
});

test("D-close on a bound session is refused when the goalplan cannot be read", () => {
  const cwd = gitRepo();
  const id = "cycle-unreadable";
  seedBoundCycleAtC(cwd, id, "cycle-gate-gone", "done");
  rmSync(goalplanPath(cwd, "cycle-gate-gone"), { force: true });

  const r = runOrchestrateCli(parsedDclose(cwd, id));

  assert.equal(r.code, 1);
  assert.match(r.output, /could not be read/);
  assert.equal(readState(cwd, id).phase, "C");
  assert.equal(ledgerLines(cwd).length, 0);
});

for (const [status, refusal] of [
  ["empty", /the plan is empty/],
  ["blocked", /Dependency deadlock: work-phase wp-1 is blocked/],
] as const) {
  test("D-close preserves the " + status + " plan", () => {
    const { cwd, id, slug } = cycle("cycle-" + status);
    const plan = readGoalplan(cwd, slug)!;
    plan.activeWorkPhaseId = null;
    plan.workPhases = status === "empty" ? [] : [{ id: "wp-1", title: "stuck", status, tasks: [], criteriaIds: [] }];
    writeGoalplan(cwd, plan);
    const before = readFileSync(goalplanPath(cwd, slug));
    const r = runOrchestrateCli(parsedDclose(cwd, id));
    assert.equal(r.code, 1);
    assert.match(r.output, refusal);
    assert.equal(readState(cwd, id).phase, "C");
    assert.equal(ledgerLines(cwd).length, 0);
    assert.deepEqual(readFileSync(goalplanPath(cwd, slug)), before);
  });
}

test("an unbound (HITL) session closes its cycle exactly as before", () => {
  const cwd = freshCwd();
  const id = "cycle-hitl";
  writeState(cwd, { ...defaultState(id), phase: "C", flags: { interview: false, auditPassed: true, checkPassed: false } });

  const args = parseOrchestrateCliArgs(["d", "--session", id, "--cwd", cwd, "--attest", '{"from":"C","to":"D","did":"ran the suite","checkOutput":"722 pass","exitCode":0}'], cwd);
  assert.ok(!("error" in args));
  const r = runOrchestrateCli(args as never);

  assert.equal(r.code, 0);
  assert.equal(
    r.output,
    `orchestrate D: current=C -> IDLE (C → IDLE, cycle closed, session ${id})`,
  );
  assert.doesNotMatch(r.output, /close target/);
  assert.equal(readState(cwd, id).phase, "IDLE");
});

test("070: C>D without exitCode is refused, and the CLI writes nothing", () => {
  const cwd = freshCwd();
  const id = "exit-missing";
  writeState(cwd, { ...defaultState(id), phase: "C", flags: { interview: false, auditPassed: true, checkPassed: false } });

  const args = parseOrchestrateCliArgs(["d", "--session", id, "--cwd", cwd, "--attest",
    '{"from":"C","to":"D","did":"ran the suite","checkOutput":"1702 pass"}'], cwd);
  assert.ok(!("error" in args));
  const r = runOrchestrateCli(args as never);

  assert.equal(r.code, 1);
  assert.match(r.output, /exitCode/);
  assert.equal(readState(cwd, id).phase, "C");
  assert.equal(ledgerLines(cwd).length, 0);
});

let template: string | undefined;
function gitRepo(): string {
  const cwd = freshCwd();
  if (!template) {
    const seed = freshCwd();
    const git = (...args: string[]) => execFileSync("git", args, { cwd: seed });
    git("init", "-q");
    writeFileSync(join(seed, "seed.txt"), "seed\n");
    git("add", "seed.txt");
    git("-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-qm", "seed");
    template = seed;
  }
  cpSync(template, cwd, { recursive: true });
  return cwd;
}

function seedAtB(cwd: string, id: string) {
  writeState(cwd, {
    ...defaultState(id),
    phase: "B",
    flags: { interview: false, auditPassed: true, checkPassed: false },
    phaseEntrySource: captureSourceIdentity(cwd, { excludeCodexclawArtifacts: true }),
  });
}

const C_ATTEST = '{"from":"B","to":"C","did":"implemented the slice"}';

test("B>C is refused when the source never changed during B", () => {
  const cwd = gitRepo();
  seedAtB(cwd, "delta-none");

  const args = parseOrchestrateCliArgs(["c", "--session", "delta-none", "--cwd", cwd, "--attest", C_ATTEST], cwd);
  assert.ok(!("error" in args));
  const r = runOrchestrateCli(args as never);

  assert.equal(r.code, 1);
  assert.match(r.output, /source is unchanged/);
  assert.match(r.output, /SOURCE-DELTA-01/);
  assert.equal(readState(cwd, "delta-none").phase, "B");
});

test("B>C passes once B actually changed something", () => {
  const cwd = gitRepo();
  seedAtB(cwd, "delta-yes");
  writeFileSync(join(cwd, "implemented.ts"), "export const x = 1;\n");

  const args = parseOrchestrateCliArgs(["c", "--session", "delta-yes", "--cwd", cwd, "--attest", C_ATTEST], cwd);
  assert.ok(!("error" in args));
  const r = runOrchestrateCli(args as never);

  assert.equal(r.code, 0);
  assert.equal(readState(cwd, "delta-yes").phase, "C");
});

test("B>C without a snapshot (legacy session or no git) is left alone", () => {
  const cwd = freshCwd();
  writeState(cwd, { ...defaultState("delta-legacy"), phase: "B", flags: { interview: false, auditPassed: true, checkPassed: false } });

  const args = parseOrchestrateCliArgs(["c", "--session", "delta-legacy", "--cwd", cwd, "--attest", C_ATTEST], cwd);
  assert.ok(!("error" in args));
  const r = runOrchestrateCli(args as never);

  assert.equal(r.code, 0);
  assert.equal(readState(cwd, "delta-legacy").phase, "C");
});

test("entering B snapshots the source, and leaving B clears it", () => {
  const cwd = gitRepo();
  writeState(cwd, { ...defaultState("delta-life"), phase: "A", flags: { interview: false, auditPassed: false, checkPassed: false } });

  const toB = parseOrchestrateCliArgs(["b", "--session", "delta-life", "--cwd", cwd, "--attest",
    '{"from":"A","to":"B","did":"audited","auditOutput":"VERDICT: PASS","auditVerdict":"pass"}'], cwd);
  assert.ok(!("error" in toB));
  assert.equal(runOrchestrateCli(toB as never).code, 0);
  const atB = readState(cwd, "delta-life");
  assert.equal(atB.phase, "B");
  assert.ok(atB.phaseEntrySource, "entering B must snapshot the source");
  assert.equal(atB.phaseEntrySource?.kind, "resolved");

  writeFileSync(join(cwd, "work.ts"), "export const y = 2;\n");
  const toC = parseOrchestrateCliArgs(["c", "--session", "delta-life", "--cwd", cwd, "--attest", C_ATTEST], cwd);
  assert.ok(!("error" in toC));
  assert.equal(runOrchestrateCli(toC as never).code, 0);
  assert.equal(readState(cwd, "delta-life").phaseEntrySource, null, "a snapshot must not outlive its phase");
});

test("wp4: gated attest binds to dependency-aware effective workPhaseId", () => {
  const cwd = freshCwd();
  try {
    writeState(cwd, { ...defaultState("dep-bind"), phase: "B" as never, slug: "dep-bind" });
    const plan = buildGoalplan({ objective: "dependency binding" });
    plan.slug = "dep-bind";
    plan.schemaVersion = 3;
    plan.activeWorkPhaseId = "blocked-child";
    plan.workPhases = [
      { id: "upstream", title: "upstream", status: "blocked", blockedReason: "external", dependsOn: [], tasks: [], criteriaIds: [] },
      { id: "blocked-child", title: "blocked child", status: "in_progress", dependsOn: ["upstream"], tasks: [], criteriaIds: [] },
      { id: "ready", title: "ready", status: "pending", dependsOn: [], tasks: [], criteriaIds: [] },
    ];
    writeGoalplan(cwd, plan);

    const stale = runOrchestrateCli({
      verb: "C",
      attest: { from: "B", to: "C", did: "worked", workPhaseId: "blocked-child" },
      session: "dep-bind",
      cwd,
      json: false,
    });
    assert.equal(stale.code, 1);
    assert.match(stale.output, /active work-phase is ready/);

    const ready = runOrchestrateCli({
      verb: "C",
      attest: { from: "B", to: "C", did: "worked", workPhaseId: "ready" },
      session: "dep-bind",
      cwd,
      json: false,
    });
    assert.equal(ready.code, 0, ready.output);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

test("wp4: D-close reports dependency deadlock and writes nothing", () => {
  const cwd = gitRepo();
  const id = "cycle-dependency-deadlock";
  const slug = "cycle-dependency-deadlock";
  const plan = buildGoalplan({ objective: "dependency deadlock" });
  plan.slug = slug;
  plan.schemaVersion = 3;
  plan.workPhases = [
    { id: "wp-1", title: "upstream", status: "blocked", blockedReason: "vendor", dependsOn: [], tasks: [], criteriaIds: [] },
    { id: "wp-2", title: "downstream", status: "pending", dependsOn: ["wp-1"], tasks: [], criteriaIds: [] },
  ];
  plan.activeWorkPhaseId = null;
  writeGoalplan(cwd, plan);
  const before = readFileSync(goalplanPath(cwd, slug), "utf8");
  const epoch = "c-test-epoch";
  writeState(cwd, { ...defaultState(id), phase: "C", slug, checkEpoch: epoch, flags: { interview: false, auditPassed: true, checkPassed: false } });
  seedReceipt(cwd, id, epoch);

  const result = runOrchestrateCli(parsedDclose(cwd, id));
  assert.equal(result.code, 1);
  assert.match(result.output, /Dependency deadlock/);
  assert.match(result.output, /wp-2 waits for work-phase wp-1 \(blocked\)/);
  assert.equal(readState(cwd, id).phase, "C");
  assert.equal(ledgerLines(cwd).length, 0);
  assert.equal(readFileSync(goalplanPath(cwd, slug), "utf8"), before);
});

function goalplanLedgerRows(cwd: string, slug: string): Array<Record<string, unknown>> {
  const path = join(cwd, STATE_DIR, "goalplans", slug, "ledger.jsonl");
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

function seedRecovery(cwd: string, id: string, slug: string, checkEpoch: string) {
  writeState(cwd, {
    ...defaultState(id), slug, checkEpoch,
    dcloseRecovery: { sessionId: id, checkEpoch, closedWorkPhaseId: "wp-1", nextWorkPhaseId: "wp-2" },
  });
}

function cycle(id: string) {
  const cwd = gitRepo();
  const slug = `${id}-plan`;
  seedBoundCycleAtC(cwd, id, slug, "done");
  return { cwd, id, slug };
}

function interruptClose(
  args: ReturnType<typeof parsedDclose>,
  hook: keyof OrchestrateCommitHooks,
) {
  const crash = new Error(hook);
  assert.throws(() => runOrchestrateCli(args, { [hook]: () => { throw crash; } }), error => error === crash);
}

function parsedDclose(cwd: string, id: string) {
  const parsed = parseOrchestrateCliArgs(
    ["d", "--session", id, "--cwd", cwd, "--attest", dAttest(id)],
    cwd,
  );
  assert.ok(!("error" in parsed));
  return parsed;
}

function assertOnlyFirstPhaseClosed(cwd: string, slug: string): void {
  const plan = readGoalplan(cwd, slug)!;
  assert.equal(plan.workPhases.find((workPhase) => workPhase.id === "wp-1")?.status, "done");
  assert.equal(plan.workPhases.find((workPhase) => workPhase.id === "wp-2")?.status, "in_progress");
  assert.equal(plan.activeWorkPhaseId, "wp-2");
  assert.equal(
    goalplanLedgerRows(cwd, slug).filter(
      (row) => row.event === "workphase_done" && row.detail === "closed wp-1",
    ).length,
    1,
  );
}

test("past done phase id in C does not become a recovery marker", () => {
  const cwd = gitRepo();
  const id = "past-done-c";
  const slug = "past-done-c-plan";
  const plan = buildGoalplan({ objective: "past done phase" });
  plan.slug = slug;
  plan.workPhases = [
    { id: "wp-1", title: "past", status: "done", tasks: [], criteriaIds: [] },
    { id: "wp-2", title: "current", status: "in_progress", tasks: [], criteriaIds: [] },
  ];
  plan.activeWorkPhaseId = "wp-2";
  writeGoalplan(cwd, plan);
  writeState(cwd, {
    ...defaultState(id),
    phase: "C",
    slug,
    checkEpoch: "c-past",
    flags: { interview: false, auditPassed: true, checkPassed: true },
  });
  seedReceipt(cwd, id, "c-past");

  const result = runOrchestrateCli(parsedDclose(cwd, id));

  assert.equal(result.code, 1);
  assert.match(result.output, /active work-phase is wp-2/);
  assert.equal(readState(cwd, id).phase, "C");
  assert.equal(readState(cwd, id).dcloseRecovery, null);
  assert.equal(readGoalplan(cwd, slug)!.workPhases[1].status, "in_progress");
});

test("IDLE D attest without a matching marker is refused", () => {
  const cwd = gitRepo();
  const id = "idle-no-marker";
  const slug = "idle-no-marker-plan";
  const plan = buildGoalplan({ objective: "idle without marker" });
  plan.slug = slug;
  plan.workPhases = [{ id: "wp-1", title: "past", status: "done", tasks: [], criteriaIds: [] }];
  plan.activeWorkPhaseId = null;
  writeGoalplan(cwd, plan);
  writeState(cwd, { ...defaultState(id), slug });

  const result = runOrchestrateCli(parsedDclose(cwd, id));

  assert.equal(result.code, 1);
  assert.match(result.output, /cannot transition|illegal|IDLE/);
  assert.equal(readState(cwd, id).phase, "IDLE");
  assert.equal(readState(cwd, id).dcloseRecovery, null);
});

test("a marker from another session cannot authorize recovery", () => {
  const cwd = gitRepo();
  const id = "marker-owner";
  const slug = "marker-owner-plan";
  const plan = buildGoalplan({ objective: "foreign marker" });
  plan.slug = slug;
  plan.workPhases = [
    { id: "wp-1", title: "past", status: "done", tasks: [], criteriaIds: [] },
    { id: "wp-2", title: "current", status: "in_progress", tasks: [], criteriaIds: [] },
  ];
  plan.activeWorkPhaseId = "wp-2";
  writeGoalplan(cwd, plan);
  writeState(cwd, {
    ...defaultState(id),
    phase: "C",
    slug,
    checkEpoch: "c-owner",
    dcloseRecovery: {
      sessionId: "different-session",
      checkEpoch: "c-owner",
      closedWorkPhaseId: "wp-1",
      nextWorkPhaseId: "wp-2",
    },
  });
  seedReceipt(cwd, id, "c-owner");

  const result = runOrchestrateCli(parsedDclose(cwd, id));

  assert.equal(result.code, 1);
  assert.match(result.output, /active work-phase is wp-2/);
  assert.equal(readState(cwd, id).dcloseRecovery, null);
  assert.equal(readGoalplan(cwd, slug)!.workPhases[1].status, "in_progress");
});

test("D-close retry after goalplan commit closes the fixed phase only once", () => {
  const { cwd, id, slug } = cycle("retry-after-goalplan");
  const args = parsedDclose(cwd, id);

  interruptClose(args, "afterGoalplanCommit");
  assert.equal(readState(cwd, id).phase, "C");
  assert.equal(
    goalplanLedgerRows(cwd, slug).filter((row) => row.detail === "closed wp-1").length,
    0,
  );
  assert.deepEqual(readState(cwd, id).dcloseRecovery, {
    sessionId: id,
    checkEpoch: "c-test-epoch",
    closedWorkPhaseId: "wp-1",
    nextWorkPhaseId: "wp-2",
  });

  const retry = runOrchestrateCli(args);
  assert.equal(retry.code, 0, retry.output);
  assert.equal(readState(cwd, id).phase, "IDLE");
  assert.equal(readState(cwd, id).dcloseRecovery, null);
  assertOnlyFirstPhaseClosed(cwd, slug);
  assert.equal(
    ledgerLines(cwd).filter(
      (row) => row.sessionId === id && row.from === "C" && row.to === "IDLE",
    ).length,
    1,
  );
});

test("D-close retry after the recovery marker write closes the fixed phase like a normal close", () => {
  const { cwd, id, slug } = cycle("retry-after-marker");
  const args = parsedDclose(cwd, id);

  const reference = gitRepo();
  seedBoundCycleAtC(reference, "reference-close", "reference-close-plan", "done");
  const uninterrupted = runOrchestrateCli(parsedDclose(reference, "reference-close"));
  assert.equal(uninterrupted.code, 0, uninterrupted.output);
  const referencePlan = readGoalplan(reference, "reference-close-plan")!;

  interruptClose(args, "afterRecoveryMarkerWrite");
  assert.equal(readState(cwd, id).phase, "C");
  assert.deepEqual(readState(cwd, id).dcloseRecovery, {
    sessionId: id,
    checkEpoch: "c-test-epoch",
    closedWorkPhaseId: "wp-1",
    nextWorkPhaseId: "wp-2",
  });
  assert.equal(readGoalplan(cwd, slug)!.workPhases.find((wp) => wp.id === "wp-1")!.status, "in_progress");

  const retry = runOrchestrateCli(args);
  assert.equal(retry.code, 0, retry.output);
  const recovered = readGoalplan(cwd, slug)!;
  assert.deepEqual(
    {
      workPhases: recovered.workPhases.map((wp) => ({ id: wp.id, status: wp.status })),
      activeWorkPhaseId: recovered.activeWorkPhaseId,
    },
    {
      workPhases: referencePlan.workPhases.map((wp) => ({ id: wp.id, status: wp.status })),
      activeWorkPhaseId: referencePlan.activeWorkPhaseId,
    },
  );
  assert.equal(recovered.workPhases.find((wp) => wp.id === "wp-1")!.status, "done");
  assert.equal(recovered.workPhases.find((wp) => wp.id === "wp-2")!.status, "in_progress");
  assert.equal(recovered.activeWorkPhaseId, "wp-2");
  assert.deepEqual(
    goalplanLedgerRows(cwd, slug).filter((row) => row.event === "workphase_started").map((row) => row.detail),
    ["started wp-2"],
  );
  assert.deepEqual(
    goalplanLedgerRows(cwd, slug).filter((row) => row.event === "workphase_done").map((row) => row.detail),
    ["closed wp-1"],
  );
  assert.equal(readState(cwd, id).dcloseRecovery, null);
  rmSync(reference, { recursive: true, force: true });
});

test("all-done close writes its PABCD row inside the first lock and takes no finalization lock", () => {
  const cwd = gitRepo();
  const id = "all-done-single-lock";
  const slug = "all-done-single-lock-plan";
  const plan = buildGoalplan({ objective: "already finished" });
  plan.slug = slug;
  plan.workPhases = [
    { id: "wp-1", title: "first", status: "done", tasks: [], criteriaIds: [] },
  ];
  plan.activeWorkPhaseId = null;
  writeGoalplan(cwd, plan);
  writeState(cwd, { ...defaultState(id), phase: "C", slug, checkEpoch: "c-all-done" });
  seedReceipt(cwd, id, "c-all-done");

  let stateWrites = 0;
  const result = runOrchestrateCli(parsedDclose(cwd, id), {
    afterStateWrite: () => {
      stateWrites += 1;
      mkdirSync(goalplanWriteLockDir(cwd, slug), { recursive: false });
    },
  });

  assert.equal(result.code, 0, result.output);
  assert.doesNotMatch(result.output, /finalization is pending|blocked or superseded/);
  assert.equal(ledgerLines(cwd).length, 1);
  assert.equal(stateWrites, 1);
  assert.equal(readState(cwd, id).phase, "IDLE");
  assert.equal(readState(cwd, id).dcloseRecovery, null);
  assert.deepEqual(
    ledgerLines(cwd).filter((row) => row.sessionId === id && row.from === "C" && row.to === "IDLE")
      .map((row) => [row.checkEpoch, row.closedWorkPhaseId]),
    [["c-all-done", null]],
  );
  assert.deepEqual(goalplanLedgerRows(cwd, slug).filter((row) => row.event === "workphase_done"), []);
  assert.equal(readGoalplan(cwd, slug)!.activeWorkPhaseId, null);
});
for (const [change, reason] of [
  ["late task", /recovery target wp-1 gained 1 open task\(s\) after its marker was written/],
  ["blocked", /recovery target wp-1 is now blocked/],
  ["dependency", /recovery target wp-1 now waits for wp-2/],
] as const) {
  test(`recovery refuses a changed target and retains its marker: ${change}`, () => {
    const { cwd, id, slug } = cycle("changed-target");
    const args = parsedDclose(cwd, id);
    interruptClose(args, "afterRecoveryMarkerWrite");
    const plan = readGoalplan(cwd, slug)!;
    const target = plan.workPhases.find(wp => wp.id === "wp-1")!;
    if (change === "late task") target.tasks.push({ id: "t-late", title: "added late", status: "pending" });
    if (change === "blocked") target.status = "blocked";
    if (change === "dependency") target.dependsOn = ["wp-2"];
    writeGoalplan(cwd, plan);
    const before = readFileSync(goalplanPath(cwd, slug), "utf8");
    const retry = runOrchestrateCli(args);
    assert.equal(retry.code, 1);
    assert.match(retry.output, reason);
    assert.match(retry.output, /The recovery marker was kept/);
    assert.equal(readState(cwd, id).phase, "C");
    assert.deepEqual(readState(cwd, id).dcloseRecovery, {
      sessionId: id, checkEpoch: "c-test-epoch", closedWorkPhaseId: "wp-1", nextWorkPhaseId: "wp-2",
    });
    assert.equal(readFileSync(goalplanPath(cwd, slug), "utf8"), before);
    assert.deepEqual(goalplanLedgerRows(cwd, slug).filter(row => row.event === "workphase_done"), []);
  });
}

test("recovery is refused when a pending task is hidden under the already-closed target", () => {
  const { cwd, id, slug } = cycle("recovery-done-hides-pending");
  const args = parsedDclose(cwd, id);

  interruptClose(args, "afterGoalplanCommit");

  const plan = readGoalplan(cwd, slug)!;
  assert.equal(plan.workPhases.find((wp) => wp.id === "wp-1")!.status, "done");
  assert.equal(plan.activeWorkPhaseId, "wp-2");
  writeGoalplan(cwd, {
    ...plan,
    workPhases: plan.workPhases.map((wp) =>
      wp.id === "wp-1"
        ? { ...wp, tasks: [...wp.tasks, { id: "t-hidden", title: "snuck in", status: "pending" as const }] }
        : wp
    ),
  });
  const before = readFileSync(goalplanPath(cwd, slug), "utf8");

  const retry = runOrchestrateCli(args);

  assert.equal(retry.code, 1);
  assert.match(retry.output, /recovery target wp-1 gained 1 open task\(s\) after its marker was written/);
  assert.match(retry.output, /The recovery marker was kept/);
  assert.equal(readState(cwd, id).phase, "C");
  assert.notEqual(readState(cwd, id).dcloseRecovery, null);
  assert.equal(readFileSync(goalplanPath(cwd, slug), "utf8"), before);
});

for (const forgery of [
  {
    name: "a null cursor stranding an in_progress phase",
    edit: (plan: Goalplan): Goalplan => ({
      ...plan,
      activeWorkPhaseId: null,
      workPhases: plan.workPhases.map((wp) =>
        wp.id === "wp-1" ? { ...wp, status: "done" as const }
          : wp.id === "wp-2" ? { ...wp, status: "in_progress" as const } : wp
      ),
    }),
    cursor: "wp-2",
  },
  {
    name: "a cursor on a phase that cannot run",
    edit: (plan: Goalplan): Goalplan => ({
      ...plan,
      activeWorkPhaseId: "wp-3",
      workPhases: [
        ...plan.workPhases,
        { id: "wp-3", title: "third", status: "blocked" as const, tasks: [], criteriaIds: [] },
      ],
    }),
    cursor: "wp-2",
  },
] as const) {
  test(`recovery rebuilds the cursor from ${forgery.name}`, () => {
    const cwd = gitRepo();
    const id = `recovery-forgery-${forgery.name.replace(/\s+/g, "-").slice(0, 30)}`;
    const slug = `${id}-plan`;
    seedBoundCycleAtC(cwd, id, slug, "done");
    const args = parsedDclose(cwd, id);

    interruptClose(args, "afterRecoveryMarkerWrite");
    writeGoalplan(cwd, forgery.edit(readGoalplan(cwd, slug)!));

    const retry = runOrchestrateCli(args);

    assert.equal(retry.code, 0, retry.output);
    const repaired = readGoalplan(cwd, slug)!;
    assert.equal(repaired.activeWorkPhaseId, forgery.cursor);
    assert.equal(repaired.workPhases.find((wp) => wp.id === "wp-1")!.status, "done");
    assert.equal(readState(cwd, id).phase, "IDLE");
    assert.equal(readState(cwd, id).dcloseRecovery, null);
  });
}

test("a marker naming its own target as successor points at reset, not at a plan fix", () => {
  const { cwd, id, slug } = cycle("recovery-self-successor");
  const statePath = join(cwd, STATE_DIR, SESSIONS_SUBDIR, `${id}.json`);
  const seededState = JSON.parse(readFileSync(statePath, "utf8")) as Record<string, unknown>;
  writeFileSync(statePath, `${JSON.stringify({
    ...seededState,
    dcloseRecovery: {
      sessionId: id,
      checkEpoch: "c-test-epoch",
      closedWorkPhaseId: "wp-1",
      nextWorkPhaseId: "wp-1",
    },
  })}\n`);
  const before = readFileSync(goalplanPath(cwd, slug), "utf8");

  const result = runOrchestrateCli(parsedDclose(cwd, id));

  assert.equal(result.code, 1);
  assert.match(result.output, /names that same work-phase as its successor/);
  assert.match(result.output, new RegExp(`cxc orchestrate reset --session ${id}`));
  assert.doesNotMatch(result.output, /restore that work-phase/);
  assert.equal(readFileSync(goalplanPath(cwd, slug), "utf8"), before);
  assert.equal(readState(cwd, id).phase, "C");
  assert.equal(readState(cwd, id).dcloseRecovery?.nextWorkPhaseId, "wp-1");
});
test("closing an open target does not cancel progress the plan already made", () => {
  const { cwd, id, slug } = cycle("recovery-preserve-progress");
  const seeded = readGoalplan(cwd, slug)!;
  writeGoalplan(cwd, {
    ...seeded,
    workPhases: [
      ...seeded.workPhases,
      { id: "wp-3", title: "third", status: "pending" as const, tasks: [], criteriaIds: [] },
    ],
  });
  const args = parsedDclose(cwd, id);

  interruptClose(args, "afterRecoveryMarkerWrite");
  assert.equal(readState(cwd, id).dcloseRecovery?.nextWorkPhaseId, "wp-2");

  const crashed = readGoalplan(cwd, slug)!;
  writeGoalplan(cwd, {
    ...crashed,
    activeWorkPhaseId: "wp-3",
    workPhases: crashed.workPhases.map((wp) =>
      wp.id === "wp-2" ? { ...wp, status: "done" as const }
        : wp.id === "wp-3" ? { ...wp, status: "in_progress" as const } : wp
    ),
  });

  const retry = runOrchestrateCli(args);

  assert.equal(retry.code, 0, retry.output);
  const repaired = readGoalplan(cwd, slug)!;
  assert.equal(repaired.activeWorkPhaseId, "wp-3");
  assert.deepEqual(
    repaired.workPhases.map((wp) => [wp.id, wp.status]),
    [["wp-1", "done"], ["wp-2", "done"], ["wp-3", "in_progress"]],
  );
  assert.equal(readState(cwd, id).phase, "IDLE");
  assert.equal(readState(cwd, id).dcloseRecovery, null);
});

for (const hook of ["afterRecoveryMarkerWrite", "afterGoalplanCommit"] as const) {
  test(`recovery drops an unready cursor at ${hook}`, () => {
    const { cwd, id, slug } = cycle("recovery-preserve-unready");
    const seeded = readGoalplan(cwd, slug)!;
    writeGoalplan(cwd, {
      ...seeded,
      workPhases: [
        ...seeded.workPhases,
        { id: "wp-3", title: "third", status: "pending" as const, dependsOn: ["wp-4"], tasks: [], criteriaIds: [] },
        { id: "wp-4", title: "fourth", status: "pending" as const, tasks: [], criteriaIds: [] },
      ],
    });
    const args = parsedDclose(cwd, id);
    interruptClose(args, hook);
    assert.equal(readState(cwd, id).dcloseRecovery?.nextWorkPhaseId, "wp-2");

    const crashed = readGoalplan(cwd, slug)!;
    writeGoalplan(cwd, {
      ...crashed,
      activeWorkPhaseId: "wp-3",
      workPhases: crashed.workPhases.map((wp) =>
        wp.id === "wp-2" ? { ...wp, status: "done" as const }
          : wp.id === "wp-3" ? { ...wp, status: "in_progress" as const } : wp
      ),
    });

    const retry = runOrchestrateCli(args);

    assert.equal(retry.code, 0, retry.output);
    const repaired = readGoalplan(cwd, slug)!;
    assert.equal(repaired.activeWorkPhaseId, null);
    assert.equal(effectiveActiveWorkPhaseId(repaired), "wp-4");
    assert.deepEqual(
      repaired.workPhases.map((wp) => [wp.id, wp.status]),
      [["wp-1", "done"], ["wp-2", "done"], ["wp-3", "in_progress"], ["wp-4", "pending"]],
    );
    assert.equal(readState(cwd, id).phase, "IDLE");
    assert.equal(readState(cwd, id).dcloseRecovery, null);
  });
}

test("an absent target refuses a running successor whose dependency is unmet", () => {
  const cwd = gitRepo();
  const id = "cli-recovery-unready-successor";
  const slug = "cli-recovery-unready-successor-plan";
  const plan = buildGoalplan({ objective: "absent target, unready successor" });
  plan.slug = slug;
  plan.workPhases = [
    { id: "wp-2", title: "next", status: "in_progress", dependsOn: ["wp-9"], tasks: [], criteriaIds: [] },
    { id: "wp-9", title: "blocker", status: "pending", tasks: [], criteriaIds: [] },
  ];
  plan.activeWorkPhaseId = null;
  writeGoalplan(cwd, plan);
  const before = readFileSync(goalplanPath(cwd, slug), "utf8");
  seedRecovery(cwd, id, slug, "c-unready");

  const result = runOrchestrateCli(parsedDclose(cwd, id));

  assert.equal(result.code, 1, result.output);
  assert.match(result.output, /now waits for a prerequisite or decision/);
  assert.equal(readFileSync(goalplanPath(cwd, slug), "utf8"), before);
  assert.equal(readState(cwd, id).dcloseRecovery?.nextWorkPhaseId, "wp-2");
});
for (const status of ["pending", "in_progress"] as const) {
  test("absent target restores its recorded " + status + " successor", () => {
    const cwd = gitRepo();
    const id = "recovery-successor";
    const plan = buildGoalplan({ objective: "stranded successor" });
    plan.workPhases = [{ id: "wp-2", title: "next", status, tasks: [], criteriaIds: [] }];
    plan.activeWorkPhaseId = null;
    writeGoalplan(cwd, plan);
    seedRecovery(cwd, id, plan.slug, "c-absent");
    const result = runOrchestrateCli(parsedDclose(cwd, id));
    assert.equal(result.code, 0, result.output);
    const repaired = readGoalplan(cwd, plan.slug)!;
    assert.equal(repaired.activeWorkPhaseId, "wp-2");
    assert.equal(repaired.workPhases[0].status, "in_progress");
    if (status === "pending") {
      const starts = goalplanLedgerRows(cwd, plan.slug).filter(row => row.event === "workphase_started");
      assert.deepEqual(starts.map(row => row.detail), ["started wp-2"]);
    }
    assert.equal(readState(cwd, id).phase, "IDLE");
    assert.equal(readState(cwd, id).dcloseRecovery, null);
  });
}

test("recovery settles when the recorded successor already finished its own cycle", () => {
  const { cwd, id, slug } = cycle("recovery-successor-finished");
  const args = parsedDclose(cwd, id);

  interruptClose(args, "afterGoalplanCommit");
  assert.equal(readState(cwd, id).dcloseRecovery?.nextWorkPhaseId, "wp-2");

  const committed = readGoalplan(cwd, slug)!;
  writeGoalplan(cwd, {
    ...committed,
    activeWorkPhaseId: null,
    workPhases: committed.workPhases.map((wp) =>
      wp.id === "wp-2" ? { ...wp, status: "done" as const } : wp
    ),
  });
  const before = readFileSync(goalplanPath(cwd, slug), "utf8");

  const retry = runOrchestrateCli(args);

  assert.equal(retry.code, 0, retry.output);
  assert.equal(readFileSync(goalplanPath(cwd, slug), "utf8"), before);
  assert.equal(readState(cwd, id).phase, "IDLE");
  assert.equal(readState(cwd, id).dcloseRecovery, null);
  assert.deepEqual(
    goalplanLedgerRows(cwd, slug)
      .filter((row) => row.event === "workphase_started")
      .map((row) => row.detail),
    ["started wp-2"],
  );
  assert.deepEqual(
    goalplanLedgerRows(cwd, slug)
      .filter((row) => row.event === "workphase_done")
      .map((row) => row.detail),
    ["closed wp-1"],
  );
  assert.equal(
    readFileSync(join(cwd, STATE_DIR, LEDGER_FILE), "utf8")
      .split("\n")
      .filter((line) => line.length > 0)
      .map((line) => JSON.parse(line) as Record<string, unknown>)
      .filter((row) => row.sessionId === id && row.from === "C" && row.to === "IDLE"
        && row.closedWorkPhaseId === "wp-1").length,
    1,
  );
});
test("recovery is refused when the marker predates the successor field", () => {
  const { cwd, id, slug } = cycle("recovery-legacy-marker");
  const statePath = join(cwd, STATE_DIR, SESSIONS_SUBDIR, `${id}.json`);
  const seededState = JSON.parse(readFileSync(statePath, "utf8")) as Record<string, unknown>;
  writeFileSync(statePath, `${JSON.stringify({
    ...seededState,
    dcloseRecovery: {
      sessionId: id,
      checkEpoch: "c-test-epoch",
      closedWorkPhaseId: "wp-1",
    },
  })}\n`);
  const before = readFileSync(goalplanPath(cwd, slug), "utf8");

  const result = runOrchestrateCli(parsedDclose(cwd, id));

  assert.equal(result.code, 1);
  assert.match(result.output, /predates the successor field/);
  assert.match(result.output, /The marker was kept/);
  assert.equal(readFileSync(goalplanPath(cwd, slug), "utf8"), before);
  assert.equal(readState(cwd, id).phase, "C");
  assert.equal(readState(cwd, id).dcloseRecovery?.legacy, true);
  assert.deepEqual(goalplanLedgerRows(cwd, slug).filter((row) => row.event === "workphase_done"), []);
});
test("recovery is refused when the recorded successor left the plan", () => {
  const { cwd, id, slug } = cycle("recovery-successor-lost");
  const seeded = readGoalplan(cwd, slug)!;
  writeGoalplan(cwd, {
    ...seeded,
    workPhases: [
      ...seeded.workPhases,
      { id: "wp-3", title: "third", status: "pending" as const, tasks: [], criteriaIds: [] },
    ],
  });
  const args = parsedDclose(cwd, id);

  interruptClose(args, "afterRecoveryMarkerWrite");
  assert.equal(readState(cwd, id).dcloseRecovery?.nextWorkPhaseId, "wp-2");

  const crashed = readGoalplan(cwd, slug)!;
  writeGoalplan(cwd, {
    ...crashed,
    workPhases: crashed.workPhases.filter((wp) => wp.id !== "wp-2"),
  });
  const before = readFileSync(goalplanPath(cwd, slug), "utf8");

  const retry = runOrchestrateCli(args);

  assert.equal(retry.code, 1);
  assert.match(retry.output, /successor wp-2, which is no longer in the plan/);
  assert.match(retry.output, /The recovery marker was kept/);
  assert.equal(readFileSync(goalplanPath(cwd, slug), "utf8"), before);
  assert.equal(readState(cwd, id).phase, "C");
  assert.equal(readState(cwd, id).dcloseRecovery?.nextWorkPhaseId, "wp-2");
  assert.deepEqual(
    goalplanLedgerRows(cwd, slug).filter((row) => row.event === "workphase_started"),
    [],
  );
});

test("recovery with an explicit no-successor marker does not start a phase added later", () => {
  const { cwd, id, slug } = cycle("recovery-null-successor");
  const seeded = readGoalplan(cwd, slug)!;
  writeGoalplan(cwd, {
    ...seeded,
    activeWorkPhaseId: "wp-1",
    workPhases: seeded.workPhases.filter((wp) => wp.id === "wp-1"),
  });
  const args = parsedDclose(cwd, id);

  interruptClose(args, "afterGoalplanCommit");
  assert.equal(readState(cwd, id).dcloseRecovery?.nextWorkPhaseId, null);

  const committed = readGoalplan(cwd, slug)!;
  writeGoalplan(cwd, {
    ...committed,
    workPhases: [
      ...committed.workPhases,
      { id: "wp-9", title: "registered later", status: "pending" as const, tasks: [], criteriaIds: [] },
    ],
  });

  const retry = runOrchestrateCli(args);

  assert.equal(retry.code, 0, retry.output);
  const repaired = readGoalplan(cwd, slug)!;
  assert.equal(repaired.activeWorkPhaseId, null);
  assert.deepEqual(
    repaired.workPhases.map((wp) => [wp.id, wp.status]),
    [["wp-1", "done"], ["wp-9", "pending"]],
  );
  assert.deepEqual(
    goalplanLedgerRows(cwd, slug).filter((row) => row.event === "workphase_started"),
    [],
  );
  assert.equal(readState(cwd, id).phase, "IDLE");
  assert.equal(readState(cwd, id).dcloseRecovery, null);
});
test("recovery finishes the successor the marker recorded, not the one the file names", () => {
  const { cwd, id, slug } = cycle("recovery-marker-beats-cursor");
  const seeded = readGoalplan(cwd, slug)!;
  writeGoalplan(cwd, {
    ...seeded,
    workPhases: [
      ...seeded.workPhases.map((wp) =>
        wp.id === "wp-2" ? { ...wp, status: "in_progress" as const } : wp
      ),
      { id: "wp-3", title: "third", status: "pending" as const, tasks: [], criteriaIds: [] },
    ],
  });
  const args = parsedDclose(cwd, id);

  interruptClose(args, "afterRecoveryMarkerWrite");
  assert.equal(readState(cwd, id).dcloseRecovery?.nextWorkPhaseId, "wp-3");

  const crashed = readGoalplan(cwd, slug)!;
  writeGoalplan(cwd, {
    ...crashed,
    activeWorkPhaseId: "wp-2",
    workPhases: crashed.workPhases.map((wp) =>
      wp.id === "wp-1" ? { ...wp, status: "done" as const } : wp
    ),
  });

  const retry = runOrchestrateCli(args);

  assert.equal(retry.code, 0, retry.output);
  const repaired = readGoalplan(cwd, slug)!;
  assert.equal(repaired.activeWorkPhaseId, "wp-3");
  assert.deepEqual(
    repaired.workPhases.map((wp) => [wp.id, wp.status]),
    [["wp-1", "done"], ["wp-2", "in_progress"], ["wp-3", "in_progress"]],
  );
  assert.deepEqual(
    goalplanLedgerRows(cwd, slug)
      .filter((row) => row.event === "workphase_started")
      .map((row) => row.detail),
    ["started wp-3"],
  );
  assert.deepEqual(
    goalplanLedgerRows(cwd, slug)
      .filter((row) => row.event === "workphase_done")
      .map((row) => row.detail),
    ["closed wp-1"],
  );
  assert.equal(readState(cwd, id).phase, "IDLE");
  assert.equal(readState(cwd, id).dcloseRecovery, null);
});

for (const cursor of ["wp-1", "wp-2"]) {
  test(`recovery repairs a manually completed target with cursor on ${cursor}`, () => {
    const { cwd, id, slug } = cycle("edited-target");
    const args = parsedDclose(cwd, id);
    interruptClose(args, "afterRecoveryMarkerWrite");
    const plan = readGoalplan(cwd, slug)!;
    assert.equal(plan.activeWorkPhaseId, "wp-1");
    plan.activeWorkPhaseId = cursor;
    plan.workPhases.find(wp => wp.id === "wp-1")!.status = "done";
    writeGoalplan(cwd, plan);
    assert.equal(readGoalplan(cwd, slug)!.workPhases.find(wp => wp.id === "wp-2")!.status, "pending");
    const retry = runOrchestrateCli(args);
    assert.equal(retry.code, 0, retry.output);
    assertOnlyFirstPhaseClosed(cwd, slug);
    assert.deepEqual(
      goalplanLedgerRows(cwd, slug).filter(row => row.event === "workphase_started").map(row => row.detail),
      ["started wp-2"],
    );
    assert.equal(readState(cwd, id).phase, "IDLE");
    assert.equal(readState(cwd, id).dcloseRecovery, null);
  });
}

test("all-done close survives a failure right after its state write", () => {
  const cwd = gitRepo();
  const id = "all-done-state-write-failure";
  const slug = "all-done-state-write-failure-plan";
  const plan = buildGoalplan({ objective: "already finished" });
  plan.slug = slug;
  plan.workPhases = [{ id: "wp-1", title: "first", status: "done", tasks: [], criteriaIds: [] }];
  plan.activeWorkPhaseId = null;
  writeGoalplan(cwd, plan);
  writeState(cwd, { ...defaultState(id), phase: "C", slug, checkEpoch: "c-all-done" });
  seedReceipt(cwd, id, "c-all-done");

  assert.throws(
    () => runOrchestrateCli(parsedDclose(cwd, id), {
      afterStateWrite: () => { throw new Error("fail right after the state write"); },
    }),
    /fail right after the state write/,
  );
  assert.equal(
    ledgerLines(cwd).filter((row) => row.sessionId === id && row.from === "C" && row.to === "IDLE").length,
    1,
  );

  const retry = runOrchestrateCli(parsedDclose(cwd, id));
  assert.equal(retry.code, 1);
  assert.equal(
    ledgerLines(cwd).filter((row) => row.sessionId === id && row.from === "C" && row.to === "IDLE").length,
    1,
  );
});

test("recovery refuses when both the target and its recorded successor are gone", () => {
  const cwd = gitRepo();
  const id = "cli-recovery-both-gone";
  const slug = "cli-recovery-both-gone-plan";
  const plan = buildGoalplan({ objective: "target and successor both gone" });
  plan.slug = slug;
  plan.workPhases = [
    { id: "wp-9", title: "unrelated", status: "pending", tasks: [], criteriaIds: [] },
  ];
  plan.activeWorkPhaseId = null;
  writeGoalplan(cwd, plan);
  seedRecovery(cwd, id, slug, "c-both-gone");
  const before = readFileSync(goalplanPath(cwd, slug), "utf8");

  const result = runOrchestrateCli(parsedDclose(cwd, id));

  assert.equal(result.code, 1);
  assert.match(result.output, /the successor wp-2 it recorded is gone too/);
  assert.match(result.output, new RegExp(`cxc orchestrate reset --session ${id}`));
  assert.equal(readFileSync(goalplanPath(cwd, slug), "utf8"), before);
  assert.equal(readState(cwd, id).dcloseRecovery?.closedWorkPhaseId, "wp-1");
  assert.deepEqual(goalplanLedgerRows(cwd, slug), []);
});
test("CLI D-close recovery resumes when the marker target is absent from the plan", () => {
  const cwd = gitRepo();
  const id = "cli-recovery-target-absent";
  const slug = "cli-recovery-target-absent-plan";
  const plan = buildGoalplan({ objective: "resume a partially committed CLI close" });
  plan.slug = slug;
  plan.workPhases = [
    { id: "wp-2", title: "next", status: "in_progress", tasks: [], criteriaIds: [] },
  ];
  plan.activeWorkPhaseId = "wp-2";
  writeGoalplan(cwd, plan);
  seedRecovery(cwd, id, slug, "c-cli-recovery");
  const planPath = goalplanPath(cwd, slug);
  const beforePlan = readFileSync(planPath, "utf8");

  const result = runOrchestrateCli(parsedDclose(cwd, id));

  assert.equal(result.code, 0, result.output);
  assert.equal(
    result.output,
    `orchestrate D: close target wp-1 is complete (cycle closed, session ${id})`,
  );
  assert.doesNotMatch(result.output, /not in the bound goalplan/);
  assert.equal(readFileSync(planPath, "utf8"), beforePlan);
  assert.equal(
    ledgerLines(cwd).filter(
      (row) => row.sessionId === id && row.from === "C" && row.to === "IDLE"
        && row.checkEpoch === "c-cli-recovery" && row.closedWorkPhaseId === "wp-1",
    ).length,
    1,
  );
  assert.equal(readState(cwd, id).phase, "IDLE");
  assert.equal(readState(cwd, id).checkEpoch, null);
  assert.equal(readState(cwd, id).dcloseRecovery, null);
});

for (const [hook, count] of [["afterStateWrite", 0], ["afterPabcdLedgerAppend", 1]] as const) {
  test(`D-close retry appends only missing rows at ${hook}`, () => {
    const { cwd, id, slug } = cycle(`retry-${count}`);
    const args = parsedDclose(cwd, id);
    const closes = () => ledgerLines(cwd).filter(
      row => row.sessionId === id && row.from === "C" && row.to === "IDLE",
    ).length;
    interruptClose(args, hook);
    assert.equal(readState(cwd, id).phase, "IDLE");
    assert.equal(closes(), count);
    const retry = runOrchestrateCli(args);
    assert.equal(retry.code, 0, retry.output);
    assertOnlyFirstPhaseClosed(cwd, slug);
    assert.equal(closes(), 1);
  });
}

test("one session closes two consecutive cycles with distinct close keys", () => {
  const { cwd, id, slug } = cycle("two-cycles-one-session");

  const first = runOrchestrateCli(parsedDclose(cwd, id));
  assert.equal(first.code, 0, first.output);
  assert.equal(readGoalplan(cwd, slug)!.activeWorkPhaseId, "wp-2");

  const secondEpoch = "c-second-cycle";
  writeState(cwd, {
    ...readState(cwd, id),
    phase: "C",
    checkEpoch: secondEpoch,
    dcloseRecovery: null,
    flags: { interview: false, auditPassed: true, checkPassed: true },
  });
  seedReceipt(cwd, id, secondEpoch);
  const secondAttest = JSON.stringify({
    from: "C",
    to: "D",
    did: "verified the second cycle",
    checkOutput: "tests passed",
    exitCode: 0,
    workPhaseId: "wp-2",
    testReceiptPath: `.codexclaw/evidence/${id}/test-receipt.json`,
  });
  const secondArgs = parseOrchestrateCliArgs(
    ["d", "--session", id, "--cwd", cwd, "--attest", secondAttest],
    cwd,
  );
  assert.ok(!("error" in secondArgs));

  const second = runOrchestrateCli(secondArgs as never);

  assert.equal(second.code, 0, second.output);
  assert.equal(readState(cwd, id).phase, "IDLE");
  assert.deepEqual(
    ledgerLines(cwd)
      .filter((row) => row.sessionId === id && row.from === "C" && row.to === "IDLE")
      .map((row) => [row.checkEpoch, row.closedWorkPhaseId]),
    [
      ["c-test-epoch", "wp-1"],
      [secondEpoch, "wp-2"],
    ],
  );
  assert.equal(readGoalplan(cwd, slug)!.workPhases[1].status, "done");
});
test("D-close lock timeout returns code 1 and leaves phase, plan, and both ledgers unchanged", () => {
  const cwd = gitRepo();
  const id = "cycle-lock-timeout";
  const slug = "cycle-gate-lock-timeout";
  seedBoundCycleAtC(cwd, id, slug, "done");
  const lock = join(cwd, STATE_DIR, "goalplans", slug, ".goalplan.lock");
  mkdirSync(lock, { recursive: false });
  writeFileSync(join(lock, "owner.json"), `${JSON.stringify({ pid: 4242 })}\n`);
  const planPath = goalplanPath(cwd, slug);
  const goalplanLedgerPath = join(cwd, STATE_DIR, "goalplans", slug, "ledger.jsonl");
  const beforePlan = readFileSync(planPath, "utf8");
  const beforePabcdLedger = ledgerLines(cwd);
  const beforeGoalplanLedger = existsSync(goalplanLedgerPath)
    ? readFileSync(goalplanLedgerPath, "utf8")
    : "";

  const parsed = parseOrchestrateCliArgs(
    ["d", "--session", id, "--cwd", cwd, "--attest", dAttest(id)],
    cwd,
  );
  assert.ok(!("error" in parsed));
  const result = runOrchestrateCli(parsed as never);

  assert.equal(result.code, 1);
  assert.match(result.output, /\.goalplan\.lock/);
  assert.match(result.output, /D-close was not applied/);
  assert.equal(readState(cwd, id).phase, "C");
  assert.equal(readFileSync(planPath, "utf8"), beforePlan);
  assert.deepEqual(ledgerLines(cwd), beforePabcdLedger);
  assert.equal(
    existsSync(goalplanLedgerPath) ? readFileSync(goalplanLedgerPath, "utf8") : "",
    beforeGoalplanLedger,
  );
});
test("CLI D-close rejects an invalid v3 dependency plan before every write", () => {
  const cwd = gitRepo();
  const id = "invalid-v3-cli-close";
  const slug = "invalid-v3-cli-close-plan";
  const plan = buildGoalplan({ objective: "invalid dependency close" });
  plan.slug = slug;
  plan.schemaVersion = 3;
  plan.workPhases = [
    { id: "wp-1", title: "broken", status: "in_progress", dependsOn: ["missing"], tasks: [], criteriaIds: [] },
  ];
  plan.activeWorkPhaseId = "wp-1";
  writeGoalplan(cwd, plan);
  writeState(cwd, {
    ...defaultState(id), phase: "C", slug, checkEpoch: "c-invalid",
    flags: { interview: false, auditPassed: true, checkPassed: true },
  });
  seedReceipt(cwd, id, "c-invalid");
  const statePath = join(cwd, STATE_DIR, SESSIONS_SUBDIR, `${id}.json`);
  const planPath = goalplanPath(cwd, slug);
  const pabcdPath = join(cwd, STATE_DIR, LEDGER_FILE);
  const goalplanLedgerPath = join(cwd, STATE_DIR, "goalplans", slug, "ledger.jsonl");
  const before = {
    state: readFileSync(statePath, "utf8"),
    plan: readFileSync(planPath, "utf8"),
    pabcd: existsSync(pabcdPath) ? readFileSync(pabcdPath, "utf8") : "",
    goalplan: existsSync(goalplanLedgerPath) ? readFileSync(goalplanLedgerPath, "utf8") : "",
  };

  const result = runOrchestrateCli(parsedDclose(cwd, id));

  assert.equal(result.code, 1);
  assert.match(result.output, /invalid goalplan/);
  assert.equal(readFileSync(statePath, "utf8"), before.state);
  assert.equal(readFileSync(planPath, "utf8"), before.plan);
  assert.equal(existsSync(pabcdPath) ? readFileSync(pabcdPath, "utf8") : "", before.pabcd);
  assert.equal(existsSync(goalplanLedgerPath) ? readFileSync(goalplanLedgerPath, "utf8") : "", before.goalplan);
});
test("A>B advances on the attest when the plan never held a review round, and when an old plan still holds a failed one", () => {
  for (const withRound of [false, true]) {
    const cwd = freshCwd();
    try {
      const id = "attest-decides";
      const planUnit = seedPlanUnit(cwd);
      const plan = buildGoalplan({ objective: "attest decides" });
      plan.workPhases = [{ id: "wp1", title: "one", status: "in_progress", tasks: [], criteriaIds: [] }];
      plan.activeWorkPhaseId = "wp1";
      if (withRound) {
        plan.reviewRounds = [{
          roundId: "r1", purpose: "plan_audit", planPath: planUnit, planSha256: "a".repeat(64),
          status: "changes_requested", lane: { launchId: "r1-launch", verdict: "fail" },
          openedAt: "2026-08-28T00:00:00.000Z", ownerSessionId: id, workPhaseId: "wp1", planUnit, planEpoch: "e-1",
          planFiles: [{ path: planUnit + "/000_plan.md", sha256: "b".repeat(64) }],
        }];
        plan.activePlanAuditRoundId = "r1";
      }
      writeGoalplan(cwd, plan);
      writeState(cwd, { ...defaultState(id), phase: "A", slug: plan.slug, planUnit });
      const result = runOrchestrateCli({
        verb: "B", session: id, cwd, json: false,
        attest: { from: "A", to: "B", did: "re-audited the amended plan", auditOutput: "VERDICT: PASS", auditVerdict: "pass", workPhaseId: "wp1" },
      });
      assert.equal(result.code, 0, result.output);
      assert.equal(readState(cwd, id).phase, "B");
      assert.equal(readGoalplan(cwd, plan.slug)!.reviewRounds?.length ?? 0, withRound ? 1 : 0);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
    }
  }
});

test("wp7 preservation: CLI D-close keeps dependsOn and outcome", () => {
  const cwd = gitRepo();
  const id = "wp7-cli-d";
  const slug = "wp7-cli-d";
  seedBoundCycleAtC(cwd, id, slug, "done");
  const seeded = readGoalplan(cwd, slug)!;
  seeded.schemaVersion = 3;
  seeded.workPhases[0].tasks = [
    { id: "t-1", title: "first", status: "done", dependsOn: [], outcome: "first task verified" },
    { id: "t-2", title: "second", status: "done", dependsOn: ["t-1"], outcome: "second task verified" },
  ];
  writeGoalplan(cwd, seeded);

  const result = runOrchestrateCli(parsedDclose(cwd, id));

  assert.equal(result.code, 0, result.output);
  assert.equal(readState(cwd, id).phase, "IDLE");
  const saved = readGoalplan(cwd, slug)!;
  assert.equal(saved.workPhases[0].status, "done");
  assert.equal(saved.workPhases[1].status, "in_progress");
  assert.deepEqual(taskFields(saved), expectedTaskFields);
  assert.equal(saved.activeWorkPhaseId, "wp-2");
  assert.match(result.output, /close target wp-1 is complete/);
  assert.equal(ledgerLines(cwd).filter(row => row.reason === "done").length, 1);
});

test("missing attestation edges are refused before writes for inline and file input", () => {
  for (const [phase, verb, flag] of [["P", "a", "--attest"], ["C", "d", "--attest-file"], ["P", "d", "--attest"]] as const) {
    const cwd = freshCwd();
    seedSession(cwd, "s1", phase);
    const json = '{"did":"verified"}';
    writeFileSync(join(cwd, "bad.json"), json);
    const args = parseOrchestrateCliArgs([verb, "--session", "s1", flag, flag === "--attest" ? json : "bad.json"], cwd);
    assert.ok(!("error" in args));
    const result = runOrchestrateCli(args);
    assert.equal(result.code, 1);
    assert.equal(readState(cwd, "s1").phase, phase);
    assert.deepEqual(ledgerLines(cwd), []);
    if (phase === "P" && verb === "d") assert.doesNotMatch(result.output, /"from":"P","to":"D"/);
    else assert.ok(result.output.includes('"from":"' + phase + '","to":"' + verb.toUpperCase() + '"'));
  }
});
