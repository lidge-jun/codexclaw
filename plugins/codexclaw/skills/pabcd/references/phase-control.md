## Phase Control / Orchestrate

### State files

- `.codexclaw/sessions/<sessionId>.json` — current phase (IDLE/I/P/A/B/C/D), bounded interview tracker, and the recovery record of an unfinished D close.
- `.codexclaw/ledger.jsonl` — append-only audit trail of transitions.
- `.codexclaw/interviews/<sessionId>.jsonl` — append-only ledger of Interview questions, answers and scan rounds, written by `cxc scan record`.

Sessions stay in the checkout. Ledger, interviews, goalplans and evidence use the durable directory shown by `cxc state path`; plan units use `cxc devlog path`. Durable writes are disabled in none mode.

### Command surface

```text
cxc orchestrate <I|P|A|B|C|D|status|reset> [--attest <json> | --attest-file <path>] [--cwd <path>]
```

The CLI is the only surface that moves a phase. When the user asks for a transition in
chat, the agent runs the command and supplies the attestation.

**On Windows use `--attest-file`.** PowerShell strips the quotes from inline JSON
and, once you escape them, splits the value at its first space — and every gated
edge needs a `did` narrative, which has spaces. Write the JSON first, then attest:

```powershell
'<json>' | Set-Content -Encoding utf8 .codexclaw/attest.json
cxc orchestrate A --attest-file .codexclaw/attest.json
```

### Semantics

- Forward edges (P>A, A>B, B>C, C>D) require `--attest` evidence.
- When the user decides to leave an unready Interview, the I>P attest carries
  `"override":true` and the user's reason in `did`.
- `D` is a closing action that returns to `IDLE`; it is not a resting badge.
- `status` is read-only. It exits 1 and says so when the state file is damaged or when the
  session's work is in another directory.
- `reset` is an explicit control action, not a normal phase edge.

### Per-phase artifact obligation (ORCH-ARTIFACT-01)

Each [phase](../SKILL.md#work-phase-loop-multi-pass-tasks) needs real work behind its attestation.

- P produces a diff-level plan.
- A records blockers, the dispatched reviewer's verdict tail in `auditOutput`, and the main agent's `auditVerdict` (AUDIT-LOOP-01).
- B produces the implementation delta.
- C records fresh compiler, test or gate output and the exit code. Include the independent C-Gate verdict for C3 and above.
- D summarizes the cycle, evidence and next decision.

**ATTEST-EVIDENCE-01 (DEFAULT):** write `did` with artifact pointers, not only a
sentence: plan/devlog paths, changed files, commands with exit codes, and evidence or
ledger paths when present. The runtime gate remains form-only for `did`; this is the
agent discipline that makes later audit possible.

**ATTEST-SHAPE-01 (STRICT):** every `--attest` object carries `from` and `to`
naming the edge it advances. The parser coerces before any gate runs
(`attest.ts` `coerceAttest`), so an attest without them is refused on EVERY
edge — including ungated entry edges — before `did`, `planUnit`, or
`workPhaseId` is ever examined.

| Edge | Required attest keys | Notes |
|------|---------------------|-------|
| IDLE->P | none — pass no `--attest` at all | If you pass one anyway it is still parsed, so it still needs `from`/`to` |
| I->P | none — unless overriding an unready interview, which needs `from`, `to`, `did`, `override` | |
| P->A | `from`, `to`, `did` with plan pointer, `planUnit`, `research` | `research` is a skip reason or a record, see [Research gate](research-gate.md). `planUnit` must be a real `<cxc devlog path>/_plan/YYMMDD_slug/` holding numbered docs (`devlog/_plan/...` in repo/local mode; the absolute path printed by `cxc plan init` in external mode) |
| A->B | `from`, `to`, `did`, `auditOutput`, `auditVerdict` (`pass`/`near-pass`/`fail`); near-pass adds `auditResidual` | FAIL never advances |
| B->C | `from`, `to`, `did` with implementation delta | |
| C->D | `from`, `to`, `did`, `checkOutput`, `exitCode` (required, must be 0), substantive C-Gate `auditOutput` for C3 and above, `review` only for added test lines | a goalplan-bound session also needs `testReceiptPath` from `cxc receipt test` |

**Every gated edge additionally requires `workPhaseId` whenever a goalplan is
bound to the session** (LOOP-UNIT-CHAIN-01). P>A fixes the active work-phase for the cycle, and
every later edge must name the same one. A question recorded with `loop ask` does not change it.
D waits until that work-phase's open decisions are answered.

These C3 examples assume no added test lines. Paste the actual independent verdict at each review. The plan sets the minimum `workClass` at P>A. Later attestations can raise it, and subsequent steps inherit the higher class.

```json
{"from":"P","to":"A","did":"wrote the diff-level plan at <path>","planUnit":"<resolved-devlog>/_plan/260825_slug","research":{"size":"standard","record":"001_research.md"},"workClass":"C3","workPhaseId":"wp1"}
{"from":"A","to":"B","did":"folded 2 blockers, rebutted 1","auditOutput":"<pasted reviewer verdict tail>","auditVerdict":"near-pass","auditResidual":"GO-WITH-FIXES; blocker 1 folded, blocker 2 rebutted because ...","workPhaseId":"wp1"}
{"from":"B","to":"C","did":"implemented <files>","workPhaseId":"wp1"}
{"from":"C","to":"D","did":"verified at <sha>","checkOutput":"<pasted tail of the command>","exitCode":0,"auditOutput":"VERDICT: PASS — independent C-Gate verified diff and tests","testReceiptPath":"<receipt-path-printed-by-cxc-receipt-test>","workPhaseId":"wp1"}
```

Omit `workPhaseId` and `testReceiptPath` without a bound goalplan.

### Test additions

Only when adding test lines, include a top-level `review` in the C>D attestation. For a fix over the ratio, supply the actual reviewer and reason.

```json
{"review":{"kind":"fix","cases":1,"reviewer":"Alex","reason":"Truncated frames need both client and server probes"}}
```

Set `kind` to `feature`, `fix` or `visual`. Include `cases` only for a retained fix. Include `reviewer` and `reason` only when test additions exceed production additions. Visual changes cannot add test lines.

The CLI measures additions since the first B entry commit, including uncommitted work. It checks the declared kind, fix limits and ratio exception fields. Verify those claims and the [Family Invariants](../../dev/SKILL.md#family-invariants) against the whole PR, including work outside that range. Without a baseline, review manually.

### Control surfaces (shipped)

The CLI rejects illegal transitions and checks the evidence listed above.

**SESSION-IDENTITY-01 (STRICT):** inside Codex omit `--session`. The CLI reads
`CODEX_THREAD_ID`, verifies it against Codex's read-only thread database on every use, and
creates missing IDLE state. This also governs `cxc loop`, `scan`, `receipt`, `metric` and
`divergence`. Another session's id is refused, and so are subagents, archived threads and
corrupt state, whose bytes are kept. Never assign the environment id. The key `cli` is for
plain terminals, where `--session` is required.

Run commands from the session's native directory, or pass `--cwd <native directory>` from
anywhere else, such as a linked worktree. When a refusal names a directory with existing
work, continue there with that `--cwd`: state, goalplan and receipts are used in place and
nothing is copied. A failed verification is not permission to guess.

Report the phase from the last command output. D closes to IDLE unless a later authorized
transition succeeds. Reporting needs no additional calls and grants no transition authority.

### Loop / goal activation handoff

Execution intent and HOTL activation belong to [cxc-loop](../../loop/SKILL.md).
This reference owns phase commands and attestations, not permission to execute.

### Source worktrees

A native session may keep its original cwd while implementing in a linked Git
worktree. From the native cwd, run `cxc session source /absolute/worktree --json`
before entering B. It verifies native identity, creates missing session state, pins the source worktree in the
same repository, and leaves session/goalplan/evidence storage in the native cwd.
`cxc session current --json` reports `sourceCwd` and, for a bound worktree,
`sourceIdentity`. This is a source snapshot, not evidence that a check ran.

B entry/delta, `receipt test` execution and Check/final validation use that
worktree. Plans and receipt paths still resolve from the native cwd; use absolute
worktree paths for plan documents. The binding is immutable; repeating the same
command is idempotent. B entry pins the root in session state; if its binding file
is lost, the command can restore only that same pinned root, including during Check. A missing or changed binding cannot count as implementation.
A linked worktree is not exclusive to a session: edits by another actor in the
same worktree remain indistinguishable. Use a task-owned worktree.

For QA verdict `sourceSnapshotAt`, reviewer-lane `sourceIdentity` and final-gate
`sourceIdentity`, capture `session current --json` at observation time and retain
the entire identity, including `sourceRoot`. Do not copy an old snapshot or
reconstruct it from native HEAD. Test receipts capture automatically. Rootless
legacy receipts remain usable for unbound sessions only. Run
`cxc loop validate` so validation uses the same binding.

An old, unbound B cycle cannot be rebound retroactively: its baseline describes the old
source. Preserve its evidence, stop any active goal using host-supported controls,
then use the supported return-to-I/replan path (I -> P with an explicit documented
readiness override when requirements are already known), bind before B, review the
plan and perform real new work before Check. Never fabricate a baseline or edit
native SQLite/FSM bytes to make the old cycle pass. An explicit reset also starts
a new cycle but is a separately authorized control operation.

If the pinned worktree was removed, recreate it at that path or start a new
native session for a different worktree. Reset does not retarget a source.
Binding publication requires filesystem hard-link support; unsupported filesystems
fail without replacing existing state or bindings.
