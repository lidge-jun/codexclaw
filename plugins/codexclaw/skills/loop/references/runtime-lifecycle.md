# Loop runtime lifecycle

Read only for authorized HOTL entry/resume or continuation/completion diagnosis.
Mode selection belongs to [cxc-loop](../SKILL.md); follow the live host tool contract.

## Entry and resume

Before claiming loop progress, apply ORCH-MANDATE-01 in
[cxc-loop](../SKILL.md#each-cycle) and the binding, status and artifact procedure in
[phase control](../../pabcd/references/phase-control.md)
(SESSION-IDENTITY-01, ORCH-ARTIFACT-01, ATTEST-SHAPE-01).
A phase without a persisted transition and real artifact did not happen.
If PATH resolves an older development `cxc`, run session, orchestrate and loop
commands through the installed plugin, `node "<pluginRoot>/bin/cxc.mjs"`, and
leave the development checkout untouched.

For a new authorized HOTL goal, follow this order:

```text
create_goal
  -> cxc loop init, criteria, work-phases
  -> each work-phase: P (research, then plan) -> A -> B -> C -> D
  -> cxc loop finish prints LOOP DONE
  -> update_goal status complete
```

`create_goal` and `update_goal` are deferred tools by default (`defer_goal_tools`, Codex 0.180). Search for
them before you report them missing. [cxc-loop](../SKILL.md#start) has the goal text and
registration commands. On resume,
inspect and reuse the matching active goal and plan. Resolve scope mismatches instead of
overwriting them: `loop init` refuses to replace an open cycle or an unfinished plan. HITL enters only within its requested scope and without a host goal.
After D closes to IDLE, run `cxc loop status` and apply the
[next-work-phase rule](../SKILL.md) before another P.

Work outside the FSM must be reconciled and genuinely attested before it counts
as loop progress.

## Each goal turn

Run `cxc loop status` first, and again after compaction. It rebuilds the position from
session state, goalplan and decisions, so it needs nothing from the transcript. It prints
the phase, the active work-phase, unmet criteria and one `next` line. Follow that line.
When the bound source worktree was deleted, it prints the Git command that restores it.
When it prints `--cwd`, use that `--cwd` on every `cxc` command. A `plateau` line means
that the last metric values did not improve. Re-plan with at least two different approaches.

## Waiting on the user

Codex continues an active goal while a question is open. When all remaining work waits on
the user:

1. Ask through the host, record it with `cxc loop ask --work-phase <id> [--criterion <id>]`,
   and continue independent work.
2. When `loop status` says to wait, state the open question once and end the turn.
3. When the same wait holds for three consecutive goal turns, call `update_goal` with
   status `blocked`. Codex forbids it earlier. Use `paused` only when the user asks for a pause.
4. When the reply arrives, run `cxc loop decide`, then `cxc loop status`, and work in that
   turn. The agent cannot reactivate a blocked goal, so tell the user to resume it if
   automatic continuation is wanted.

## Completion gate (GOAL-COMPLETE-GATE-01, shipped)

`cxc loop finish` decides completion. It exits 0 and prints one line starting
`LOOP DONE` only when a goalplan is bound, no cycle is open, at least one work-phase is live
and all of them are done, at least one criterion exists and all are met with evidence, and the source binding is intact. Otherwise
it exits 1 and names each reason. It also refuses when it cannot read the state, the plan
or the source. Never weaken criteria or shrink a plan to pass (LOOP-CONTINUE-01).

Call `update_goal` with status complete only after that line appears. Nothing blocks an
earlier call, so the order is the agent's obligation.

On refusal, act on the named reason: restore unreadable state or a missing plan, close an
open cycle through real D evidence, or meet the criterion. `cxc loop validate` checks the
plan alone. Reset is a separately authorized control action.

When the change of the current B already landed as a pull request that merged, or that is
open with every check passing, record it with `cxc loop pr-record --pr <url>`. The command
checks the PR once with `gh`. The record lets B>C accept an unchanged source for that B
(SOURCE-DELTA-01). It does not count towards completion: it never replaces a phase, a
criterion or IDLE. Each phase still closes through D, and each criterion is met with
evidence, which may be the PR URL. A PR that is closed, still running checks, or failing
any check is refused and nothing is written.
Run it from the session's checkout (or pass `--cwd`): in repo and local state mode
the record is read there, so pr-record refuses a directory that holds no state for the
session. External mode shares the record across the origin's checkouts.
If `cxc loop --help` does not list a verb named here, the installed plugin is older than
these skills (`cxc --version`). Update the plugin with
`codex plugin marketplace upgrade codexclaw` and open a new thread.

A docs-only roadmap cycle in a repository that forbids committing plans keeps
its plan units outside the commit (`CODEXCLAW_PLANS_DIR` or `state.plansDir`;
`cxc devlog path` shows where). B>C accepts a change to the plan unit bound at
P>A, recorded on entry to B by path and digest, the same way it accepts a
source change.

Before waiting on dispatched work or long external processes, read
[Waiting on work](waiting.md), the mode-neutral owner of wait and retirement rules.
It also owns the cross-turn preflight: the native goal starts a new turn when the thread
is idle, but a dispatch expected to outlive this turn still needs a verified wake arranged
BEFORE the turn yields.
