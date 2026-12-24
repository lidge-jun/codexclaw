---
title: State Model
description: The .codexclaw file state — phases, the session schema, the transition ledger, and the interview ledger.
---

codexclaw keeps all durable state in plain files under the project's `.codexclaw/` directory.
The core PABCD/subagent surfaces use files only. The optional messenger bridge is the scoped
exception: `cxc serve` opens `.codexclaw/bridge.db` for channel, allowlist, binding, job, and agent
state. Recall also uses a rebuildable user-level cache under `~/.codexclaw`.

## Phases

A work-phase runs the IPABCD cycle. `IDLE` is the closed/rest state a cycle returns to:

```ts
type Phase = "IDLE" | "I" | "P" | "A" | "B" | "C" | "D";
```

`I` is the optional Interview phase; `P → A → B → C → D` is Plan → Audit → Build → Check → Done.
`D` closes the cycle back to `IDLE`.

## Files

| Path | Contents |
|---|---|
| `.codexclaw/sessions/<sessionId>.json` | The session `State` object. |
| `.codexclaw/ledger.jsonl` | Append-only `LedgerEntry` rows, one per transition. |
| `.codexclaw/interview/freeze.json` | Interview-plan freeze manifest. |
| `.codexclaw/interviews/<id>.jsonl` | Interview questions, answers and scan rounds, written by `cxc scan record`. |
| `.codexclaw/subagents.json` | Subagent role → model/prompt config. |
| `.codexclaw/bridge.db` | Optional messenger bridge SQLite DB for channels, allowlists, bindings, jobs, and named agents. |

:::note
Older drafts referenced a single `.codexclaw/state.json`. The shipped layout is session-scoped
under `sessions/`; there is no top-level `state.json`.
:::

## Session state

```ts
interface State {
  phase: Phase;
  sessionId: string;
  slug: string;                       // bound goalplan, or empty
  updatedAt: string;
  flags: { interview: boolean; auditPassed: boolean; checkPassed: boolean };
  supersededBy: string | null;
  interview: InterviewTracker | null;
  phaseEntrySource: SourceIdentity | null;  // source tree on entry to B
  phaseEntryPlan?: PlanEntry | null;        // plan folder on entry to B
  boundSourceRoot?: string;                 // linked worktree, when one is bound
  planUnit: string | null;
  cycleWorkPhaseId?: string;                // fixed at P>A
  checkEpoch: string | null;                // ties a test receipt to this Check
  dcloseRecovery: DcloseRecoveryMarker | null;
}
```

`auditPassed` gates `A → B`, `checkPassed` gates `C → D`, and `interview` gates the `I → P` soft-gate.
Files from older versions may hold extra fields. They are ignored.

## Transition ledger

Every transition appends one row:

```ts
interface LedgerEntry {
  ts: string;
  sessionId: string;
  from: Phase | null;
  to: Phase;
  reason: string;
  evidence?: string;
  actor?: "human" | "agent";        // current versions write "agent"
  override?: boolean;               // the user chose to leave an unready interview
  scanEvidence?: { scanRounds: number; highContradictionCount: number };
  research?: { size: string; reason?: string; record?: string; sha256?: string };  // accepted at P->A
}
```

The CLI is the only surface that moves a phase, so new rows say `actor: "agent"`. Older ledgers may hold
`"human"` rows from the former chat command. `override` and `scanEvidence` record an `I → P` override.
The interface above shows the main fields.
