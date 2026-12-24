# Durable goalplan

Read when creating, registering, amending, or inspecting a goalplan.
Mode selection and external permission scope remain in ../SKILL.md.

## HOTL Goal-Setting Rule

When entering HOTL mode, the main agent MUST create a host goal with
`create_goal` so that Codex continues the work. Create the goal without `token_budget`
unless the user asked for a budget. The objective should be detailed, concrete, and
approach the host limit of 4000 characters.

The objective must include the [plan output](../../pabcd/references/plan-output.md)
fields, with:

- The concrete outcome to achieve.
- The file change scope and explicit out-of-scope boundaries.
- Acceptance criteria, including what counts as `DONE`, `NOOP`, `BLOCKED`,
  `UNSAFE`, `NEEDS_HUMAN`, or `BUDGET_EXHAUSTED`.
- Verification commands or evidence artifacts expected before each completion claim.
- The expected terminal outcome and the first work-phase to run.

A vague or short objective under 500 characters is a discipline violation for
HOTL mode.

Append this block to the objective, where compaction does not remove it:

```text
Loop protocol:
- At the start of every goal turn and after compaction, run cxc loop status and follow its next line. If it prints --cwd, use that --cwd on every cxc command.
- Completion condition: cxc loop finish exits 0 and prints a line starting LOOP DONE. Do not call update_goal with status complete before that line appears.
- If status says to wait for the user, do not repeat the question or poll.
```

It goes last because the plan's slug comes from the first 48 characters of the
objective. A common opening would give every loop the same slug, and `loop init` would
refuse the second one.

After `create_goal`, run `cxc loop init --objective "<same text>"` to create the
durable local plan bound to the session.

After `loop init`, REGISTER the plan: fill `workPhases[]` (with tasks) and
`criteria[]` in the goalplan file before the first work-phase. An init-only
empty plan FAILS `cxc loop validate` (E8) and `cxc loop finish`. Finish also needs at least
one live work-phase and one criterion. It owns the
[completion gate](runtime-lifecycle.md#completion-gate-goal-complete-gate-01-shipped)
(GOAL-COMPLETE-GATE-01); an unregistered plan cannot certify completion.

## Durable Goalplan

Use a durable goalplan when a Codexclaw loop needs more than a chat-local
checklist: goals, work phases, success criteria, checkpoints, evidence,
Interview OPEN ASSUMPTIONS, steering decisions, and quality gates.

### Contract

- Represent goals, work phases, success criteria, checkpoints, and evidence.
- Carry Interview OPEN ASSUMPTIONS (`proposed` and `open` entries, with source,
  confidence, consequence if wrong and status) into Plan/Audit instead of dropping
  them. Confirmed requirements and rejected assumptions travel in their own plan
  sections with their answer reference (INTERVIEW-ASSUME-01 in cxc-interview).
- Record steering decisions with rationale and evidence.
- Reject steering that weakens completion criteria or verification.
- Require a quality gate before final completion.

### Shipped schema

This is the on-disk shape under `<durable root>/goalplans/<slug>/goalplan.json`
(+ `ledger.jsonl`; the durable root is `.codexclaw/` in repo mode, see `cxc state path`). Fill these fields; do not invent parallel ones:

- `objective`, `slug`, `createdAt`, `updatedAt`.
- `workPhases[]` — each `{ id, title, status: pending|in_progress|done, dependsOn?, tasks[], criteriaIds[] }`.
  `workPhase.dependsOn` names prerequisite work phases. Optional `workPhase.awaitsDecision?: string[]` names decisions that must be answered before this phase can run. `activeWorkPhaseId` marks the current one.
  `workPhases[]` is APPEND-friendly mid-loop: when a new independent unit is discovered
  (LOOP-UNIT-CHAIN-01), add its work-phase (+ criteria) as a P-phase amendment instead of
  treating the plan as frozen at init or ending the goal.
  `tasks[]` are `{ id, title, status: pending|done, dependsOn?, outcome? }`.
  Task ids and task dependency references are phase-local: `task.dependsOn` names existing task ids in
  the same work phase, never a task in another phase. A done task carries a non-empty `outcome`; a pending
  task has no outcome.
- Optional `decisions[]` — each `{ id, question, recommendation?, options?, status: open|decided, answer?, askedAt, decidedAt? }`. When `options` is present it is a non-empty list of distinct entries and `recommendation` must be one of them; the answer stays free text because the host always offers a free-form reply. Open decisions have no answer or decidedAt; decided decisions require both. Decision ids are short lowercase ids. Absent and empty arrays remain distinct on disk, as do absent and empty `awaitsDecision` arrays. Old plans acquire neither field on read/write. Only linked pending or in-progress phases wait; an unrelated open decision does not pause the goal.
- `criteria[]` — each `{ id, scenario, surface, presented?, expectedEvidence, capturedEvidence, status: open|met }`.
  `scenario` is the `--criterion` text and `surface` is one of `logic` (default),
  `web`, `tui` or `desktop`, set by `add-criterion --surface` on a session-bound plan
  (`init` refuses `--surface`). `presented: "native"` is legal only with
  `surface: "desktop"` and marks the criterion as needing native observation in Check.
  `web`, `tui` and `desktop` make the QA receipt
  mandatory on schemaVersion 2+ plans with a final gate; otherwise the value is a
  classification. See [compatibility](#compatibility) before opening these
  fields with an old build. `id` is auto-assigned and `status` is derived. `expectedEvidence` has no
  CLI flag on `add-criterion` — it stays `""` unless set via a steering batch op or a
  hand edit — so do not plan on passing it. `capturedEvidence` is written by
  `meet-criterion --evidence`. A criterion only reaches `met` when `capturedEvidence`
  is non-empty (fresh proof, not memory).
- `host` — `GoalplanHostLink { armed, armedAt, source: freeze|none }`. `armed` is provenance,
  intended to read true only after a freeze-boundary arm (the MAIN session created a host goal).
  No shipped CLI flips it automatically and codexclaw never writes the goal DB itself; treat it
  as the slot that records that boundary, not an auto-managed flag.

### CLI surface

Inside Codex omit `--session`: the command verifies this session and creates its state. In a
plain terminal pass `--session <id>`.

- `cxc loop init --objective <text> [--session <id>] [--criterion <text>]... [--supersede <reason>] [--schema-version 1] [--cwd <path>]` —
  creates the local artifact and binds it to the session when a session id is
  supplied; it never writes the host goal DB. Repeat `--criterion` once per
  criterion to register them at init.
  It refuses while a cycle is open or the bound plan is unfinished. Continue that plan. Only
  when the user gives it up, run it at IDLE with `--supersede "<reason>"`: the old plan stays on
  disk, its ledger records the reason, and the output names it. An Interview may bind its first
  plan before I>P. `--schema-version 2` and later are refused, because they need a final review
  gate that no command records. A bound plan that already declares one cannot finish either, so
  supersede it.
- `cxc loop show (--slug <slug> | --objective <text> | --session <id>) [--cwd <path>]` — renders the current plan summary.
- `cxc loop validate (--slug <slug> | --objective <text> | --session <id>) [--cwd <path>]` — runs the E8 quality gate; it FAILS
  unless the plan is complete and every `met` criterion carries `capturedEvidence`.
- `cxc loop steer [--session <id>] --batch-json <path-or-json> [--cwd <path>]`
- `cxc loop add-criterion [--session <id>] --criterion <text> [--surface logic|web|tui|desktop] [--presented native] [--cwd <path>]` —
  registers a criterion whose scenario is the `--criterion` text. There is no `--id`:
  ids are assigned as `c-1`, `c-2`, ... (max existing `c-N` + 1, in registration
  order). A duplicate scenario text is rejected. `--presented native` requires `--surface desktop`.
- `cxc loop add-work-phase [--session <id>] --id <id> --title <text> [--depends-on <id>]... [--criterion <criterion-id>]... [--cwd <path>]`
- `cxc loop ready (--slug <slug> | --objective <text> | --session <id>) [--json] [--cwd <path>]`
- `cxc loop add-task [--session <id>] --work-phase <id> --id <id> --title <text> [--depends-on <task-id>]... [--cwd <path>]`
- `cxc loop complete-task [--session <id>] --work-phase <id> --id <id> --outcome <text> [--cwd <path>]`
- `cxc loop ask [--session <id>] --id <id> --question <text> [--recommendation <text>] [--option <text>]... [--work-phase <id>]... [--criterion <criterion-id>]... [--cwd <path>]` — record a question after sending it through the host. It never sends a message. Name each dependent phase; `--criterion` (needs `--work-phase`) adds those criteria to each named phase's `criteriaIds`.
- `cxc loop link-criterion [--session <id>] --work-phase <id> --criterion <criterion-id>... [--cwd <path>]` — add existing criteria to a pending or in-progress phase's `criteriaIds`. `add-work-phase --criterion` and the steering `add-work-phase` op's `criteriaIds` do the same when the phase is created.
- `cxc loop decide [--session <id>] --id <id> --answer <text> [--cwd <path>]` — record the user reply. This changes only the decision record; phase status and blockedReason stay as they were.
- `cxc loop cycle-work-phase [--session <id>] --work-phase <id> [--cwd <path>]` — only when `loop status` shows the work-phase of a cycle opened by an older version as unknown. Ask the user which one it is, then record the answer. It never replaces a recorded one.
- `cxc loop pr-record [--session <id>] --pr <url|number> [--cwd <path>]` — record a merged or green PR for the B>C source check. It does not count towards completion ([runtime lifecycle](runtime-lifecycle.md#completion-gate-goal-complete-gate-01-shipped)).
- `cxc loop status [--session <id>] [--cwd <path>]` — read-only card: phase, active work-phase, unmet criteria, open questions and the next command.
- `cxc loop finish [--session <id>] [--cwd <path>]` — prints one `LOOP DONE` line when the loop is complete, otherwise exits 1 with the reasons.
- `cxc loop meet-criterion [--session <id>] --id <id> --evidence <text> [--cwd <path>]` — `--id` takes
  a generated `c-N` id; read it from `cxc loop show` or the goalplan file.
- `cxc goalplan *` — deprecated alias for the same behavior during migration.

The parser rejects unknown flags, stray positionals, missing values, and flags belonging to another verb before dispatch. Every value flag also accepts `--flag=value`, which is the way to pass a value that starts with `--`.

`ready --json` includes `openDecisions` and `awaitingDecisions` when the plan has a decisions field; `show` displays each open question and its waiting phases. At IDLE, `loop status` says to wait for the user when every remaining phase and unmet criterion waits on an open user decision. The goal remains active, so follow [Waiting on the user](runtime-lifecycle.md#waiting-on-the-user). An unmet criterion waits only when a waiting phase lists it in `criteriaIds`. When every phase waits but a criterion is unlisted, `loop status` prints the `link-criterion` command for it; link it only if the criterion truly waits on that answer.

Repeat `--depends-on` once per prerequisite; comma-separated values are one id. Existing dependencies are
not edited after creation. `complete-task` and `meet-criterion` require non-empty proof text.

Ledger events are `created`, `workphase_started`, `workphase_done`, `task_done`, `criterion_met`,
`dependency_registered`, and `host_armed`. `dependency_registered` records only accepted definitions.

### Goal state

The host owns goal state in `goals_1.sqlite`; codexclaw reads it read-only to decide
HITL vs HOTL. A goalplan records work phases, criteria, evidence, and assumptions; it
is not another goal database.

## Compatibility

Builds older than 0.2.37 drop `desktop` on read and erase it on their next write;
builds older than 0.2.38 do the same to `presented`. Do not let an incompatible
build rewrite a plan carrying these fields.

## HOTL resource bounds

Record tool/credential and write scope in each HOTL P-phase loop-spec. Record
only the user's stated token/cost and wall-clock bounds, or
`none stated; host limits apply`; never invent a budget. Follow
[plan output](../../pabcd/references/plan-output.md) and the live host goal-tool
contract. For C4 work, missing unattended tool/credential or write scope is an
ESCALATE-class omission: ask before starting or continuing that work. Hitting a
stated user or host resource bound is `BUDGET_EXHAUSTED`, not `DONE`.
