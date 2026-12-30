# Plan output contract

Read when a field of the [plan template](../SKILL.md#p-plan) is unclear or the plan is for a
host goal. The plan makes all nine concepts below explicit. A short sentence
may cover several fields; no verbose fixed format is required, but brevity must
not silently remove a field.

| Field | Required content |
| --- | --- |
| Loop archetype | The loop shape selected for the problem, such as satisfy-spec or open-ended optimization. |
| Trigger | The actual request or condition starting this scoped work. |
| Goal | The user-visible outcome. |
| Non-goals | What this plan excludes, including explicit execution restrictions. |
| Verifier | Command/gate and observable requirement; apply [verifier grounding](phase-plan.md) (PLAN-VERIFIER-REAL-01, C-ACTIVATION-GROUNDING-01). |
| Stop condition | When the authorized work ends; plan-only stops after returning the requested plan. |
| Memory artifact | Where the plan/evidence is recorded. For a no-file request, name this returned plan rather than creating a file. Authorized persistent execution still follows the implementation-unit record rules. |
| Expected terminal outcomes | What success, unresolved requirements or blocked execution would mean for this scope. Report outcomes are not new FSM phases or host goal statuses. |
| Escalation condition | What requires main/user direction. Before delegated recovery, follow [retirement and handoff](../../loop/references/waiting.md#retirement-and-handoff) (DISPATCH-RETIRE-01) and [configured first fallback](delegation-recipes.md#configured-first-fallback). Pushing a slice to a worker requires a P-phase amendment, never a mid-B improvisation. |

HOTL goal plans also state the cxc-loop resource bounds. Follow the live host
goal-tool contract; do not invent a token or time budget that the user did not set.

Scope restrictions remain authoritative. If a plan-only/no-tests request forbids
running a proposed verifier, record NOT RUN and the reason; do not fabricate an
exit code or treat the plan as implementation proof. Likewise, naming a memory
artifact or escalation path does not authorize a file write, host goal, dispatch,
phase transition or external action.

## Research

The plan links its [research record](research-gate.md#record), or states the skip reason in one sentence. A finding that
changed nothing stays out of the plan.

## Architect consultation

When [ARCHITECT-SCOPE-01](phase-plan.md#architect-consultation-for-formal-p) applies, record the handle, the decision IDs and
main's answer to each. Add the reflection result only when one was needed. A failed call stays an open gap.

## Reader summary

A C2+ unit's `000_plan.md` opens with a reader-facing summary per
[Reader documents](../../dev/references/reader-documents.md) READER-DOC-02: the
problem, the answer this unit gives, and what changes for whom, in one short
paragraph before the loop-spec fields. Research and evidence stay in the 00x docs
and evidence/ (LEXICO-SPLIT-01 is unchanged); the summary links them.

Before returning the plan, check the nine concepts and the phase-plan owner's
file map, scope, conditional-path evidence and source-of-truth requirements.
Reading this reference is not proof that those requirements appear in the result.
