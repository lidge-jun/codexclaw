# 002 Architect consultation

Handle `01a2a7a4-3a34-75e0-b955-5122badd981b`, read-only, 2026-12-24, against e8ce9d2f. The proposal came from reading code, no tests were run.

| ID | Proposal | Disposition |
|---|---|---|
| A1 | `session-resolve.ts` with `resolveMutationSession({cwd, explicit, env})` for every state-writing verb. Native id is verified and must match an explicit id. Corrupt state is reported, never replaced by defaults. No latest-file fallback for writes. The error prints the right `--cwd`. | Accepted. Native verification also runs when state already exists. Exception: `freeze` keeps its `default` session because its manifest is not session state. |
| A2 | `completion.ts` with `evaluateCompletion`. Refuses on unexpected errors, requires a bound plan, and never counts a PR record towards completion (audit B1). | Accepted. This corrects D4, a direct copy of the guard would pass a fresh session with no plan. |
| A3 | Read-only `recovery-card.ts` for `loop status`, including the plateau signal and explicit missing or corrupt state. | Accepted |
| A4 | `attest.ts` parses the research shape, `plan-gate.ts` checks files, ledger stores path and digest. | Accepted. The record is the numbered research document in the plan unit. The gate proves that a record exists, not that sources were read. |
| A5 | session, loop init, P, research, A to D, loop finish, update_goal. `loop status` at each goal turn. | Accepted |
| A6 | Interview answers were captured only by a hook. | Accepted. One explicit recording verb, or fold it into an existing verb if that is smaller. |
| A7 | Review rounds get verdicts only from a hook. | Amended. Retire review rounds and their observer. The A>B attestation already carries the reviewer verdict. |
| A8 | Worker evidence counters come only from hooks, and old ones can block forever. | Amended. Retire the counters and the completion condition that reads them. The main agent reruns the check itself and names the child work in the C>D `did`. |
| A9 | Spawn handling disappears. | Accepted. Packet rules live in the delegation reference. |
| A10 | Orphaned background completions are never adopted. | Accepted. `drain` reports them and `drain --adopt` takes them (wp3 review). |
| A11 | Turn and dedupe fields become inert. | Accepted. Tolerated on read, no longer written, `memory allow-write` is retired. |

## Protections that end with the hooks (amends D9)

Memory-write blocking, managed-worktree deletion blocking, git writes outside the bound worktree, risky shell substitution
advice, automation ownership, goal-budget denial, interview denial during a goal, patch comment lint, subagent recursion
denial, automatic approval for agent-created threads, worker evidence checks, Stop caps, the chat `orchestrate` command,
the reviewer verdict tied to a plan digest, hook-captured interview answers, automatic use of saved subagent settings. Phase 030 records what replaces each one, or
states that nothing does.

`update_goal` can be called without `loop finish`. `LOOP DONE` is an instruction in the objective and has no enforcement.

## Reflection check

Round 1 by the same architect returned MISALIGNED: three phase boundaries that ended red, a `bg drain` identity bypass,
conflicting homes for the protections table, and stale wording. All items were accepted and changed in 020, 030, 040, 050
and 060. The independent audit below checked the corrected documents.

## Independent audit

Handle `01a2a7ba-a9b4-79f2-89ff-7a72b4f53ff3`. Round 1 FAIL: B1 a single PR record completed the whole loop, B2 loops stored outside the
native directory looked new, B3 stale hook calls exited 2. All were accepted and fixed. Round 2 NEAR-PASS with B4, `bg drain`
using the old resolver signature, and two wording items. Main fixed those three directly in 000, 002, 020 and 030.
