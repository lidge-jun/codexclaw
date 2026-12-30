import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  advanceWorkPhase,
  buildGoalplan,
  closeFixedWorkPhase,
  decideGoalplanDecision,
  resumeAbsentTarget,
  goalplanDefinitionIntegrityReasons,
  goalplanDependencyCompletionReasons,
  readGoalplanDetailed,
  decisionWait,
  dependencyDeadlock,
  effectiveActiveWorkPhaseId,
  goalplanDir,
  nextOpenTask,
  readGoalplan,
  remainingWorkPhases,
  readyWorkPhases,
  validateGoalplan,
  writeGoalplan,
  type Goalplan,
  type GoalplanWorkPhase,
  type WorkPhaseStatus,
} from "../src/goalplan.ts";

function phase(id: string, status: WorkPhaseStatus, over: Partial<GoalplanWorkPhase> = {}): GoalplanWorkPhase {
  return { id, title: `phase ${id}`, status, tasks: [], criteriaIds: [], ...over };
}

function plan(workPhases: GoalplanWorkPhase[], over: Partial<Goalplan> = {}): Goalplan {
  // schemaVersion 1 is pinned deliberately, not inherited: these tests are about
  // work-phase state transitions, and any v2+ plan adds final-gate reasons to every
  // validateGoalplan() assertion here. buildGoalplan() also defaults to v1 since
  // 260830, but pinning keeps that a stated premise rather than a coincidence.
  return { ...buildGoalplan({ objective: "work phase states" }), schemaVersion: 1, workPhases, ...over };
}

const OPEN_TASK = { tasks: [{ id: "t1", title: "t", status: "pending" as const }] };

// ── remaining work ──

test("superseded leaves the remaining work; blocked stays in it", () => {
  const p = plan([phase("a", "done"), phase("b", "blocked"), phase("c", "superseded", { supersededBy: "d" }), phase("d", "pending")]);
  assert.deepEqual(remainingWorkPhases(p).map((wp) => wp.id), ["b", "d"]);
});

test("a blocked phase keeps the goal open", () => {
  const p = plan([phase("a", "blocked", { blockedReason: "waiting on an upstream release" })]);
  const v = validateGoalplan(p);
  assert.equal(v.ok, false);
  assert.match(v.reasons.join(" "), /1 work phase\(s\) not done: a/);
});

test("a plan whose only unfinished phase is superseded can complete", () => {
  const p = plan([phase("a", "done"), phase("b", "superseded", { supersededBy: "a" })]);
  const v = validateGoalplan(p);
  assert.equal(v.ok, true, v.reasons.join("; "));
});

// ── supersededBy integrity ──

test("a superseded phase must name what replaced it", () => {
  const p = plan([phase("a", "done"), phase("b", "superseded")]);
  assert.match(validateGoalplan(p).reasons.join(" "), /does not name what replaced it/);
});

test("a phase cannot supersede itself", () => {
  const p = plan([phase("a", "done"), phase("b", "superseded", { supersededBy: "b" })]);
  assert.match(validateGoalplan(p).reasons.join(" "), /supersede itself/);
});

test("the replacement must exist in the plan", () => {
  const p = plan([phase("a", "done"), phase("b", "superseded", { supersededBy: "ghost" })]);
  assert.match(validateGoalplan(p).reasons.join(" "), /not in this plan/);
});

test("the replacement cannot itself be superseded, which also rules out cycles", () => {
  const p = plan([
    phase("a", "superseded", { supersededBy: "b" }),
    phase("b", "superseded", { supersededBy: "a" }),
  ]);
  const reasons = validateGoalplan(p).reasons.join(" ");
  assert.match(reasons, /itself superseded/);
});

test("a well-formed supersede passes integrity", () => {
  const p = plan([phase("a", "done"), phase("b", "superseded", { supersededBy: "a" })]);
  assert.equal(validateGoalplan(p).ok, true, validateGoalplan(p).reasons.join("; "));
});

// ── next open task ──

test("a superseded phase does not offer the next task", () => {
  const p = plan([phase("a", "superseded", { supersededBy: "b", ...OPEN_TASK }), phase("b", "pending", OPEN_TASK)]);
  assert.equal(nextOpenTask(p)?.wp.id, "b");
});

test("a blocked phase does not offer the next task either", () => {
  const p = plan([phase("a", "blocked", { blockedReason: "x", ...OPEN_TASK }), phase("b", "pending", OPEN_TASK)]);
  assert.equal(nextOpenTask(p)?.wp.id, "b");
});

test("with only blocked and superseded phases there is no next task", () => {
  const p = plan([phase("a", "blocked", OPEN_TASK), phase("b", "superseded", { supersededBy: "a", ...OPEN_TASK })]);
  assert.equal(nextOpenTask(p), null);
});

// ── effective cursor ──

test("a cursor pointing at a blocked phase falls through to the next workable one", () => {
  const p = plan([phase("a", "blocked"), phase("b", "pending")], { activeWorkPhaseId: "a" });
  assert.equal(effectiveActiveWorkPhaseId(p), "b");
});

test("a cursor pointing at a superseded phase does the same", () => {
  const p = plan([phase("a", "superseded", { supersededBy: "b" }), phase("b", "in_progress")], { activeWorkPhaseId: "a" });
  assert.equal(effectiveActiveWorkPhaseId(p), "b");
});

test("with nothing workable the cursor resolves to null", () => {
  const p = plan([phase("a", "blocked"), phase("b", "superseded", { supersededBy: "a" })], { activeWorkPhaseId: "a" });
  assert.equal(effectiveActiveWorkPhaseId(p), null);
});

// ── advance ──

test("advancing past a blocked cursor closes the next phase, not the blocked one", () => {
  const p = plan([phase("a", "blocked", { blockedReason: "x" }), phase("b", "pending")], { activeWorkPhaseId: "a" });
  const advanced = advanceWorkPhase(p);
  assert.equal(advanced.kind, "ok");
  const next = (advanced as { kind: "ok"; plan: Goalplan }).plan;
  assert.equal(next.workPhases.find((wp) => wp.id === "a")?.status, "blocked", "a blocked phase must never become done");
  assert.equal(next.workPhases.find((wp) => wp.id === "b")?.status, "done");
});

test("advancing past a superseded cursor behaves the same", () => {
  const p = plan([phase("a", "superseded", { supersededBy: "b" }), phase("b", "pending")], { activeWorkPhaseId: "a" });
  const advanced = advanceWorkPhase(p);
  assert.equal(advanced.kind, "ok");
  const next = (advanced as { kind: "ok"; plan: Goalplan }).plan;
  assert.equal(next.workPhases.find((wp) => wp.id === "a")?.status, "superseded");
  assert.equal(next.workPhases.find((wp) => wp.id === "b")?.status, "done");
});

test("with every phase blocked or superseded there is nothing to advance", () => {
  const p = plan([phase("a", "blocked"), phase("b", "superseded", { supersededBy: "a" })], { activeWorkPhaseId: "a" });
  assert.equal(advanceWorkPhase(p).kind, "no_active");
});

// ── persistence ──

function roundTrip(p: Goalplan): Goalplan | null {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-wps-"));
  writeGoalplan(cwd, p);
  return readGoalplan(cwd, p.slug);
}

test("the new states and their fields survive a write/read round trip", () => {
  const p = plan([
    phase("a", "blocked", { blockedReason: "waiting on vendor" }),
    phase("b", "superseded", { supersededBy: "a" }),
  ]);
  const back = roundTrip(p);
  assert.equal(back?.workPhases[0]?.status, "blocked");
  assert.equal(back?.workPhases[0]?.blockedReason, "waiting on vendor");
  assert.equal(back?.workPhases[1]?.status, "superseded");
  assert.equal(back?.workPhases[1]?.supersededBy, "a");
});

test("an unrecognized status still degrades to pending", () => {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-wps-"));
  const p = plan([phase("a", "pending")]);
  writeGoalplan(cwd, p);
  const file = join(goalplanDir(cwd, p.slug), "goalplan.json");
  const raw = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  (raw.workPhases as Record<string, unknown>[])[0].status = "abandoned";
  writeFileSync(file, JSON.stringify(raw));
  assert.equal(readGoalplan(cwd, p.slug)?.workPhases[0]?.status, "pending");
});

test("a hand-edited superseded phase cannot buy completion", () => {
  // The path the integrity check exists for: mark the phase superseded in the
  // file and leave supersededBy off, hoping it just drops out of the count.
  const cwd = mkdtempSync(join(tmpdir(), "cxc-wps-"));
  const p = plan([phase("a", "done"), phase("b", "pending")]);
  writeGoalplan(cwd, p);
  const file = join(goalplanDir(cwd, p.slug), "goalplan.json");
  const raw = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  (raw.workPhases as Record<string, unknown>[])[1].status = "superseded";
  writeFileSync(file, JSON.stringify(raw));

  const back = readGoalplan(cwd, p.slug);
  assert.ok(back);
  assert.equal(remainingWorkPhases(back).length, 0, "it does leave the remaining count");
  assert.equal(validateGoalplan(back).ok, false, "but completion is still refused");
  assert.match(validateGoalplan(back).reasons.join(" "), /does not name what replaced it/);
});

test("a legacy plan with only the original three statuses is unaffected", () => {
  const p = plan([phase("a", "done"), phase("b", "in_progress"), phase("c", "pending")]);
  const back = roundTrip(p);
  assert.deepEqual(back?.workPhases.map((wp) => wp.status), ["done", "in_progress", "pending"]);
  assert.deepEqual(remainingWorkPhases(back as Goalplan).map((wp) => wp.id), ["b", "c"]);
});

test("wp4: effective cursor skips an in-progress phase with unmet dependencies", () => {
  const p = plan([
    phase("a", "blocked", { blockedReason: "vendor" }),
    phase("b", "in_progress", { dependsOn: ["a"] }),
    phase("c", "pending", { dependsOn: [] }),
  ], { schemaVersion: 3, activeWorkPhaseId: "b" });
  assert.equal(effectiveActiveWorkPhaseId(p), "c");
});

test("wp4: superseded is not dependency completion", () => {
  const p = plan([
    phase("a", "superseded", { supersededBy: "replacement" }),
    phase("replacement", "pending"),
    phase("consumer", "pending", { dependsOn: ["a"] }),
  ], { schemaVersion: 3, activeWorkPhaseId: "consumer" });
  assert.equal(effectiveActiveWorkPhaseId(p), "replacement");
});

test("wp4: advance evaluates readiness after closing current and unlocks its dependent", () => {
  const p = plan([
    phase("current", "in_progress", { tasks: [{ id: "t", title: "done", status: "done", outcome: "current task completed" }] }),
    phase("dependent", "pending", { dependsOn: ["current"] }),
  ], { schemaVersion: 3, activeWorkPhaseId: "current" });
  const advanced = advanceWorkPhase(p);
  assert.equal(advanced.kind, "ok");
  if (advanced.kind !== "ok") return;
  assert.equal(advanced.plan.activeWorkPhaseId, "dependent");
  assert.deepEqual(advanced.plan.workPhases.map((wp) => wp.status), ["done", "in_progress"]);
});

test("wp4: advance skips unmet phases after current and preserves wrap order", () => {
  const p = plan([
    phase("front-ready", "pending"),
    phase("current", "in_progress"),
    phase("after-blocked", "pending", { dependsOn: ["external-blocked"] }),
    phase("external-blocked", "blocked", { blockedReason: "external" }),
  ], { schemaVersion: 3, activeWorkPhaseId: "current" });
  const advanced = advanceWorkPhase(p);
  assert.equal(advanced.kind, "ok");
  if (advanced.kind !== "ok") return;
  assert.equal(advanced.plan.activeWorkPhaseId, "front-ready");
});

test("wp4: blocked upstream produces a dependency deadlock without a cycle", () => {
  const p = plan([
    phase("upstream", "blocked", { blockedReason: "vendor release" }),
    phase("downstream", "pending", { dependsOn: ["upstream"] }),
  ], { schemaVersion: 3, activeWorkPhaseId: null });
  assert.equal(effectiveActiveWorkPhaseId(p), null);
  assert.equal(nextOpenTask(p), null);
  assert.deepEqual(dependencyDeadlock(p)?.reasons, [
    "work-phase upstream is blocked (vendor release)",
    "work-phase downstream waits for work-phase upstream (blocked)",
  ]);
});

test("wp4: runnable empty phase is closable and is not reported as a deadlock", () => {
  const p = plan([phase("ready", "pending", { dependsOn: [], tasks: [] })], { schemaVersion: 3 });
  assert.equal(dependencyDeadlock(p), null);
});

test("open decision excludes linked phase from cursor close and successor selection", () => {
  const p = plan([
    phase("linked", "in_progress", { awaitsDecision: ["dec-1"] }),
    phase("free", "pending"),
  ], { activeWorkPhaseId: "linked", decisions: [{ id: "dec-1", question: "Choose", status: "open", askedAt: "2026-09-28T00:00:00.000Z" }] });
  assert.equal(effectiveActiveWorkPhaseId(p), "free");
  const advanced = advanceWorkPhase(p);
  assert.equal(advanced.kind, "ok");
  if (advanced.kind === "ok") {
    assert.equal(advanced.plan.workPhases[0].status, "in_progress");
    assert.equal(advanced.plan.workPhases[1].status, "done");
    assert.match(dependencyDeadlock(advanced.plan)?.reasons.join(" ") ?? "", /linked awaits decision dec-1/);
  }
});

test("legacy plan round trips without decision fields", () => {
  const p = plan([phase("free", "pending")]);
  const back = roundTrip(p)!;
  assert.equal("decisions" in back, false);
  assert.equal("awaitsDecision" in back.workPhases[0], false);
  assert.deepEqual(readyWorkPhases(back).map((wp) => wp.id), ["free"]);
});

test("E8 fails a done phase waiting on an open decision but permits an unrelated open decision", () => {
  const d = { id: "dec-1", question: "Choose", status: "open" as const, askedAt: "2026-09-28T00:00:00.000Z" };
  const linked = plan([phase("done", "done", { awaitsDecision: ["dec-1"] })], { decisions: [d] });
  assert.match(validateGoalplan(linked).reasons.join(" "), /done while decision dec-1 is open/);
  const unlinked = plan([phase("done", "done")], { decisions: [d] });
  assert.equal(validateGoalplan(unlinked).ok, true);
  const pending = plan([phase("linked", "pending", { awaitsDecision: ["dec-1"] })], { decisions: [d] });
  assert.match(validateGoalplan(pending).reasons.join(" "), /work phase\(s\) not done/);
});

test("missing decision id keeps the phase waiting", () => {
  const p = plan([phase("linked", "pending", { awaitsDecision: ["ghost"] })], { activeWorkPhaseId: "linked" });
  assert.equal(effectiveActiveWorkPhaseId(p), null);
});

test("duplicate decision id keeps the phase waiting", () => {
  const decided = { id: "dec-1", question: "Choose", status: "decided" as const, answer: "yes", askedAt: "2026-09-28T00:00:00.000Z", decidedAt: "2026-09-28T01:00:00.000Z" };
  const open = { id: "dec-1", question: "Again", status: "open" as const, askedAt: "2026-09-28T00:00:00.000Z" };
  for (const decisions of [[decided, open], [open, decided]]) {
    const p = plan([phase("linked", "pending", { awaitsDecision: ["dec-1"] })], { activeWorkPhaseId: "linked", decisions });
    assert.equal(effectiveActiveWorkPhaseId(p), null);
  }
});

test("invalid decision fields and dangling references fail closed", () => {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-dec-invalid-"));
  const p = plan([phase("linked", "pending", { awaitsDecision: ["dec-1"] })],
    { decisions: [{ id: "dec-1", question: "Choose", status: "open", askedAt: "2026-09-28T00:00:00.000Z" }] });
  writeGoalplan(cwd, p);
  const file = join(goalplanDir(cwd, p.slug), "goalplan.json");
  const original = JSON.parse(readFileSync(file, "utf8")) as Goalplan;
  for (const [change, field] of [
    [(raw: Goalplan) => { raw.decisions = [{ ...raw.decisions![0], askedAt: "bad" }]; }, "decisions"],
    [(raw: Goalplan) => { raw.workPhases[0].awaitsDecision = [""]; }, "workPhases[].awaitsDecision"],
  ] as const) {
    const raw = structuredClone(original);
    change(raw);
    writeFileSync(file, JSON.stringify(raw));
    assert.equal(readGoalplan(cwd, p.slug), null);
    assert.equal((readGoalplanDetailed(cwd, p.slug).diagnostic as { field: string }).field, field);
  }
  writeFileSync(file, JSON.stringify(original));
  const dangling = { ...p, decisions: [] };
  assert.match(goalplanDefinitionIntegrityReasons(dangling).join(" "), /awaits unknown decision 'dec-1'/);
  assert.deepEqual(readyWorkPhases(dangling), []);
  assert.match(goalplanDefinitionIntegrityReasons({ ...p, decisions: [p.decisions![0], p.decisions![0]] }).join(" "), /duplicate decision id/);
  assert.match(goalplanDefinitionIntegrityReasons({ ...p, workPhases: [phase("linked", "pending", { awaitsDecision: ["dec-1", "dec-1"] })] }).join(" "), /more than once/);
});

test("decision-waiting successor cannot activate through close or absent-target recovery", () => {
  const d = { id: "dec-1", question: "Choose", status: "open" as const, askedAt: "2026-09-28T00:00:00.000Z" };
  const p = plan([phase("current", "in_progress"), phase("linked", "pending", { awaitsDecision: ["dec-1"] })],
    { activeWorkPhaseId: "current", decisions: [d] });
  const closed = closeFixedWorkPhase(p, "current");
  assert.equal(closed.kind, "ok");
  if (closed.kind === "ok") assert.equal(closed.plan.activeWorkPhaseId, null);
  assert.equal(closeFixedWorkPhase(p, "current", "linked").kind, "successor_lost");
  assert.equal(resumeAbsentTarget(p, "linked").kind, "successor_lost");
  const currentWaits = { ...p, workPhases: [phase("current", "in_progress", { awaitsDecision: ["dec-1"] }), p.workPhases[1]] };
  assert.equal(closeFixedWorkPhase(currentWaits, "current").kind, "dependencies_unmet");
});

test("duplicate decision id blocks successor and absent-target recovery in either order", () => {
  const decided = { id: "dec-1", question: "Choose", status: "decided" as const, answer: "yes", askedAt: "2026-09-28T00:00:00.000Z", decidedAt: "2026-09-28T01:00:00.000Z" };
  const open = { id: "dec-1", question: "Again", status: "open" as const, askedAt: "2026-09-28T00:00:00.000Z" };
  for (const decisions of [[decided, open], [open, decided]]) {
    const p = plan([phase("current", "in_progress"), phase("linked", "pending", { awaitsDecision: ["dec-1"] })], { decisions });
    assert.equal(closeFixedWorkPhase(p, "current").kind, "ok");
    assert.equal(closeFixedWorkPhase(p, "current", "linked").kind, "successor_lost");
    assert.equal(resumeAbsentTarget(p, "linked").kind, "successor_lost");
  }
});

/** What `loop status` calls a wait: nothing but open user decisions is left. */
const remainingWorkAwaitsDecisions = (p: Goalplan): boolean => decisionWait(p)?.unlinkedCriterionIds.length === 0;

test("remaining work awaits decisions only for actual open answers and covered criteria", () => {
  const d = { id: "dec-1", question: "Choose", status: "open" as const, askedAt: "2026-09-28T00:00:00.000Z" };
  const root = phase("root", "in_progress", { awaitsDecision: ["dec-1"], criteriaIds: ["c-1"] });
  const child = phase("child", "pending", { dependsOn: ["root"] });
  const criterion = { id: "c-1", scenario: "chosen", expectedEvidence: "proof", capturedEvidence: null, status: "open" as const };
  const p = plan([root, child], { decisions: [d], criteria: [criterion] });
  assert.equal(remainingWorkAwaitsDecisions(p), true);
  assert.equal(remainingWorkAwaitsDecisions({ ...p, decisions: [] }), false);
  assert.equal(remainingWorkAwaitsDecisions({ ...p, criteria: [...p.criteria, { ...criterion, id: "c-2" }] }), false);
  assert.equal(remainingWorkAwaitsDecisions({ ...p, workPhases: [...p.workPhases, phase("free", "pending")] }), false);
});

test("a decision wait refuses a plan with broken references", () => {
  const d = { id: "dec-1", question: "Choose", status: "open" as const, askedAt: "2026-09-28T00:00:00.000Z" };
  const waiting = phase("root", "in_progress", { awaitsDecision: ["dec-1"] });
  const base = plan([waiting], { decisions: [d] });
  assert.equal(remainingWorkAwaitsDecisions(base), true);
  assert.equal(remainingWorkAwaitsDecisions(plan([phase("root", "in_progress", { awaitsDecision: ["dec-1", "ghost"] })], { decisions: [d] })), false);
  assert.equal(remainingWorkAwaitsDecisions(plan([waiting, phase("child", "pending", { dependsOn: ["missing"] })], { decisions: [d] })), false);
});

test("decide refuses an ambiguous decision id and leaves the plan unchanged", () => {
  const a = { id: "dec-1", question: "First", status: "open" as const, askedAt: "2026-09-28T00:00:00.000Z" };
  const b = { id: "dec-1", question: "Second", status: "open" as const, askedAt: "2026-09-28T00:00:00.000Z" };
  const p = plan([phase("root", "pending", { awaitsDecision: ["dec-1"] })], { decisions: [a, b] });
  const result = decideGoalplanDecision(p, "dec-1", "yes", "2026-09-28T01:00:00.000Z");
  assert.equal(result.kind, "rejected");
  assert.match((result as { reason: string }).reason, /ambiguous/);
});

test("a decision wait refuses a plan whose done phase depends on unfinished work", () => {
  const d = { id: "dec-1", question: "Choose", status: "open" as const, askedAt: "2026-09-28T00:00:00.000Z" };
  const p = plan([phase("root", "pending", { awaitsDecision: ["dec-1"] }), phase("child", "done", { dependsOn: ["root"] })], { decisions: [d] });
  assert.equal(remainingWorkAwaitsDecisions(p), false);
});

test("a decision wait refuses invalid superseded phases and other structural breaks", () => {
  const d = { id: "dec-1", question: "Choose", status: "open" as const, askedAt: "2026-09-28T00:00:00.000Z" };
  const waiting = phase("root", "pending", { awaitsDecision: ["dec-1"] });
  assert.equal(remainingWorkAwaitsDecisions(plan([waiting, phase("old", "superseded", { supersededBy: "ghost" })], { decisions: [d] })), false);
  assert.equal(remainingWorkAwaitsDecisions(plan([waiting, phase("gone", "superseded")], { decisions: [d] })), false);
  assert.equal(remainingWorkAwaitsDecisions(plan([waiting, phase("old", "superseded", { supersededBy: "root" })], { decisions: [d] })), true);
});

function integrityPlan(workPhases: GoalplanWorkPhase[], schemaVersion = 3): Goalplan {
  const plan = buildGoalplan({ objective: "integrity fixture" });
  plan.schemaVersion = schemaVersion;
  plan.workPhases = workPhases;
  plan.criteria = [];
  return plan;
}

test("definition integrity: work-phase dangling and self dependencies name exact reasons", () => {
  const dangling = integrityPlan([
    { id: "wp-b", title: "b", status: "pending", tasks: [], criteriaIds: [], dependsOn: ["ghost"] },
  ]);
  const self = integrityPlan([
    { id: "wp-a", title: "a", status: "pending", tasks: [], criteriaIds: [], dependsOn: ["wp-a"] },
  ]);

  const danglingReasons = goalplanDefinitionIntegrityReasons(dangling);
  const selfReasons = goalplanDefinitionIntegrityReasons(self);

  assert.deepEqual(danglingReasons, ["work phase wp-b depends on unknown work phase 'ghost'"]);
  assert.deepEqual(selfReasons, ["work phase wp-a depends on itself"]);
  assert.equal(selfReasons.some((reason) => reason.includes("dependency cycle")), false);
});

test("definition integrity: work-phase cycle reports a closed deterministic path", () => {
  const plan = integrityPlan([
    { id: "b", title: "b", status: "pending", tasks: [], criteriaIds: [], dependsOn: ["a"] },
    { id: "a", title: "a", status: "pending", tasks: [], criteriaIds: [], dependsOn: ["b"] },
  ]);

  const reasons = goalplanDefinitionIntegrityReasons(plan);

  assert.deepEqual(reasons, ["work phase dependency cycle: a -> b -> a"]);
});

test("definition integrity: task dependency is phase-local", () => {
  const plan = integrityPlan([
    { id: "wp-a", title: "a", status: "pending", tasks: [
      { id: "shared", title: "shared a", status: "pending" },
      { id: "only-in-a", title: "only a", status: "pending" },
    ], criteriaIds: [] },
    { id: "wp-b", title: "b", status: "pending", tasks: [
      { id: "shared", title: "shared b", status: "pending" },
      { id: "leaf", title: "leaf", status: "pending", dependsOn: ["shared", "only-in-a"] },
    ], criteriaIds: [] },
  ]);

  const reasons = goalplanDefinitionIntegrityReasons(plan);

  assert.deepEqual(reasons, [
    "task wp-b/leaf depends on unknown task 'only-in-a' in the same work phase",
  ]);
  assert.equal(reasons.some((reason) => reason.includes("duplicate task id 'shared'")), false);
});

test("definition integrity: task self edge and cycle have distinct reasons", () => {
  const self = integrityPlan([{ id: "wp-a", title: "a", status: "pending", tasks: [
    { id: "a", title: "a", status: "pending", dependsOn: ["a"] },
  ], criteriaIds: [] }]);
  const cycle = integrityPlan([{ id: "wp-a", title: "a", status: "pending", tasks: [
    { id: "b", title: "b", status: "pending", dependsOn: ["a"] },
    { id: "a", title: "a", status: "pending", dependsOn: ["b"] },
  ], criteriaIds: [] }]);

  const selfReasons = goalplanDefinitionIntegrityReasons(self);
  const cycleReasons = goalplanDefinitionIntegrityReasons(cycle);

  assert.deepEqual(selfReasons, ["task wp-a/a depends on itself"]);
  assert.deepEqual(cycleReasons, ["task dependency cycle in work phase wp-a: a -> b -> a"]);
});

test("definition integrity: duplicate ids and dangling criteria use their authority scopes", () => {
  const plan = integrityPlan([
    { id: "wp-a", title: "a1", status: "pending", tasks: [
      { id: "dup-task", title: "one", status: "pending" },
      { id: "dup-task", title: "two", status: "pending" },
    ], criteriaIds: ["missing-criterion"] },
    { id: "wp-a", title: "a2", status: "pending", tasks: [
      { id: "dup-task", title: "other phase", status: "pending" },
    ], criteriaIds: [] },
  ]);
  plan.criteria = [
    { id: "c-dup", scenario: "one", expectedEvidence: "one", capturedEvidence: null, status: "open" },
    { id: "c-dup", scenario: "two", expectedEvidence: "two", capturedEvidence: null, status: "open" },
  ];

  const reasons = goalplanDefinitionIntegrityReasons(plan);

  assert.deepEqual(reasons, [
    "duplicate work phase id 'wp-a' makes dependency references ambiguous",
    "work phase wp-a has duplicate task id 'dup-task', so task dependency references are ambiguous",
    "duplicate criterion id 'c-dup' makes criteriaIds references ambiguous",
    "work phase wp-a references unknown criterion 'missing-criterion'",
  ]);
});

test("completion integrity: done phase rejects each non-done dependency status", () => {
  for (const status of ["pending", "in_progress", "blocked", "superseded"] as const) {
    const plan = integrityPlan([
      { id: "base", title: "base", status, tasks: [], criteriaIds: [] },
      { id: "leaf", title: "leaf", status: "done", tasks: [], criteriaIds: [], dependsOn: ["base"] },
    ]);

    const reasons = goalplanDependencyCompletionReasons(plan);

    assert.deepEqual(reasons, [
      "work phase leaf is done while dependency work phase(s) are not done: base",
    ], status);
  }
  const done = integrityPlan([
    { id: "base", title: "base", status: "done", tasks: [], criteriaIds: [] },
    { id: "leaf", title: "leaf", status: "done", tasks: [], criteriaIds: [], dependsOn: ["base"] },
  ]);
  assert.deepEqual(goalplanDependencyCompletionReasons(done), []);
});

test("completion integrity: done task reads dependencies from its own phase", () => {
  const plan = integrityPlan([{ id: "wp-a", title: "a", status: "pending", tasks: [
    { id: "base", title: "base", status: "pending" },
    { id: "leaf", title: "leaf", status: "done", outcome: "leaf finished", dependsOn: ["base"] },
  ], criteriaIds: [] }]);

  const pendingReasons = goalplanDependencyCompletionReasons(plan);
  plan.workPhases[0].tasks[0] = {
    ...plan.workPhases[0].tasks[0], status: "done", outcome: "base finished",
  };
  const doneReasons = goalplanDependencyCompletionReasons(plan);

  assert.deepEqual(pendingReasons, [
    "task wp-a/leaf is done while dependency task(s) are not done: base",
  ]);
  assert.deepEqual(doneReasons, []);
});

test("definition integrity: schema v3 enforces done and pending outcome states", () => {
  const plan = integrityPlan([{ id: "wp-a", title: "a", status: "pending", tasks: [
    { id: "done-missing", title: "done", status: "done" },
    { id: "done-blank", title: "blank", status: "done", outcome: "   " },
    { id: "pending-present", title: "pending", status: "pending", outcome: "premature" },
    { id: "done-valid", title: "valid", status: "done", outcome: "node --test: 8 pass, 0 fail" },
  ], criteriaIds: [] }]);

  const reasons = goalplanDefinitionIntegrityReasons(plan);

  assert.deepEqual(validateGoalplan(plan).reasons.filter(r => r.includes("outcome")), reasons);
  assert.deepEqual(reasons, [
    "task wp-a/done-missing is done but has no non-empty outcome",
    "task wp-a/done-blank is done but has no non-empty outcome",
    "task wp-a/pending-present is pending but has outcome",
  ]);
});

test("definition integrity: schema v1 and v2 allow legacy done tasks without outcome", () => {
  for (const schemaVersion of [1, 2]) {
    const plan = integrityPlan([{ id: "wp-a", title: "legacy", status: "done", tasks: [
      { id: "legacy-done", title: "done before v3", status: "done" },
    ], criteriaIds: [] }], schemaVersion);

    const reasons = goalplanDefinitionIntegrityReasons(plan);

    assert.ok(!validateGoalplan(plan).reasons.some(r => r.includes("outcome")));
    assert.deepEqual(reasons, [], `schemaVersion ${schemaVersion}`);
  }
});

test("validateGoalplan places definition and completion reasons first", () => {
  const plan = integrityPlan([
    { id: "base", title: "base", status: "pending", tasks: [], criteriaIds: [] },
    { id: "leaf", title: "leaf", status: "done", tasks: [
      { id: "done-missing", title: "done", status: "done" },
    ], criteriaIds: [], dependsOn: ["base"] },
  ]);

  const verdict = validateGoalplan(plan);

  assert.equal(verdict.ok, false);
  assert.deepEqual(verdict.reasons.slice(0, 2), [
    "task leaf/done-missing is done but has no non-empty outcome",
    "work phase leaf is done while dependency work phase(s) are not done: base",
  ]);
});

test("a joining DAG is not a cycle at either layer", () => {
  // 감사 라운드 1 BLOCKER 2: 기존 cycle 테스트는 2-node 순환만 봐서
  // findDependencyCycle()의 visited 재방문 분기(합류 지점)를 아무도 밟지 않았다.
  // diamond는 d를 두 경로로 두 번 만나므로 그 분기를 정확히 통과한다.
  const plan = integrityPlan([
    { id: "a", title: "a", status: "pending", tasks: [], criteriaIds: [] },
    { id: "b", title: "b", status: "pending", tasks: [], criteriaIds: [], dependsOn: ["a"] },
    { id: "c", title: "c", status: "pending", tasks: [], criteriaIds: [], dependsOn: ["a"] },
    { id: "d", title: "d", status: "pending", tasks: [], criteriaIds: [], dependsOn: ["b", "c"] },
    { id: "solo", title: "disconnected", status: "pending", tasks: [
      { id: "t-a", title: "a", status: "pending" },
      { id: "t-b", title: "b", status: "pending", dependsOn: ["t-a"] },
      { id: "t-c", title: "c", status: "pending", dependsOn: ["t-a"] },
      { id: "t-d", title: "d", status: "pending", dependsOn: ["t-b", "t-c"] },
    ], criteriaIds: [] },
  ]);

  assert.deepEqual(goalplanDefinitionIntegrityReasons(plan), []);
});

test("a repeated dependency reference is reported once, leaving room for other reasons", () => {
  // 감사 라운드 1 BLOCKER 1: raw 배열을 순회하면 같은 dangling 문장이 네 번 나와
  // goal-gate의 slice(0, 4)가 한 진단으로 소진된다. 중복은 첫 등장만 남는다.
  const plan = integrityPlan([
    { id: "wp-1", title: "phase", status: "pending", tasks: [
      { id: "t-1", title: "task", status: "pending", outcome: "premature" },
    ], criteriaIds: ["c-missing"], dependsOn: ["ghost", "ghost", "ghost", "ghost"] },
  ]);

  assert.deepEqual(goalplanDefinitionIntegrityReasons(plan), [
    "work phase wp-1 depends on unknown work phase 'ghost'",
    "task wp-1/t-1 is pending but has outcome",
    "work phase wp-1 references unknown criterion 'c-missing'",
  ]);
});
