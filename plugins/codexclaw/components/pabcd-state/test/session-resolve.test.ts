import { buildGoalplan, readGoalplan, writeGoalplan } from "../src/goalplan.ts";
import { captureSourceIdentity } from "../src/source-identity.ts";
import { quotePath } from "../src/cwd-flag.ts";
/** Session identity and state creation for cxc verbs, without any hook. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { withSessionArg } from "../src/session-resolve.ts";
import { findForeignSessionCopies, readState } from "../src/state.ts";
import { bytes, ID, nativeFixture, OTHER, printedPhase, seedState, stateFile, type Fixture } from "./native-fixture.ts";

test("the first phase command creates the state it needs", (t) => {
  const f = nativeFixture(t);
  const r = f.cxc(f.native, ["orchestrate", "P"]);
  assert.equal(r.code, 0, r.all);
  assert.equal(readState(f.native, ID).phase, "P");
});

test("two processes that create the state at once leave one complete IDLE file", async (t) => {
  const f = nativeFixture(t);
  const cli = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
  const bind = () => new Promise<number | null>((done) => {
    spawn(process.execPath, ["--no-warnings", cli, "session", "bind"], { cwd: f.native, env: f.env, stdio: "ignore" }).on("close", done);
  });
  assert.deepEqual(await Promise.all([bind(), bind(), bind()]), [0, 0, 0]);
  assert.deepEqual(readdirSync(dirname(stateFile(f.native))), [ID + ".json"], "no temporary file is left");
  const state = JSON.parse(bytes(stateFile(f.native)));
  assert.deepEqual([state.phase, state.sessionId], ["IDLE", ID]);
});

test("a state directory that is a file is refused and kept", (t) => {
  const f = nativeFixture(t);
  writeFileSync(join(f.native, ".codexclaw"), "not a directory");
  assert.equal(f.cxc(f.native, ["orchestrate", "P"]).code, 1);
  assert.equal(bytes(join(f.native, ".codexclaw")), "not a directory");
});

test("another session's id is refused and both state files keep their bytes", (t) => {
  const f = nativeFixture(t);
  seedState(f.native);
  seedState(f.native, { phase: "B" }, OTHER);
  const before = [bytes(stateFile(f.native)), bytes(stateFile(f.native, OTHER))];
  for (const argv of [["orchestrate", "P", "--session", OTHER], ["orchestrate", "reset", "--session=" + OTHER],
    ["loop", "init", "--objective", "x", "--session", OTHER], ["loop", "finish", "--session", OTHER],
    ["metric", "record", "-s", OTHER, "--name", "m", "--value", "1"], ["orchestrate", "P", "--session", "cli"]]) {
    const r = f.cxc(f.native, argv);
    assert.equal(r.code, 1, argv.join(" "));
    assert.match(r.err, /is not this Codex session/);
  }
  assert.deepEqual([bytes(stateFile(f.native)), bytes(stateFile(f.native, OTHER))], before);
});

test("a subagent can act neither as itself nor as its parent", (t) => {
  const f = nativeFixture(t);
  seedState(f.native);
  const before = bytes(stateFile(f.native));
  f.addThread(OTHER, f.native, '{"subagent":{"thread_spawn":{}}}');
  for (const argv of [["orchestrate", "P"], ["orchestrate", "P", "--session", ID]]) {
    assert.equal(f.cxc(f.native, argv, { CODEX_THREAD_ID: OTHER }).code, 1, argv.join(" "));
  }
  assert.equal(bytes(stateFile(f.native)), before);
  assert.equal(existsSync(stateFile(f.native, OTHER)), false);
});

test("corrupt state is refused by writes and keeps its bytes", (t) => {
  const f = nativeFixture(t);
  mkdirSync(join(f.native, ".codexclaw", "sessions"), { recursive: true });
  const broken = '{"phase":"B","sessionId":"' + ID;
  writeFileSync(stateFile(f.native), broken);
  assert.equal(f.cxc(f.native, ["orchestrate", "P"]).code, 1);
  // The same rule in a plain terminal, where the id is typed.
  assert.equal(f.cxc(f.native, ["orchestrate", "P", "--session", ID], { CODEX_THREAD_ID: undefined }).code, 1);
  assert.equal(bytes(stateFile(f.native)), broken);
});

test("the wrong directory is refused with the --cwd that works", (t) => {
  const f = nativeFixture(t);
  const r = f.cxc(f.linked, ["orchestrate", "P"]);
  assert.equal(r.code, 1);
  assert.ok(r.err.includes('pass --cwd "' + f.native + '"'), r.err);
  assert.equal(existsSync(join(f.linked, ".codexclaw")), false);
  assert.equal(f.cxc(f.linked, ["orchestrate", "P", "--cwd", f.native]).code, 0);
  assert.equal(readState(f.native, ID).phase, "P");
});

test("a matching explicit id is still verified against the thread row", (t) => {
  const f = nativeFixture(t);
  seedState(f.native);
  const before = bytes(stateFile(f.native));
  for (const row of [{ archived: 1 }, { source: '{"subagent":{}}' }]) {
    f.thread(row);
    assert.equal(f.cxc(f.native, ["orchestrate", "P", "--session", ID]).code, 1, JSON.stringify(row));
  }
  assert.equal(bytes(stateFile(f.native)), before);
});

test("a write without --session never falls back to the newest file", (t) => {
  const f = nativeFixture(t);
  seedState(f.native, { phase: "B" }, OTHER);
  utimesSync(stateFile(f.native, OTHER), new Date(2000000000000), new Date(2000000000000));
  const before = bytes(stateFile(f.native, OTHER));
  assert.equal(f.cxc(f.native, ["orchestrate", "P"]).code, 0);
  assert.equal(bytes(stateFile(f.native, OTHER)), before);
  assert.equal(f.cxc(f.native, ["orchestrate", "I"], { CODEX_THREAD_ID: undefined }).code, 1);
  assert.equal(bytes(stateFile(f.native, OTHER)), before);
});

test("a plain terminal keeps its own rules", (t) => {
  const f = nativeFixture(t);
  const plain = { CODEX_THREAD_ID: undefined };
  assert.equal(f.cxc(f.native, ["orchestrate", "P", "--session", "cli"], plain).code, 0);
  assert.equal(readState(f.native, "cli").phase, "P");
  const unbound = f.cxc(f.native, ["loop", "init", "--objective", "terminal plan"], plain);
  assert.equal(unbound.code, 0, unbound.all);
  assert.match(unbound.out, /unbound/);
  for (const verb of ["finish", "status"]) {
    const r = f.cxc(f.native, ["loop", verb], plain);
    assert.equal(r.code, 1);
    assert.match(r.out, new RegExp("loop " + verb + ": --session <id> is required outside a Codex session"));
  }
});

test("reads fill in the id and create nothing", (t) => {
  const f = nativeFixture(t);
  assert.equal(f.cxc(f.native, ["metric", "show"]).code, 0);
  assert.equal(f.cxc(f.native, ["loop", "show"]).code, 1);
  assert.equal(existsSync(join(f.native, ".codexclaw")), false);
  assert.equal(f.cxc(f.native, ["loop", "init", "--objective", "read me"]).code, 0);
  assert.match(f.cxc(f.native, ["loop", "show"]).out, /read-me/);
  // An explicit id may still inspect another session.
  seedState(f.native, { slug: readState(f.native, ID).slug }, OTHER);
  assert.equal(f.cxc(f.native, ["loop", "show", "--session", OTHER]).code, 0);
});

test("help writes nothing and needs no session", (t) => {
  const f = nativeFixture(t);
  for (const kind of ["orchestrate", "loop", "scan", "receipt", "metric", "divergence"]) {
    assert.equal(f.cxc(f.home, [kind, "--help"], { CODEX_THREAD_ID: "not-a-uuid" }).code, 0, kind);
  }
  assert.equal(existsSync(join(f.home, ".codexclaw")), false);
});

test("help after a flag and an unknown flag create no session state", (t) => {
  const f = nativeFixture(t);
  for (const argv of [["metric", "record", "--name", "--help"], ["orchestrate", "P", "--help"], ["session", "bind", "--help"], ["loop", "init", "--help"]]) {
    const r = f.cxc(f.native, argv);
    assert.equal(r.code, 0, argv.join(" ") + r.all);
  }
  for (const argv of [["orchestrate", "P", "--bogus"], ["metric", "record", "--bogus"], ["loop", "init", "--bogus"], ["scan", "record", "--bogus"]]) {
    const r = f.cxc(f.native, argv);
    assert.equal(r.code, 1, argv.join(" "));
    assert.match(r.err, /--bogus/);
  }
  assert.equal(existsSync(join(f.native, ".codexclaw")), false);
});

test("withSessionArg reads only its own flags, before a bare --", (t) => {
  const f = nativeFixture(t);
  const bind = (kind: string, argv: string[], cwd = f.native) => {
    const r = withSessionArg(kind, argv, cwd, f.env);
    return r.ok ? r.argv : r.error;
  };
  assert.deepEqual(bind("receipt", ["test", "--", "npm", "test", "--session", "x"]),
    ["test", "--session", ID, "--", "npm", "test", "--session", "x"]);
  assert.deepEqual(bind("orchestrate", ["P", "--session=" + ID, "--cwd=" + f.native]), ["P", "--session", ID, "--cwd", f.native]);
  assert.deepEqual(bind("metric", ["show", "-s", ID]), ["show", "--session", ID]);
  assert.deepEqual(bind("divergence", ["mode", "on"]), ["mode", "on", "--session", ID]);
  // A flag's value is never mistaken for a flag.
  assert.deepEqual(bind("loop", ["ask", "--id", "d-1", "--question=--session or not?"]),
    ["ask", "--id", "d-1", "--question=--session or not?", "--session", ID]);
  assert.match(String(bind("loop", ["show", "--session", ID, "--session", ID])), /only once/);
  assert.match(String(bind("loop", ["finish", "--session"])), /requires a value/);
  assert.match(String(bind("loop", ["finish", "--session", "a/b"])), /not a canonical session id/);
  // freeze has no verb word.
  assert.deepEqual(bind("freeze", []), ["--session", ID]);
  assert.deepEqual(bind("freeze", ["--dry-run"]), ["--dry-run", "--session", ID]);
  // Not in the table: unknown verbs and unbound kinds.
  for (const [kind, argv] of [["loop", ["nope"]], ["plan", ["init", "x"]]] as const) {
    assert.deepEqual(bind(kind, [...argv]), argv);
  }
});

function loopAtB(f: Fixture): string {
  const plan = buildGoalplan({ objective: "hookless loop", criteria: [{ scenario: "it works" }] });
  plan.workPhases = [{ id: "wp1", title: "only phase", status: "in_progress", tasks: [], criteriaIds: ["c-1"] }];
  plan.activeWorkPhaseId = "wp1";
  writeGoalplan(f.linked, plan);
  seedState(f.linked, { phase: "B", slug: plan.slug,
    phaseEntrySource: captureSourceIdentity(f.linked, { excludeCodexclawArtifacts: true }) });
  return plan.slug;
}
const nextLine = (out: string) => /^next: (.*)$/m.exec(out)?.[1] ?? "";

for (const blank of [false, true]) {
  test("phase B recovery: the native directory holds " + (blank ? "a blank IDLE file" : "nothing"), (t) => {
    const f = nativeFixture(t);
    const slug = loopAtB(f);
    if (blank) seedState(f.native);
    const nativeBefore = blank ? bytes(stateFile(f.native)) : null;
    const linkedBefore = bytes(stateFile(f.linked));
    assert.deepEqual(findForeignSessionCopies(f.native, ID,
      [f.native, f.home, f.linked, "", join(f.root, "missing")]), [stateFile(f.linked)]);

    // 1. A command from the native directory names the other one and writes nothing.
    const refused = f.cxc(f.native, ["orchestrate", "C", "--attest", '{"from":"B","to":"C","did":"implemented it","workPhaseId":"wp1"}']);
    assert.equal(refused.code, 1);
    assert.ok(refused.err.includes('"' + f.linked + '" (phase B, plan ' + slug + ")"), refused.err);
    assert.ok(refused.err.includes('add --cwd "' + f.linked + '"'), refused.err);
    if (blank) assert.equal(bytes(stateFile(f.native)), nativeBefore);
    else assert.equal(existsSync(join(f.native, ".codexclaw")), false);
    assert.equal(bytes(stateFile(f.linked)), linkedBefore);

    // 2. Status points at it.
    const pointer = f.cxc(f.native, ["loop", "status"]);
    assert.equal(pointer.code, 1);
    assert.equal(nextLine(pointer.out), 'cxc loop status --cwd "' + f.linked + '"');
    assert.equal(f.cxc(f.native, ["loop", "show"]).code, 1, "other reads refuse");

    // 3. The card there shows the real position.
    const at = ["--cwd", f.linked];
    const card = f.cxc(f.native, ["loop", "status", ...at]);
    assert.equal(card.code, 0, card.all);
    assert.match(card.out, /^phase: B \(Build\)$/m);
    assert.match(card.out, /^work-phase: wp1 \(only phase\)$/m);
    const toBuildEnd = printedPhase(nextLine(card.out));
    assert.equal(toBuildEnd.verb, "C");
    assert.ok(toBuildEnd.command.endsWith(" --cwd " + quotePath(f.linked)), toBuildEnd.command);

    // 4. The loop closes in place, one printed step after another.
    writeFileSync(join(f.linked, "feature.txt"), "built\n");
    const toC = f.cxc(f.native, ["orchestrate", "C", "--attest", JSON.stringify(toBuildEnd.attest), ...at]);
    assert.equal(toC.code, 0, toC.all);
    const receipt = f.cxc(f.native, ["receipt", "test", ...at, "--", process.execPath, "--version"]);
    assert.equal(receipt.code, 0, receipt.all);
    const check = f.cxc(f.native, ["loop", "status", ...at]);
    assert.match(nextLine(check.out), /^cxc receipt test --cwd "[^"]+" -- <check command>, then /);
    const close = printedPhase(nextLine(check.out));
    assert.equal(close.verb, "D");
    const toD = f.cxc(f.native, ["orchestrate", "D", "--attest", JSON.stringify(close.attest), ...at]);
    assert.equal(toD.code, 0, toD.all);
    assert.equal(f.cxc(f.native, ["loop", "meet-criterion", "--id", "c-1", "--evidence", "ran it", ...at]).code, 0);
    const done = f.cxc(f.native, ["loop", "finish", ...at]);
    assert.equal(done.code, 0, done.all);
    assert.equal(done.out, "LOOP DONE session=" + ID + " slug=" + slug + " phases=1/1 criteria=1/1\n");
    assert.equal(readGoalplan(f.linked, slug)!.workPhases[0].status, "done");
    if (blank) assert.equal(bytes(stateFile(f.native)), nativeBefore);
  });
}

test("running inside the other directory without --cwd is refused too", (t) => {
  const f = nativeFixture(t);
  loopAtB(f);
  const before = bytes(stateFile(f.linked));
  const r = f.cxc(f.linked, ["orchestrate", "reset"]);
  assert.equal(r.code, 1);
  assert.ok(r.err.includes('add --cwd "' + f.linked + '"'), r.err);
  assert.equal(bytes(stateFile(f.linked)), before);
  assert.equal(f.cxc(f.linked, ["loop", "status"]).code, 1);
  assert.equal(f.cxc(f.linked, ["orchestrate", "reset", "--cwd", f.linked]).code, 0);
});

test("an unreadable copy counts as work", (t) => {
  const f = nativeFixture(t);
  mkdirSync(join(f.linked, ".codexclaw", "sessions"), { recursive: true });
  writeFileSync(stateFile(f.linked), "{ broken");
  const r = f.cxc(f.native, ["orchestrate", "P"]);
  assert.equal(r.code, 1);
  assert.match(r.err, /state is unreadable/);
  assert.equal(existsSync(join(f.native, ".codexclaw")), false);
  assert.equal(bytes(stateFile(f.linked)), "{ broken");
});

test("every copy with work is named, and a blank one is not", (t) => {
  const f = nativeFixture(t);
  const second = join(f.root, "second"), blank = join(f.root, "blank");
  f.git(f.native, "worktree", "add", "-q", "--detach", second);
  f.git(f.native, "worktree", "add", "-q", "--detach", blank);
  loopAtB(f);
  seedState(second, { phase: "P" });
  seedState(blank);
  const r = f.cxc(f.native, ["loop", "init", "--objective", "again"]);
  assert.equal(r.code, 1);
  assert.ok(r.err.includes(f.linked) && r.err.includes(second), r.err);
  assert.ok(!r.err.includes(blank), r.err);
});

test("session bind and source look for existing work before they create state", (t) => {
  const f = nativeFixture(t);
  loopAtB(f);
  for (const argv of [["session", "bind"], ["session", "source", f.linked]]) {
    const r = f.cxc(f.native, argv);
    assert.equal(r.code, 1, argv.join(" "));
    assert.match(r.out, /Run the command from that directory instead/);
  }
  assert.equal(existsSync(join(f.native, ".codexclaw")), false);
  assert.equal(f.cxc(f.linked, ["session", "bind"]).code, 0, "the advice works");
});

test("session source creates missing state when there is no other work", (t) => {
  const f = nativeFixture(t);
  const r = f.cxc(f.native, ["session", "source", f.linked, "--json"]);
  assert.equal(r.code, 0, r.all);
  assert.equal(JSON.parse(r.out).created, true);
  assert.equal(readState(f.native, ID).phase, "IDLE");
});
