/** Work this session already has in another directory is found, never hidden or copied. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildGoalplan, readGoalplan, writeGoalplan } from "../src/goalplan.ts";
import { captureSourceIdentity } from "../src/source-identity.ts";
import { readState } from "../src/state.ts";
import { quotePath } from "../src/cwd-flag.ts";
import { bytes, ID, nativeFixture, printedPhase, seedState, stateFile, type Fixture } from "./native-fixture.ts";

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
