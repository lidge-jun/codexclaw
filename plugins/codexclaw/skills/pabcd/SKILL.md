---
name: cxc-pabcd
description: "Use to plan, audit, build and check one substantial change, or to write a plan only. Skip for small fixes. Triggers: PABCD, plan this, 기획, 단계별로, 요구사항 정리."
metadata:
  last-verified: "2026-12-26"
  short-description: "Plan, audit, build, check and record one change, with depth set by risk."
---

# Plan, audit, build, check, done

Take one substantial change through five recorded phases.

- Use it for work of class C2 or higher ([cxc-dev](../dev/SKILL.md) defines the classes) and for plan-only requests.
- Fix C0 and C1 work directly. For several cycles until done, use [cxc-loop](../loop/SKILL.md).
- A plan-only request ends when you return the plan. It changes no phase and no code.

## Phases

`IDLE -> P -> A -> B -> C -> D -> IDLE`. Without a host goal, stop for the user after P, A and B. Interview (I) can be entered from any phase, only without an active goal: [cxc-interview](../interview/SKILL.md).

Only these commands move a phase. Inside Codex omit `--session`. On Windows write the JSON to a file and pass `--attest-file <path>`.

```sh
cxc orchestrate P
cxc plan init <slug>     # prints the unit path; fill 000_plan.md
cxc orchestrate A --attest '{"from":"P","to":"A","did":"<plan path>","planUnit":"<unit path>","research":{"size":"standard","record":"001_research.md"},"workPhaseId":"wp1"}'
cxc orchestrate B --attest '{"from":"A","to":"B","did":"<audit result>","auditOutput":"<last lines of the review>","auditVerdict":"pass","workPhaseId":"wp1"}'
cxc orchestrate C --attest '{"from":"B","to":"C","did":"<changed files>","workPhaseId":"wp1"}'
cxc receipt test -- <check command>     # prints the receipt path
cxc orchestrate D --attest '{"from":"C","to":"D","did":"<evidence>","checkOutput":"<last lines>","exitCode":0,"testReceiptPath":"<receipt path>","workPhaseId":"wp1"}'
```

Omit `workPhaseId` when no loop plan is bound. A phase counts only when its command succeeded and its work exists.

### P: plan

1. Find the repository root. Read the code, its callers and its tests.
2. Research before you plan. Send two read-only lanes together: best practice with alternatives, and counter-evidence. [Research gate](references/research-gate.md) has the lane prompt and the record that the next command checks. If `git revert` undoes the change, it adds no dependency, no outside fact matters and it follows an existing pattern or fixes a reproduced cause, send `"research":{"size":"skip","reason":"<one sentence>"}` instead.
3. Run every check command before you put it in the plan. Confirm that it exists and reads the files you will change.
4. Order phases by dependency: data and contracts, core behaviour, integration, hardening. Never by effort (PHASE-SPLIT-01).
5. Write the plan:

```md
# <Outcome>
<The problem, the answer, and what changes for whom. One paragraph.>

- Request: <what started this>. Kind: <meet a spec | improve a score>
- Goal: <visible result>. Not included: <exclusions and limits>
- Done when: <criterion>, shown by `<command>`, which exits <code> now and reads <path>
- Stop when: <condition>. Other outcomes: <nothing to do | blocked | needs the user>
- Ask the user if: <decision or permission>
- Research: <001_research.md, or the reason to skip>. Recorded in: <this path>

| File | New, modify, delete | Change |
|---|---|---|

| Error, fallback or guard path | How the check triggers it | What proves it ran |
|---|---|---|

Design documents to update: <paths, or none>
```

### A: audit

Give the plan to an independent read-only reviewer. It opens the cited files, runs the named checks, looks for missing callers and unreachable branches, and ends with `VERDICT: PASS | GO-WITH-FIXES (blockers=N) | FAIL`. Change the plan or rebut each blocker with a command result or `path:line`, then ask the same reviewer again. A FAIL never advances. After three failed rounds return to P. Without a reviewer, say so and never claim one ran. A C2 plan needs only a short check of paths, callers and commands.

### B: build

Implement the audited plan. Report any deviation. Commit each complete step locally.

### C: check

Run the planned checks fresh through `cxc receipt test`. Render what a user will see and look at it. Trigger each error, fallback and guard path. Update the design documents named in the plan.

### D: done

Record the conclusion, the changed files, the evidence, and what did not improve. This closes to IDLE.

## Depth by class

| Class | Plan | Audit | Check |
|---|---|---|---|
| C2 | Template above, short | Short check | Focused tests, build |
| C3 | Full if it spans sessions or contracts | Reviewer for contracts, architecture or stored data | Affected suites, contract documents |
| C4 | Full | Independent reviewer, always | All relevant gates and negative tests, durable evidence |
| C5 | Interview first, then reclassify | | |

## Work-Phase Loop (multi-pass tasks)

A work phase is one result. Run a full cycle for each and close it before the next one starts. Never batch the builds of several work phases. PLAN-TRACK-01 (DEFAULT): mirror progress in the native update_plan tool when it exists. The plan file stays authoritative.

## Read when it applies

| When | Read |
|---|---|
| A command refuses, state is in another directory, or work is in a linked worktree | [Phase control](references/phase-control.md) |
| The plan changes a contract, stored format, security boundary or module owner, or adds a field, enum value or enforcement | [Plan phase](references/phase-plan.md) |
| A plan field is unclear, or the plan is for a host goal | [Plan output](references/plan-output.md) |
| Two or more work phases, or naming plan documents | [Implementation units](references/implementation-units.md) |
| C3 or C4 audit, or any FAIL | [Audit phase](references/phase-audit.md) |
| Rendered output, conditional paths, or a document for a reader | [Check phase](references/phase-check.md) |
| Before starting a subagent or a separate task | [Dispatch surfaces](references/dispatch-surfaces.md), then [Delegation](references/delegation.md) |
| The same repair fails twice | [Loop engineering](references/loop-engineering.md) |
| Improving a score | [Optimization](references/optimization.md) |
| Dependent pull requests | [Stacked PRs](../dev/references/stacked-prs.md) |
| Batching tool calls | [Native execution](../dev/references/native-execution.md) |
