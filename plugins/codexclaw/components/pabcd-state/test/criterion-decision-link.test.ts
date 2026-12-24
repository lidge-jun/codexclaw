/**
 * criterion-decision-link.test.ts — issue #314.
 *
 * `loop status` says to wait when every remaining phase and every unmet criterion waits
 * on an open user decision. A criterion only counts as waiting when a waiting phase
 * lists it, so the loop CLI must be able to tie a criterion to that phase.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.CODEXCLAW_CXC = "cxc";

import { parseGoalplanCliArgs, runGoalplanCli, type GoalplanCliArgs } from "../src/goalplan-cli.ts";
import { applySteeringBatch } from "../src/steering.ts";
import { readGoalplan, writeGoalplan } from "../src/goalplan.ts";
import { readState } from "../src/state.ts";

function withRepo(fn: (cwd: string) => void): void {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-criterion-link-"));
  const git = (...args: string[]) => execFileSync("git", args, { cwd, stdio: "ignore" });
  git("init", "-q");
  git("config", "user.email", "t@example.com");
  git("config", "user.name", "t");
  writeFileSync(join(cwd, "README.md"), "fixture\n");
  git("add", "README.md");
  git("commit", "-qm", "init");
  try {
    fn(cwd);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

function loop(cwd: string, ...argv: string[]): { output: string; code: number } {
  const parsed = parseGoalplanCliArgs(argv, cwd);
  if ("error" in parsed) return { output: parsed.error, code: 2 };
  return runGoalplanCli(parsed as GoalplanCliArgs);
}

function ok(cwd: string, ...argv: string[]): string {
  const result = loop(cwd, ...argv);
  assert.equal(result.code, 0, result.output);
  return result.output;
}

/** The `next` line of the recovery card at IDLE. */
function next(cwd: string, sessionId: string): string {
  return /^next: (.*)$/m.exec(ok(cwd, "status", "--session", sessionId))?.[1] ?? "";
}
const WAIT = /^wait for the user's reply, then cxc loop decide --id c2-accept /;

/** wp1 done, c-1 met, c-2 unmet: the shape of the issue's repro. */
function seed(cwd: string, sessionId: string): void {
  ok(cwd, "init", "--objective", "ship " + sessionId, "--session", sessionId,
    "--criterion", "feature works", "--criterion", "PR merged after exact-head CI");
  ok(cwd, "add-work-phase", "--session", sessionId, "--id", "wp1", "--title", "build");
  ok(cwd, "add-task", "--session", sessionId, "--work-phase", "wp1", "--id", "t1", "--title", "build it");
  ok(cwd, "complete-task", "--session", sessionId, "--work-phase", "wp1", "--id", "t1", "--outcome", "built");
  ok(cwd, "meet-criterion", "--session", sessionId, "--id", "c-1", "--evidence", "suite green");
  // D-close is what marks a phase done; the fixture records that outcome directly.
  const plan = readGoalplan(cwd, readState(cwd, sessionId).slug!)!;
  writeGoalplan(cwd, { ...plan, workPhases: plan.workPhases.map((wp) => wp.id === "wp1" ? { ...wp, status: "done" as const } : wp) });
}

test("#314 repro: an unlinked criterion is not a wait and the card names the link command", () => {
  withRepo((cwd) => {
    seed(cwd, "link-repro");
    ok(cwd, "add-work-phase", "--session", "link-repro", "--id", "wp5", "--title", "accept c-2");
    ok(cwd, "ask", "--session", "link-repro", "--id", "c2-accept", "--question", "Accept the merge without exact-head CI?", "--work-phase", "wp5");
    const out = next(cwd, "link-repro");
    assert.doesNotMatch(out, WAIT);
    assert.match(out, /link-criterion --work-phase wp5 --criterion c-2/);
  });
});

test("#314: link-criterion ties an existing criterion to the waiting phase and the card waits", () => {
  withRepo((cwd) => {
    seed(cwd, "link-existing");
    ok(cwd, "add-work-phase", "--session", "link-existing", "--id", "wp5", "--title", "accept c-2");
    ok(cwd, "ask", "--session", "link-existing", "--id", "c2-accept", "--question", "Accept?", "--work-phase", "wp5");
    ok(cwd, "link-criterion", "--session", "link-existing", "--work-phase", "wp5", "--criterion", "c-2");
    assert.match(next(cwd, "link-existing"), WAIT);
    // Answering the decision resumes the loop: the wait was the only reason to pause.
    ok(cwd, "decide", "--session", "link-existing", "--id", "c2-accept", "--answer", "accept");
    assert.match(next(cwd, "link-existing"), /^cxc orchestrate P/);
  });
});

test("#314: add-work-phase --criterion and ask --criterion both link at creation time", () => {
  withRepo((cwd) => {
    seed(cwd, "link-phase");
    ok(cwd, "add-work-phase", "--session", "link-phase", "--id", "wp5", "--title", "accept c-2", "--criterion", "c-2");
    ok(cwd, "ask", "--session", "link-phase", "--id", "c2-accept", "--question", "Accept?", "--work-phase", "wp5");
    assert.match(next(cwd, "link-phase"), WAIT);
  });
  withRepo((cwd) => {
    seed(cwd, "link-ask");
    ok(cwd, "add-work-phase", "--session", "link-ask", "--id", "wp5", "--title", "accept c-2");
    ok(cwd, "ask", "--session", "link-ask", "--id", "c2-accept", "--question", "Accept?", "--work-phase", "wp5", "--criterion", "c-2");
    assert.match(next(cwd, "link-ask"), WAIT);
  });
});

test("#314: the steering add-work-phase op accepts criteriaIds", () => {
  withRepo((cwd) => {
    seed(cwd, "link-steer");
    const slug = readState(cwd, "link-steer").slug!;
    const applied = applySteeringBatch(cwd, slug, {
      idempotencyKey: "wp5-steer", rationale: "c-2 needs a user decision", evidence: "PR merged before CI",
      ops: [{ kind: "add-work-phase", id: "wp5", title: "accept c-2", criteriaIds: ["c-2"] }],
    });
    assert.equal(applied.kind, "applied", JSON.stringify(applied));
    ok(cwd, "ask", "--session", "link-steer", "--id", "c2-accept", "--question", "Accept?", "--work-phase", "wp5");
    assert.match(next(cwd, "link-steer"), WAIT);
  });
});

test("#314: linking refuses unknown criteria and phases and writes nothing", () => {
  withRepo((cwd) => {
    seed(cwd, "link-refuse");
    ok(cwd, "add-work-phase", "--session", "link-refuse", "--id", "wp5", "--title", "accept c-2");
    const slug = readState(cwd, "link-refuse").slug!;
    const before = JSON.stringify(readGoalplan(cwd, slug));
    const cases: string[][] = [
      ["link-criterion", "--session", "link-refuse", "--work-phase", "wp5", "--criterion", "c-9"],
      ["link-criterion", "--session", "link-refuse", "--work-phase", "wp9", "--criterion", "c-2"],
      ["link-criterion", "--session", "link-refuse", "--work-phase", "wp1", "--criterion", "c-2"],
      ["ask", "--session", "link-refuse", "--id", "d1", "--question", "Q?", "--criterion", "c-2"],
      ["add-work-phase", "--session", "link-refuse", "--id", "wp6", "--title", "x", "--criterion", "c-9"],
    ];
    for (const argv of cases) assert.notEqual(loop(cwd, ...argv).code, 0, argv.join(" "));
    assert.equal(JSON.stringify(readGoalplan(cwd, slug)), before);
  });
});

test("#314 review: a title that spells out criteria cannot swallow a real --criterion link", () => {
  withRepo((cwd) => {
    seed(cwd, "link-collide");
    ok(cwd, "add-work-phase", "--session", "link-collide", "--id", "wp5", "--title", "accept [criteria: c-2]");
    const second = loop(cwd, "add-work-phase", "--session", "link-collide", "--id", "wp5", "--title", "accept", "--criterion", "c-2");
    // Either it applies or it is refused as an existing phase; it must never report a
    // duplicate while the link is missing.
    const plan = readGoalplan(cwd, readState(cwd, "link-collide").slug!)!;
    const wp5 = plan.workPhases.find((wp) => wp.id === "wp5")!;
    assert.ok(!/already applied/.test(second.output) || wp5.criteriaIds.includes("c-2"), second.output);
  });
});

test("#314 review: a blocked phase cannot take a criterion link", () => {
  withRepo((cwd) => {
    seed(cwd, "link-blocked");
    ok(cwd, "add-work-phase", "--session", "link-blocked", "--id", "wp5", "--title", "vendor");
    const slug = readState(cwd, "link-blocked").slug!;
    const plan = readGoalplan(cwd, slug)!;
    writeGoalplan(cwd, { ...plan, workPhases: plan.workPhases.map((wp) => wp.id === "wp5" ? { ...wp, status: "blocked" as const, blockedReason: "vendor" } : wp) });
    const before = JSON.stringify(readGoalplan(cwd, slug));
    assert.notEqual(loop(cwd, "link-criterion", "--session", "link-blocked", "--work-phase", "wp5", "--criterion", "c-2").code, 0);
    assert.equal(JSON.stringify(readGoalplan(cwd, slug)), before);
  });
});
