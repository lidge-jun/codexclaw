import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { spawnSync, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { runSessionCli } from "../src/session-cli.ts";
import { runGoalplanCli, parseGoalplanCliArgs } from "../src/goalplan-cli.ts";
import { runOrchestrateCli, parseOrchestrateCliArgs } from "../src/orchestrate-cli.ts";
import { runReceiptCli, receiptPathFor } from "../src/receipt-cli.ts";
import { defaultState, writeState, readState } from "../src/state.ts";

const id = "019a0000-0000-7000-8000-000000000109";

function splitCwd(t: TestContext) {
  const root = realpathSync.native(mkdtempSync(join(tmpdir(), "cxc-split-cycle-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  // The FSM directory is deliberately NOT a repository; the source tree under it is.
  const cwd = join(root, "fsm"), source = join(cwd, "src"), home = join(root, "home");
  mkdirSync(cwd); mkdirSync(source); mkdirSync(home);
  const git = (...args: string[]) => execFileSync("git", args, { cwd: source, stdio: "pipe" });
  git("init", "-q");
  git("config", "user.name", "test");
  git("config", "user.email", "test@example.invalid");
  writeFileSync(join(source, "tracked.txt"), "x\n");
  git("add", ".");
  git("commit", "-qm", "init");
  const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: source, encoding: "utf8" }).trim();
  const db = new DatabaseSync(join(home, "state_5.sqlite"));
  db.exec("CREATE TABLE threads (id TEXT, cwd TEXT, archived INTEGER, source TEXT)");
  db.prepare("INSERT INTO threads VALUES (?, ?, 0, " + JSON.stringify("cli").replace(/"/g, "'") + ")").run(id, cwd);
  db.close();
  writeState(cwd, defaultState(id));
  // Premise: git does not consider the FSM directory a repository.
  assert.throws(() => execFileSync("git", ["rev-parse", "--git-dir"], { cwd, stdio: "pipe" }));
  return { root, cwd, source, home, head, env: { CODEX_THREAD_ID: id, CODEX_HOME: home } };
}

function edge(cwd: string, verb: string, extra: Record<string, unknown> = {}) {
  const from = verb === "A" ? "P" : verb === "B" ? "A" : verb === "C" ? "B" : "C";
  // A bound goalplan with registered work phases requires workPhaseId on every gated edge
  // (LOOP-UNIT-CHAIN-01), and D additionally refuses a plan with no work-phase to close
  // (CYCLE-COMPLETION-01), which is why boundInit registers one.
  const att = { from, to: verb, did: "split-cwd probe work", workPhaseId: "wp0", ...extra };
  const args = parseOrchestrateCliArgs([verb, "--session", id, "--attest", JSON.stringify(att)], cwd);
  assert.ok(!("error" in args), JSON.stringify(args));
  return runOrchestrateCli(args);
}

function enter(cwd: string, verb: string) {
  const args = parseOrchestrateCliArgs([verb, "--session", id], cwd);
  assert.ok(!("error" in args));
  return runOrchestrateCli(args);
}

function planUnit(cwd: string): string {
  const rel = join("devlog", "_plan", "260911_probe");
  mkdirSync(join(cwd, rel), { recursive: true });
  writeFileSync(join(cwd, rel, "000_plan.md"), "# probe\n\nobjective and constraints.\n");
  return rel.split("\\").join("/");
}

function boundInit(f: ReturnType<typeof splitCwd>) {
  const args = parseGoalplanCliArgs(["init", "--objective", "split cwd probe objective", "--session", id, "--criterion", "the probe closes a cycle"], f.cwd);
  assert.ok(!("error" in args), JSON.stringify(args));
  const init = runGoalplanCli(args as never);
  if (init.code !== 0) return init;
  const wp = parseGoalplanCliArgs(["add-work-phase", "--session", id, "--id", "wp0", "--title", "the split-cwd probe unit"], f.cwd);
  assert.ok(!("error" in wp), JSON.stringify(wp));
  const added = runGoalplanCli(wp as never);
  assert.equal(added.code, 0, added.output);
  return init;
}

function driveToC(f: ReturnType<typeof splitCwd>) {
  const unit = planUnit(f.cwd);
  assert.equal(enter(f.cwd, "P").code, 0);
  const toA = edge(f.cwd, "A", { planUnit: unit, research: { size: "skip", reason: "test fixture, no outside facts" } });
  assert.equal(toA.code, 0, toA.output);
  const toB = edge(f.cwd, "B", { auditOutput: "VERDICT: PASS", auditVerdict: "pass" });
  assert.equal(toB.code, 0, toB.output);
  // SOURCE-DELTA-01: B->C refuses when the source is unchanged since B began, because
  // nothing was implemented in this B. Implement INSIDE B, in the bound source tree --
  // which is itself a small proof that the bound tree is the one the gate watches.
  writeFileSync(join(f.source, "implemented.txt"), "work done in B\n");
  const toC = edge(f.cwd, "C");
  assert.equal(toC.code, 0, toC.output);
}

test("#109 c-8: a bound cycle in a split cwd closes on a receipt carrying a real commit sha", t => {
  const f = splitCwd(t);

  // 1. bind the nested repository as this session source
  assert.equal(runSessionCli(["source", f.source, "--json"], f.cwd, f.env).code, 0);

  // 2. L4 + L6 composition: this call is refused when the identity is unavailable.
  const init = boundInit(f);
  assert.equal(init.code, 0, init.output);
  assert.equal(readState(f.cwd, id).slug.length > 0, true);

  // 3. drive the cycle
  driveToC(f);

  // 4. the receipt, and the criterion is its CONTENT rather than its existence
  const receipt = runReceiptCli({ verb: "test", cwd: f.cwd, session: id,
    command: [process.execPath, "-e", "process.stdout.write(\"probe ok\")"] } as never);
  assert.equal(receipt.code, 0, receipt.output);
  const written = JSON.parse(readFileSync(receiptPathFor(f.cwd, id), "utf8"));
  assert.notEqual(written.sourceIdentity?.kind, "unavailable");
  assert.equal(written.sourceIdentity?.commitSha, f.head);
  // The receipt stays in the NATIVE cwd while the identity follows the source.
  assert.equal(written.sourceIdentity?.sourceRoot, f.source);
});

// Control A. A mutation made DURING the check command is what "changed the source while
// running" detects. A mutation made BEFORE the command starts leaves the before/after
// snapshots equal and would pass, which is why this control writes from inside the command.
test("#109: a check that rewrites the source still refuses to produce a receipt", t => {
  const f = splitCwd(t);
  assert.equal(runSessionCli(["source", f.source, "--json"], f.cwd, f.env).code, 0);
  assert.equal(boundInit(f).code, 0);
  driveToC(f);

  const target = JSON.stringify(join(f.source, "tracked.txt"));
  const script = "require(" + JSON.stringify("node:fs") + ").writeFileSync(" + target + ", " + JSON.stringify("rewritten\n") + ")";
  const receipt = runReceiptCli({ verb: "test", cwd: f.cwd, session: id, command: [process.execPath, "-e", script] } as never);
  assert.equal(receipt.code, 1);
  assert.match(receipt.output, /changed the source while running/);
});

test("#109: a source mutated after the check cannot close C to D", t => {
  const f = splitCwd(t);
  assert.equal(runSessionCli(["source", f.source, "--json"], f.cwd, f.env).code, 0);
  assert.equal(boundInit(f).code, 0);
  driveToC(f);

  const receipt = runReceiptCli({ verb: "test", cwd: f.cwd, session: id,
    command: [process.execPath, "-e", "process.stdout.write(\"probe ok\")"] } as never);
  assert.equal(receipt.code, 0, receipt.output);
  const receiptPath = receiptPathFor(f.cwd, id);

  // Now move the tree out from under the receipt.
  writeFileSync(join(f.source, "tracked.txt"), "changed after the check\n");

  const toD = edge(f.cwd, "D", { checkOutput: "probe ok", exitCode: 0, testReceiptPath: receiptPath });
  assert.equal(toD.code, 1, toD.output);
  assert.match(toD.output, /source changed after the check ran/);
  // And the cycle is still at C, not silently advanced.
  assert.equal(readState(f.cwd, id).phase, "C");
});

// The closing half of c-8: with the tree untouched, the same edge DOES close to IDLE.
test("#109 c-8: the untouched cycle closes C to D and back to IDLE", t => {
  const f = splitCwd(t);
  assert.equal(runSessionCli(["source", f.source, "--json"], f.cwd, f.env).code, 0);
  assert.equal(boundInit(f).code, 0);
  driveToC(f);

  const receipt = runReceiptCli({ verb: "test", cwd: f.cwd, session: id,
    command: [process.execPath, "-e", "process.stdout.write(\"probe ok\")"] } as never);
  assert.equal(receipt.code, 0, receipt.output);

  const toD = edge(f.cwd, "D", { checkOutput: "probe ok", exitCode: 0, testReceiptPath: receiptPathFor(f.cwd, id) });
  assert.equal(toD.code, 0, toD.output);
  assert.equal(readState(f.cwd, id).phase, "IDLE");
});

test("Check counts committed and untracked test additions across rework before accepting a reviewed exception", t => {
  const f = splitCwd(t);
  assert.equal(runSessionCli(["source", f.source, "--json"], f.cwd, f.env).code, 0);
  assert.equal(boundInit(f).code, 0);
  driveToC(f);
  writeFileSync(join(f.source, "build-test.md"), "Documentation only");
  writeFileSync(join(f.source, "parse.ts"), "export const limit = 1;\n");
  writeFileSync(join(f.source, "parse.test.ts"), "test('parse', check);\n");
  for (const args of [["add", "."], ["commit", "-qm", "parser"]]) execFileSync("git", args, { cwd: f.source });
  assert.equal(enter(f.cwd, "B").code, 0);
  writeFileSync(join(f.source, "new path.spec.ts"), "test('reject', reject);");
  assert.equal(edge(f.cwd, "C").code, 0);
  const close = (review: unknown) => edge(f.cwd, "D", {
    checkOutput: "ok", exitCode: 0, testReceiptPath: receiptPathFor(f.cwd, id), review,
  });
  const proof = () => runReceiptCli({ verb: "test", cwd: f.cwd, session: id, command: [process.execPath, "-v"] } as never);
  assert.equal(proof().code, 0);
  const approved = { kind: "fix", cases: 2, reviewer: "Alex", reason: "Reject a truncated frame at the wire boundary" };
  for (const [review, reason] of [
    [undefined, /review.kind/], [{ ...approved, kind: "visual" }, /screenshots/],
    [{ ...approved, cases: 3 }, /1.2 cases/], [{ ...approved, reason: " " }, /2 test.*1 production/],
  ] as const) {
    const result = close(review);
    assert.equal(result.code, 1);
    assert.match(result.output, reason);
    assert.equal(readState(f.cwd, id).phase, "C");
  }
  writeFileSync(join(f.source, "new path.spec.ts"), "x\n".repeat(100));
  assert.equal(proof().code, 0);
  assert.match(close(approved).output, /100 lines/);
  writeFileSync(join(f.source, "new path.spec.ts"), "x\n".repeat(99));
  assert.equal(proof().code, 0);
  const done = close(approved);
  assert.equal(done.code, 0, done.output);
  assert.equal(readState(f.cwd, id).phase, "IDLE");
});

const CLI = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
const SESSION = "019a0000-0000-7000-8000-000000000133";
// The standalone-terminal session id. `orchestrate` requires existing session state,
// and its own error names `cli` as the id to use outside a native Codex session.
// `loop init` does not require pre-existing state, so SESSION is fine there.
const TERM = "cli";

function probe(t: TestContext): string {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-nongit-cycle-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  // Sanity: the fixture must NOT be inside a repository, or the test proves nothing.
  const inside = spawnSync("git", ["rev-parse", "--is-inside-work-tree"], { cwd, encoding: "utf8" });
  assert.notEqual(inside.status, 0, "fixture is inside a git repository");
  return cwd;
}

function cxc(cwd: string, args: string[]): { status: number | null; stdout: string; stderr: string } {
  const res = spawnSync(process.execPath, ["--experimental-strip-types", CLI, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, CODEX_HOME: join(cwd, "codexhome") },
  });
  assert.doesNotMatch(res.stderr, /^fatal:/m);
  assert.doesNotMatch(res.stdout, /^fatal:/m);
  return { status: res.status, stdout: res.stdout ?? "", stderr: res.stderr ?? "" };
}

function attest(cwd: string, body: Record<string, unknown>): string[] {
  const path = join(cwd, "attest.json");
  writeFileSync(path, JSON.stringify(body));
  return ["--attest-file", path];
}

test("a bound cycle in a non-git workspace is refused at loop init and writes nothing", t => {
  const cwd = probe(t);
  const res = cxc(cwd, ["loop", "init", "--objective", "bound probe in a non-git tree", "--session", SESSION, "--criterion", "probe closes a cycle"]);
  assert.equal(res.status, 1);
  // Actionable, with BOTH exits named.
  assert.match(res.stdout, /no resolvable git source identity/);
  assert.match(res.stdout, /cxc session source/);
  assert.match(res.stdout, /unbound/);
  assert.match(res.stdout, /CHECK-BINDING-01/);
  assert.match(res.stdout, /Nothing was written/);
  // The trap must never be built in the first place.
  assert.equal(existsSync(join(cwd, ".codexclaw", "goalplans")), false);
});

// The regression guard. This layer must NOT tighten the unbound contract: an unbound
// cycle closes D on checkOutput + exitCode alone and never touches the receipt path.
test("an unbound cycle in the same non-git workspace still closes D to IDLE", t => {
  const cwd = probe(t);
  const unit = join("devlog", "_plan", "260911_probe");
  mkdirSync(join(cwd, unit), { recursive: true });
  writeFileSync(join(cwd, unit, "000_plan.md"), "# probe plan\n\nobjective and constraints.\n");

  const toP = cxc(cwd, ["orchestrate", "P", "--session", TERM]);
  assert.equal(toP.status, 0, toP.stdout + toP.stderr);
  const toA = cxc(cwd, ["orchestrate", "A", "--session", TERM, ...attest(cwd, {
    from: "P", to: "A", did: "wrote the probe plan", planUnit: unit.replaceAll("\\", "/"), research: { size: "skip", reason: "test fixture, no outside facts" },
  })]);
  assert.equal(toA.status, 0, toA.stdout + toA.stderr);
  const toB = cxc(cwd, ["orchestrate", "B", "--session", TERM, ...attest(cwd, {
    from: "A", to: "B", did: "folded nothing", auditOutput: "VERDICT: PASS", auditVerdict: "pass",
  })]);
  assert.equal(toB.status, 0, toB.stdout + toB.stderr);
  const toC = cxc(cwd, ["orchestrate", "C", "--session", TERM, ...attest(cwd, {
    from: "B", to: "C", did: "implemented the probe",
  })]);
  assert.equal(toC.status, 0, toC.stdout + toC.stderr);
  const toD = cxc(cwd, ["orchestrate", "D", "--session", TERM, ...attest(cwd, {
    from: "C", to: "D", did: "verified the probe", checkOutput: "probe ok", exitCode: 0,
  })]);
  assert.equal(toD.status, 0, toD.stdout + toD.stderr);
  assert.match(toD.stdout, /IDLE|cycle closed/);

  const status = cxc(cwd, ["orchestrate", "status", "--session", TERM]);
  assert.match(status.stdout, /phase=IDLE/);
});
