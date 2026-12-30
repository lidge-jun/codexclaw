---
name: cxc-loop
description: "Use to finish a multi-step request through repeated PABCD cycles. Skip for one change or a plan only. Triggers: cxc-loop, continue until done, HOTL, repeated PABCD, 루프 돌려, 끝까지 해줘, docs-first."
metadata:
  last-verified: "2026-12-30"
  short-description: "Research, plan, build and check in cycles until the work is proven done."
---

# Run a request to completion

Repeat plan, audit, build and check until `cxc loop finish` prints `LOOP DONE`.

- Use it when the user asks to continue until done, or names cxc-loop.
- For one change use [cxc-dev](../dev/SKILL.md). For a plan only, or one cycle, use [cxc-pabcd](../pabcd/SKILL.md).
- Reading, explaining or reviewing this skill starts nothing. A subagent never runs a loop.

HOTL means the agent continues under a host goal without pauses. HITL means the user confirms the plan, the audit and the build. A plain cxc-loop request means HOTL. A loop adds persistence and never permissions: report missing authority. The user's limits win.

## Start

Apply the [Family Invariants](../dev/SKILL.md#family-invariants) every cycle. Read [cxc-pabcd](../pabcd/SKILL.md) before planning. Inside Codex omit `--session`.

1. Run `cxc loop status`. If it shows an unfinished plan, continue that plan from its `next:` line.
2. For HOTL, create the host goal with `create_goal`. Goal tools are deferred by default, so search the host's tools for `create_goal` before you call it missing. In Persistent mode there is no separate goal: skip the goal calls and keep every other step. Otherwise a missing tool stops HOTL. Report it.
3. Write the objective in at most 4,000 characters: outcome, files in and out of scope, acceptance criteria, verification commands, the user's stated limits, and what needs the user. Set `token_budget` only if the user gave one. End with this block, which survives compaction:

   ```text
   Loop protocol:
   - At the start of every goal turn and after compaction, run cxc loop status and follow its next line. If it prints --cwd, use that --cwd on every cxc command.
   - Completion condition: cxc loop finish exits 0 and prints a line starting LOOP DONE. Do not call update_goal with status complete before that line appears.
   - If status says to wait for the user, do not repeat the question or poll.
   ```

4. Register the plan. Each work phase is one result that can be checked alone. Only multi-result C3/C4 work starts with a roadmap phase (example below). For C2 register deliverables directly, starting at wp1. An empty plan cannot finish.

   ```sh
   cxc loop init --objective "<same text>" --criterion "<observable result>"
   cxc loop add-work-phase --id wp1 --title "roadmap"
   cxc loop add-work-phase --id wp2 --title "<result>" --depends-on wp1 --criterion c-1
   cxc orchestrate P
   ```

## First move: research, then plan

Before consulting an architect or planning, follow the [Research gate](../pabcd/references/research-gate.md) for sizing, lanes, evidence and skip conditions.

## Each cycle

- Run one full P, A, B, C, D cycle per work phase. Only `cxc orchestrate` moves a phase, so never claim one that `cxc orchestrate status` does not show (ORCH-MANDATE-01).
- LOOP-CONTINUE-01 (DEFAULT): at the start of each goal turn, after D and after compaction, run `cxc loop status` and follow its next line. Treat `cxc loop status` as the single source of truth — never re-copy full prior plans or evidence into every turn. Never weaken or drop a criterion.
- LOOP-CONTINUITY-01 (DEFAULT): the next plan quotes the last D conclusion in 1–2 lines and explains any change of direction.
- LOOP-UNIT-CHAIN-01 (DEFAULT): when you find new work inside the objective, add a work phase and criterion to the same plan during P.
- LOOP-DOCS-FIRST-01 (STRICT): for C3/C4 with multiple results, the first cycle writes the compact roadmap (`000_plan.md` plus concise per-phase wiring docs only when needed; [Implementation units](../pabcd/references/implementation-units.md)). Code starts in the next cycle. Each later P re-verifies its doc against live code and reuses the research record.
- Commit each finished step locally (`cxc lint --files` green). Pushing needs the user's approval.
- When a criterion is proven, run `cxc loop meet-criterion --id c-1 --evidence "<command, exit code, artifact>"`.

## Finish

1. For a PR criterion use `cxc pr-wait <pr> --until ready` and verify the head. Run `cxc loop finish`. If it exits 1, fix the reasons it names.
2. Only after a line starting `LOOP DONE`, call `update_goal` with status `complete` (GOAL-COMPLETE-GATE-01).
3. Report the real outcome: DONE, NOOP, BLOCKED, UNSAFE, NEEDS_HUMAN or BUDGET_EXHAUSTED. The last one needs a limit the user or host set. A timeout, a compaction or an ended turn is not an outcome.

## Read before the action

| Action | Read |
|---|---|
| `loop status` or `finish` refuses, the user must answer, or a merged PR is the change | [Runtime lifecycle](references/runtime-lifecycle.md) |
| Any other `cxc loop` command, or a hand edit of the plan | [Durable goalplan](references/durable-goalplan.md) |
| Start a subagent | [Delegation](../pabcd/references/delegation.md) |
| Start or watch separate Codex tasks | [Dispatch surfaces](../pabcd/references/dispatch-surfaces.md) |
| Configure separate task lanes | [Lane dispatch](references/lane-dispatch.md) |
| End a turn or wait while work runs | [Waiting](references/waiting.md) |
| The same check fails twice, or a reviewer fails the work | [Loop engineering](../pabcd/references/loop-engineering.md) |
| Improve a score, or `status` prints `plateau` | [Optimization](../pabcd/references/optimization.md) |
| Compare candidate designs in parallel | [Divergence tiers](references/divergence-tiers.md) |
| Batch tool calls or shrink their output | [Native execution](../dev/references/native-execution.md) |
