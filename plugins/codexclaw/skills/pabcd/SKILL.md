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

`IDLE -> P -> A -> B -> C -> D -> IDLE`. Continue reversible work within the grant. Pause after P, A and B only for explicit HITL or a required host checkpoint. Stop before an irreversible or unauthorized action.
Choose the delivery tier from explicit grants: `local` (default, full-stop before push), `ready` (push, open PR and verify checks), or `merge` (full-send through authorized merge after required reviews and checks on that head). No tier grants deployment. Interview (I) can be entered from any phase, only without an active goal: [cxc-interview](../interview/SKILL.md).

Only these commands move a phase. Inside Codex omit `--session`. On Windows write the JSON to a file and pass `--attest-file <path>`.

```sh
cxc orchestrate P
cxc plan init <slug>     # prints the unit path; fill 000_plan.md
cxc orchestrate A --attest '{"from":"P","to":"A","did":"<plan path>","planUnit":"<unit path>","research":{"size":"standard","record":"000_plan.md"},"workClass":"C3","workPhaseId":"wp1"}'
cxc orchestrate B --attest '{"from":"A","to":"B","did":"<audit result>","auditOutput":"<pasted reviewer verdict and findings>","auditVerdict":"pass","workPhaseId":"wp1"}'
cxc orchestrate C --attest '{"from":"B","to":"C","did":"<changed files>","workPhaseId":"wp1"}'
cxc receipt test -- <check command>     # prints the receipt path
cxc orchestrate D --attest '{"from":"C","to":"D","did":"<evidence>","checkOutput":"<last lines>","exitCode":0,"auditOutput":"VERDICT: PASS — independent C-Gate verified diff and tests","testReceiptPath":"<receipt path>","workPhaseId":"wp1"}'
```

Replace the example verdict with the actual independent review. C3 and above require substantive `auditOutput` at both A>B and C>D. Without a bound plan omit `workPhaseId` and `testReceiptPath`. Only when adding test lines, include [review](references/phase-control.md#test-additions) at C>D. A phase counts only when its command succeeded and its work exists.

### P: plan

1. Ground in the repo first: read the touched code, callers, and tests.
2. Research when outside facts, unfamiliar tradeoffs, or non-revertible risks could change the plan (standard: 2 read-only lanes; deep: 3–4 lanes; [Research gate](references/research-gate.md)). When `git revert` undoes the change, no dependency or external fact changes, and it follows a repo pattern or reproduced cause, skip with `"research":{"size":"skip","reason":"<one sentence>"}`.
3. Confirm verifier commands and inputs. For novel designs compare two disposable prototypes under the same rubric, inputs and verifier before choosing. Keep production edits for B.
4. Order phases by dependency (data/contracts -> core behavior -> integration -> hardening), never by effort (PHASE-SPLIT-01).
5. Run `cxc plan init <slug>` (default `--phases 0` creates a single compact `000_plan.md`; pass `--phases N` only for multi-phase C3/C4 roadmaps). Keep plans concise — wiring table, goal, verifiers, optional inline Research & Done; never paste raw diffs or binaries into `devlog/`.

```md
# <Outcome>
- Request / Class: <C2|C3|C4> | Scope: <paths> | Exclusions: <limits>
- Done when: <observable result>, proved by `<command>` (exits <code> now)
- Research: <inline ## Lanes/Sources/Alternatives/Decisions changed (record: 000_plan.md) | 001_research.md | skip reason>

| File | Action | Change | Verifier |
|---|---|---|---|

| Guard / Error Path | Trigger | Proof |
|---|---|---|

Design documents to update: <paths, or none>
```

### A: audit

For C2 check paths, callers and commands locally. For C3/C4 an independent read-only reviewer opens cited files, checks for missing callers and unreachable branches, and ends with `VERDICT: PASS | GO-WITH-FIXES (blockers=N) | FAIL`. Change the plan or rebut each blocker with a command result or `path:line`, then ask the same reviewer again (max 3 rounds; return to P if still failing; abort if review inflates scope). Before and after each round compare `git diff --shortstat --merge-base <base>` against the initial scope. Inspect growth and stop for replanning if unrelated work enters the diff. Missing mandatory review blocks advancement.

### B: build

Execute autonomously toward the audited outcome: subtract before adding, inline forwarding wrappers, migrate callers and delete legacy internal APIs in one wave, and report any material deviation. Commit each complete step locally.

### C: check

Run `cxc lint --files` on edited code, apply [C-Gate](references/phase-check.md#c-gate) against the [Family Invariants](../dev/SKILL.md#family-invariants), and run planned checks fresh through `cxc receipt test`. Render user-visible changes and inspect them. Trigger each error, fallback and guard path. Promote any 2x mistake via [cxc-correct](../correct/SKILL.md). Update named design documents.

### D: done

Record the conclusion, the changed files, the evidence, and what did not improve. This closes to IDLE.

## Depth by class

| Class | Plan | Audit | Check |
|---|---|---|---|
| C0 | None | None | Check consistency |
| C1 | None | None | Focused check |
| C2 | Short template | Local check | Integration or contract tests, build or typecheck and inspect changed UI |
| C3 | Full if it spans sessions or contracts | Independent reviewer, always | Affected suites, contract documents |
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
| Before starting a subagent or a separate task | [Dispatch surfaces](references/dispatch-surfaces.md) |
| Preparing a child packet | [Delegation](references/delegation.md) |
| The same repair fails twice | [Loop engineering](references/loop-engineering.md) |
| Improving a score | [Optimization](references/optimization.md) |
| Dependent pull requests | [Stacked PRs](../dev/references/stacked-prs.md) |
| Batching tool calls | [Native execution](../dev/references/native-execution.md) |
