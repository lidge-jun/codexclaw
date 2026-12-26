---
title: PABCD Workflow
description: Phases, the attest gate, research before the plan, and the loop.
---

PABCD is codexclaw's work loop: Plan → Audit → Build → Check → Done, with an optional Interview
phase up front (IPABCD). The state lives in files, and the `cxc` command moves it.

```mermaid
stateDiagram-v2
  [*] --> IDLE
  IDLE --> I: interview
  IDLE --> P: plan
  I --> P: soft-gate
  P --> A: attest
  A --> B: auditPassed
  B --> C: attest
  C --> D: checkPassed + checkOutput
  D --> IDLE: close
```

## How to drive it

Ask in chat, for example "plan this with PABCD" or "keep going with `$cxc-loop` until it is done". The agent
runs `cxc orchestrate <phase>` and supplies the evidence. The CLI is the only surface that moves a phase. A
chat message such as `orchestrate P` is a request to the agent and changes no state by itself.

Inside Codex the command verifies the session through `CODEX_THREAD_ID`. In a plain terminal, pass
`--session cli`. A phase command refuses an id that it does not know.

## The attest gate

Transitions after P require an `--attest` object. Narration alone does not advance the state.

| Edge | Needs besides `from`, `to` and `did` |
|---|---|
| `P → A` | `planUnit` (a real plan folder with numbered documents) and `research` |
| `A → B` | `auditOutput` and `auditVerdict`. `near-pass` also needs `auditResidual`, and `fail` never advances |
| `B → C` | A source or plan change during B |
| `C → D` | `checkOutput` and `exitCode` 0. With a goalplan also `testReceiptPath` from `cxc receipt test` |

With a goalplan bound to the session, each of these edges also needs `workPhaseId`.

```bash
cxc orchestrate A --attest '{"from":"P","to":"A","did":"the plan you wrote","planUnit":"devlog/_plan/260714_slug","research":{"size":"standard","record":"001_research.md"}}'
```

The gate checks form. It cannot tell whether the audit was independent or the text is true. When you decide to
leave an unfinished interview, the agent records that with `"override":true` and your reason.

## Research before the plan

| Size | When | Lanes |
|---|---|---|
| `skip` | `git revert` undoes the change, it needs no new dependency or outside fact, and it follows a known pattern or fixes a reproduced cause | None. One sentence gives the reason |
| `standard` | Everything between | Two read-only lanes together |
| `deep` | Undoing needs more than `git revert`, opened sources disagree on a deciding point, or you ask for it | Three or four lanes together |

A lane is a low-cost explorer subagent or, when installed, Aside in the background. One lane looks for best
practice and alternatives, another for failure reports and counter-evidence. The record names each lane, the
sources it opened, at least two alternatives and the decisions that changed. If no lane tool is available, the
agent searches directly and the record says why.

`P → A` refuses a plan without this record or a skip reason. It cannot prove that a source was read or that a
lane really ran.

An architect is consulted after the research, and only when the plan changes a contract others depend on, a
stored data format, a security boundary or module ownership, or when you ask. No command checks this.

## D is a closing action

`D` closes the cycle and returns the phase to `IDLE`. It is not a resting badge — you should not
see a session sitting at `D`. Inspect or reset any time:

```bash
cxc orchestrate status
cxc orchestrate reset
```

## The loop

`$cxc-loop` repeats PABCD cycles until the goal is complete.

1. The agent creates a native Codex goal and a goalplan with `cxc loop init`, criteria and work phases.
2. Each work phase runs one full cycle. Codex's goal starts the next turn, so codexclaw runs nothing in between.
3. At the start of each goal turn and after compaction, `cxc loop status` prints the phase, the active work
   phase, the unmet criteria and the next command.
4. `cxc loop finish` prints one line that starts with `LOOP DONE` when every live work phase is done, every criterion
   has evidence and no cycle is open. Otherwise it exits 1 and lists the reasons.
5. The agent ends the native goal only after that line.

On GPT-6.3 Astra `/goal` turns on Persistent mode. The work continues inside one turn and there is no separate goal to
create or end. The goalplan, `cxc loop status` and `cxc loop finish` work the same way.

Nothing enforces step 5. An agent can call `update_goal` without running `cxc loop finish`, and codexclaw no longer
limits turns without progress. The [hooks page](/codexclaw/reference/hooks/) lists the earlier automatic guards.

When a question to you blocks the remaining work, the agent records it with `cxc loop ask`, and
`cxc loop decide` records your answer. `cxc bg drain` collects background jobs that finished in the meantime.
