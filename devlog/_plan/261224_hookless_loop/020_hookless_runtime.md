# 020 Hookless runtime (wp2)

After this phase the loop runs correctly when no codexclaw hook fires. Session identity comes from Codex itself, the
phase commands create their own state, one command says what to do next, and one command says whether the work is done.

Implements D3, D4, D5 and the accepted items A1, A2, A3, A5, A6, A7, A8, A11 of
[002](002_architect_consultation.md). Read against e8ce9d2f. No product code was run or changed for this document.

Paths without a prefix are relative to `plugins/codexclaw/components/pabcd-state/`. Skill paths are relative to
`plugins/codexclaw/`.

## Two parts, two commits

`src/hook.ts` still needs the old state fields while it exists, so the work is split by compile dependency.

| Part | Runs in | Content |
|---|---|---|
| 1 | wp2 | New CLI behaviour. No CLI gate reads hook-written data any more. Skill text. |
| 2 | wp3, same commit that deletes `src/hook.ts` | Delete the writers, their tests and the inert state fields. The list is at the end of this document. |

Hooks stay registered during wp2. The old `update_goal` hook in `src/goal-gate.ts` is left untouched until wp3, so
between the two commits it can still refuse a goal that `cxc loop finish` accepts. The branch is not released in between.

## Inventory: what only a hook writes

"CLI reader" means code reached from a `cxc` verb.

| Data | Writer today | CLI reader today | Decision |
|---|---|---|---|
| Session state file | `handleSessionStart` → `ensureState`, `src/hook.ts:470` | every verb. `orchestrate` refuses an unknown id, `src/orchestrate-cli.ts:546` | Replace: verbs create it (A1) |
| Session id shown to the agent | SessionStart text, `cxc-ops/src/map-affordance.ts:115` | `--session` on every verb | Replace: `CODEX_THREAD_ID` |
| Interview questions and answers in `interviews/<id>.jsonl` | `captureInterviewAnswers`, `src/interview-ledger.ts:302`, called at `src/hook.ts:1848` | I>P gate, `src/orchestrate-cli.ts:631`, and `scan record --derive`, `src/scan-cli.ts:240` | Replace: `scan record --asked/--answer` (A6) |
| `reviewRounds[].lane.verdict` | `src/review-observer.ts:147` | A>B, `validateReviewBinding`, `src/orchestrate-cli.ts:50` | Remove (A7) |
| `unverifiedSubagents`, `unverifiedCorrupt` | `src/subagent-evidence.ts:295` | `evidence resolve`. The completion guard at `src/goal-gate.ts:247` | Remove (A8) |
| `evidence-attempts/`, `evidence-unrecordable/` | `src/subagent-evidence.ts:240`, `:362` | same guard, `src/goal-gate.ts:254`, `:277` | Remove (A8) |
| `stopBlock*`, `stopMetricCursor` | `bumpStopCounter`, `src/hook.ts:1378` | none, the CLI only resets them | Remove (A11) |
| `injectedTurns` | `src/hook.ts` | none | Remove (A11) |
| `lastInjectedPhase`, `orchestrationActive` | hook and CLI | none outside hook handlers. The phase alone carries the same fact | Remove (A11) |
| `loopArmSeen`, `idleEditNudges` | `src/hook.ts`, `src/idle-edit.ts:95` | none | Remove (A11) |
| `memoryWriteRequested`, `memoryWriteTurn` | `src/hook.ts` | none | Remove (A11) |
| `memoryWriteGrant` | `src/memory-cli.ts:82` | read only by the hook gate, `src/memory-write-gate.ts:262` | Remove with `memory allow-write` (A11) |
| Render observation ledger | `src/render-observations.ts` through PostToolUse | none. `resetRenderLedger` clears it at `src/orchestrate-cli.ts:657` and `:1139` | Remove. C-RENDER-GROUNDING-01 stays as skill text |
| `friction.jsonl`, edit-shape log | PostToolUse | none | Remove |

`planEpoch` is written by the CLI, but only review rounds read it. It goes with them. `planUnit` stays, because
`capturePlanEntry` uses it at A>B (`src/orchestrate-cli.ts:1086`).

## 1. Session identity and state creation (D3, A1)

### NEW `src/session-resolve.ts`

As built, `inspectState` and `bindNativeSession` live here and `session-cli.ts` imports them, which avoids an import
cycle. `src/cwd-flag.ts` holds `withCwd` and the path quoting, because `check-gate.ts` and `receipt-cli.ts` need them too.

```ts
import { resolveNativeThread } from "./session-binding.ts";
import { bindNativeSession, inspectState } from "./session-cli.ts";
import { isCanonicalSessionId } from "./state.ts";

export type SessionResolution =
  | { ok: true; sessionId: string | null }
  | { ok: false; error: string };

/** null means "plain terminal, no --session": the verb keeps its own rule. */
export function resolveMutationSession(input: {
  cwd: string;            // --cwd when given, else the invoking directory
  cwdGiven: boolean;
  invokedFrom: string;
  explicit?: string;
  env: NodeJS.ProcessEnv;
}): SessionResolution {
  const { cwd, cwdGiven, invokedFrom, explicit, env } = input;
  const native = env.CODEX_THREAD_ID;
  if (explicit !== undefined) {
    if (!isCanonicalSessionId(explicit)) {
      return { ok: false, error: `--session ${JSON.stringify(explicit)} is not a canonical session id. Nothing was written.` };
    }
    if (native !== undefined && explicit !== native) {
      return { ok: false, error: `--session ${explicit} is not this Codex session (${native}). Omit --session. Nothing was written.` };
    }
  }
  if (native === undefined) {
    if (explicit === undefined) return { ok: true, sessionId: null };
    const state = inspectState(cwd, explicit);
    return state.ok ? { ok: true, sessionId: explicit } : state;
  }
  // Always verified: database row, not archived, root source.
  const thread = resolveNativeThread(env);
  if (!thread.ok) return thread;
  const here = inspectState(cwd, thread.sessionId);
  if (!here.ok) return here;
  const isNative = sameDirectory(cwd, thread.cwd);
  if (here.hasWork && (isNative || cwdGiven)) return { ok: true, sessionId: thread.sessionId };

  const copies = findWork({ cwd, sessionId: thread.sessionId, roots: [invokedFrom, thread.cwd] });
  if (copies.length > 0) return { ok: false, error: describeCopies(copies) };
  if (!isNative) return { ok: false, error: wrongDirectory(thread.cwd) };
  const bound = bindNativeSession(cwd, env);
  return bound.ok ? { ok: true, sessionId: bound.sessionId } : bound;
}
```

### Existing state in another directory

Before this change, state could be written in a directory that is not the native one, for example a linked worktree. Creating a blank IDLE file in
the native directory would then hide a bound plan at an open phase. The resolver therefore looks first.

**What counts as work.** `inspectState` also returns `hasWork`: the phase is not IDLE, or a plan is bound, or an interview or D recovery marker exists. A
blank IDLE file is not work. This matters because the SessionStart hook has already left a blank file in the native directory of many sessions.

**Where `findWork` looks.** The target, the invoking directory, the native directory, the Git worktrees of the target and native directories
(`git worktree list --porcelain`), and the roots of `siblingRoots` (`src/orchestrate-cli.ts:1157`, moved to this file). It passes them to
`findForeignSessionCopies` (`src/state.ts:354`), drops duplicates by real path, and keeps copies with work. An unreadable copy counts as work. The
search runs only when the target has no usable work, so a running loop does not pay for it.

| Target directory | Work elsewhere | Result |
|---|---|---|
| has work, native | any | used |
| has work, not native, `--cwd` given | any | used |
| has work, not native, no `--cwd` | any | refused, names the target |
| no work | yes | refused, names every copy, nothing created |
| no work, native | none found | IDLE created |
| no work, not native | none found | refused, names the native directory |

The refusal:

```text
this session already has work in "/w/feature" (phase B, plan hookless-loop). Nothing was written. Continue there: add --cwd "/w/feature" to the command.
```

**The one recovery path is `--cwd <that directory>`.** The state, its goalplan and its receipts stay together and are used in place. Nothing is
copied or moved, so an open phase keeps its B baseline and check epoch. The session is still verified. Only the rule "the directory must be the
native one" gives way, and only when that directory already holds this session's work.

`session bind` and `session source` use the same search before they create state. These two verbs have no `--cwd`, so their refusal says to run the command from the named directory instead. `session current` stays read-only.

**Limit.** A copy in a directory outside the searched roots is not found, and a blank IDLE file is created. Passing its `--cwd` still works afterwards.

The same file holds `withSessionArg(kind, argv, cwd, env)`. It returns argv with `--session <id>` added, so none of the
existing verb parsers change their session handling.

- It looks only at tokens before a bare `--` and inserts there, so `receipt test -- npm test --session x` is not misread.
- It accepts `--session x`, `--session=x`, and `-s x` for `metric` and `divergence`.
- It applies `--cwd` before checking identity and passes the invoking directory along.
- For reads without an explicit id it verifies the thread and runs the same search. `loop status` reports a copy in its card, other reads refuse with the text above.
- `--help` and unknown verbs pass through untouched.

| Kind | Writes: verify, refuse mismatch, create state | Reads: fill in the id, create nothing |
|---|---|---|
| `orchestrate` | `i p a b c d reset` | `status` calls the same read resolver itself, so that `--json` errors stay JSON |
| `loop`, `goalplan` | `init steer add-criterion add-work-phase add-task complete-task meet-criterion ask decide link-criterion pr-record finish` | `show validate ready status`, only without `--slug` or `--objective` |
| `scan` | `record` | none |
| `receipt` | `test` | none |
| `metric` | `record ingest kind` | `show` |
| `divergence` | `mode on`, `mode off`, `candidate add` | `mode`, `candidate list` |

`orchestrate status` checks the file with `inspectState`. A damaged file is an error with exit 1, and so is work that exists
only in another directory. Before, it was shown as a clean IDLE.

`finish` writes nothing. It is in the write column because it certifies work, so it must not run against another session.
A read with an explicit id may still inspect another session.

`evidence`, `review-round` and `memory allow-write` are absent because they are retired. `freeze` has no verb
word. It resolves like a write, and `freeze --dry-run` applies the same identity checks without creating state. A plain
terminal has to name a session, so the former `default` fallback is gone.

### MODIFY `src/session-cli.ts`

- Export `inspectState` (`:13`) and add `hasWork` to its result.
- Extract `:76-92` into `bindNativeSession(cwd, env)`: resolve native identity, inspect, `ensureState`, inspect again. `ensureState` never replaces a file.
  `session bind` calls it. Its output does not change except for the next item.
- `session source` also creates missing state. Replace the refusal at `:96` by calling `bindNativeSession` for
  `command !== "current"`.
- Remove `hooksVerified` from the output (`:66`, `:114`).

### MODIFY `src/session-binding.ts`

Split `resolveNativeSession` (`:41`). NEW `resolveNativeThread(env)` does everything except the directory comparison at `:94-100` and returns the
native directory. `resolveNativeSession` calls it and then compares, so its callers see no change.

The error names the right directory, because the common case is an agent standing in a linked worktree.

```ts
// before
error: "Working directory does not match the native session. Run from its exact directory."
// after
error: `Working directory does not match the native session. Run from ${JSON.stringify(row.cwd)} or pass --cwd ${JSON.stringify(row.cwd)}.`
```

### MODIFY `src/cli.ts`

Before the first verb branch (`:123`):

```ts
let argv = process.argv.slice(3);
if (kind !== undefined && kind !== "hook") {
  const { withSessionArg } = await import("./session-resolve.ts");
  const bound = withSessionArg(kind, argv, process.cwd(), process.env);
  if (!bound.ok) {
    process.stderr.write(`${kind}: ${bound.error}\n`);
    process.exit(1);
  }
  argv = bound.argv;
}
```

The `orchestrate`, `metric`, `loop`, `divergence`, `receipt` and `scan` branches use `argv` in place of
`process.argv.slice(3)`. The `metric` branch tests `argv[0]`. The import is dynamic, so hooks do not pay for it.

### MODIFY other files

- `src/metric-cli.ts`: accept `--cwd` (add it to `flagsWithValues` at `:42` and read it at `:92`), so the `--cwd` advice works.
- `src/orchestrate-cli.ts:529-551`: keep both refusals as the guard for direct callers. Drop "from the SessionStart context
  line" from the first. The second now says "run the command from the session's directory".
- `src/orchestrate-cli.ts:506`: the text becomes `session state is missing in this cwd; the first phase or loop command creates it`.
  The words `state is missing` must stay, `scripts/platform-smoke.mjs:101` matches them.
- `renderOrchestrateHelp` (`:181`), the loop, receipt, scan, metric and divergence help, and the help in
  `plugins/codexclaw/bin/cxc.mjs:106` and `bin/codexclaw.mjs:308`: `--session` becomes optional inside Codex and required in a plain terminal.

### Behaviour that changes on purpose

| Situation | Before | After |
|---|---|---|
| `--session cli` inside Codex | created a separate state | refused, `cli` is for plain terminals |
| Subagent passes the parent id | accepted | refused, its own `CODEX_THREAD_ID` differs |
| Subagent omits `--session` | refused, id required | refused, a subagent source cannot bind |
| Corrupt state file | read as clean IDLE and could be overwritten | refused, bytes kept |
| Work exists in a directory that is not the native one | used when the command ran there, invisible otherwise | used with `--cwd`, otherwise refused with that directory named |
| Plain terminal without `CODEX_THREAD_ID` | explicit id required, `loop init` may stay unbound | same |

## 2. `cxc loop finish` (D4, A2)

### NEW `src/completion.ts`

```ts
export type Completion =
  | { ok: true; slug: string; phases: string; criteria: string }
  | { ok: false; reasons: string[] };

export function evaluateCompletion(cwd: string, sessionId: string): Completion {
  const no = (...reasons: string[]): Completion => ({ ok: false, reasons });
  try {
    const { state, unreadable } = readStateStrict(cwd, sessionId);
    if (unreadable) return no("session state is unreadable; restore it");
    if (!state.slug) return no("no goalplan is bound to this session; run cxc loop init");
    const plan = readGoalplanDetailed(cwd, state.slug).plan;
    if (!plan) return no(`the bound goalplan '${state.slug}' is missing or malformed; restore it`);
    if (plan.workPhases.length === 0 && plan.criteria.length === 0) {
      return no("the bound goalplan is empty; register work-phases and criteria");
    }
    resolveSessionSource(cwd, sessionId);

    const reasons: string[] = [];
    if (state.dcloseRecovery) reasons.push("a D close is unfinished; run the same D command again");
    else if (state.phase !== "IDLE") reasons.push(`a cycle is open at phase ${state.phase}; close it through D`);
    reasons.push(...validateGoalplan(plan, validationContext(cwd, sessionId)).reasons);
    if (reasons.length > 0) return no(...reasons);

    const live = plan.workPhases.filter((wp) => wp.status !== "superseded");
    return { ok: true, slug: state.slug, phases: `${live.length}/${live.length}`,
      criteria: `${plan.criteria.length}/${plan.criteria.length}` };
  } catch (err) {
    return no(`completion could not be evaluated: ${err instanceof Error ? err.message : String(err)}`);
  }
}
```

`validationContext` is the object now built at `src/goalplan-cli.ts:919-924`. Move it to `completion.ts` and use it from both places.

`validateGoalplan` already refuses an unfinished live phase, an open criterion, a met criterion without evidence, and broken references
(`src/goalplan.ts:1761`).

**A PR record is not read here.** One merged PR says nothing about later work-phases. The record keeps one use, the source-delta check at B>C
(`src/orchestrate-cli.ts:720-723`), where it shows that the change of this B already landed. To finish, each phase still closes through D and each
criterion is met with evidence, which may be the PR URL.

Differences from `applyGoalCompleteGuard` (`src/goal-gate.ts:212`):

| Case | Old hook | `evaluateCompletion` |
|---|---|---|
| No bound plan | allowed | refused |
| Unexpected error | allowed | refused |
| PR record with an open phase, unfinished work-phase or open criterion | accepted | refused |
| PR record with an empty plan | accepted | refused |
| Phase I still open | allowed | refused |
| Worker evidence markers | refused | not read (A8) |
| PABCD switched off in config | plan check skipped | plan checked |
| No live work-phase, or no criterion | accepted when nothing was open | refused |
| Schema 2 or later without an approved final gate | refused with the gate reason | refused, says that no command can record the gate and to supersede the plan |

### Starting a plan

`loop init` with a session refuses while a cycle is open, while a D close is unfinished, or while `evaluateCompletion` does not
accept the bound plan. Rebinding there would drop the open work without a trace. One escape exists, `--supersede "<reason>"`. It
needs phase IDLE, leaves the old plan file as it is, appends `plan_superseded` with the reason and the new slug to the old
plan's ledger before it creates the new plan, and prints `superseded: <old slug>`. It is refused when there is nothing unfinished to supersede.

Phase I with no bound plan may run `loop init`, because an Interview comes before its first plan.

`--schema-version 2` and later are refused. They need an approved final review gate, and no command records one.

### MODIFY `src/goalplan-cli.ts`

Add `finish` and `status` to `GoalplanVerb` (`:59`), `VERBS` (`:136`), `VERB_RULES` (`:165`, only `--session` and `--cwd` allowed),
the unknown-verb text (`:195`) and the help. Rewrite the `pr-record` help (`:784-788`) and the result line in `src/pr-record.ts:233`, which call it a
completion record. New text: "recorded; B>C accepts an unchanged source for this B". Dispatch both in `runGoalplanCliInner` (`:808`) before `resolveSlug`. Without a
session, both print `loop <verb>: --session <id> is required outside a Codex session` and exit 1.

Success, exit 0, exactly one line:

```text
LOOP DONE session=<id> slug=<slug> phases=2/2 criteria=7/7
```

Failure, exit 1. No line starts with `LOOP DONE`:

```text
LOOP NOT DONE session=<id>
  - a cycle is open at phase C; close it through D
  - 1 work phase(s) not done: wp2
next: cxc loop status
```

The command does not read or write the host goal, so it cannot wait on `update_goal` while `update_goal` waits on it.

## 3. `cxc loop status` (D5, A3)

### NEW `src/recovery-card.ts`

`recoveryCard({ cwd, cwdFlag, sessionId, roots }): { code: number; output: string }` is read-only. It starts with `inspectState`, so a missing file and a
corrupt file are reported as different things.

Normal output:

```text
LOOP STATUS session=<id> slug=<slug>
phase: B (Build)
work-phase: wp2 (Hookless runtime)
unmet: 2 of 7: c-3 (finish refuses an open cycle); c-5 (status after compaction)
next: cxc orchestrate C --attest '{"from":"B","to":"C","did":"implementation completed and verifier reviewed it","workPhaseId":"wp2"}'
```

Rules for the fixed lines:

- `work-phase` uses the cycle's recorded work-phase in P to C, and `effectiveActiveWorkPhaseId` at IDLE, or `none`.
- `unmet` lists at most five criteria, each scenario cut at 80 characters, then `+N more`. With none open it prints `unmet: none of 7`.

Optional lines, between `unmet` and `next`, printed only when true:

| Line | When |
|---|---|
| `open tasks: t1 (title); t2 (title)` | the active work-phase has open tasks, at most five |
| `waiting on you: d-1 (question)` | the plan has open decisions |
| `plateau: score 7 -> 7; re-plan with at least two different approaches` | `readObjectiveKind` is `maximize` and `checkObjectivePlateau` is flat |
| `problem: <reason>` | corrupt state, missing or malformed plan, broken references, dependency deadlock |

The `next` line, first match wins:

| State | `next` | Exit |
|---|---|---|
| State file corrupt | `restore <path>; do not reset it` | 1 |
| No work here, work in another directory | `problem` carries the text from section 1, `next` is `cxc loop status --cwd "<that directory>"` | 1 |
| No state, or IDLE with no plan bound | `cxc loop init --objective "<goal objective>"` | 0 |
| Plan missing or malformed | `restore <plan path>` | 1 |
| Plan references broken | `repair <plan path>, then cxc loop validate` | 1 |
| Bound source worktree deleted | `problem` says so, `next` is the `git worktree add` command that recreates it with the same identity, then `cxc loop status` | 1 |
| Source binding lost or changed | what to restore, with `cxc session source` when the worktree still exists | 1 |
| D close half finished | the D command for `dcloseRecovery.closedWorkPhaseId` | 0 |
| Phase I | `finish the interview, then cxc orchestrate P` | 0 |
| Phase P, A, B, C, the cycle's work-phase awaits an open decision | the same wait line as at IDLE | 0 |
| Phase P, the preferred work-phase waits on a decision and another is runnable | `re-plan for wp2 (wp1 waits on d-1), then` the P>A command | 0 |
| Phase P, A, B | the next `orchestrate` command with its attest shape | 0 |
| Phase C | `cxc receipt test -- <check command>`, then the D command with the real receipt path | 0 |
| IDLE, schema 2 or later that cannot finish | `cxc loop init --objective "<goal objective>" --supersede "<reason>"` | 1 |
| IDLE, `evaluateCompletion` ok | `cxc loop finish` | 0 |
| IDLE, `remainingWorkAwaitsDecisions` | `wait for the user's reply, then cxc loop decide --id d-1 --answer "<reply>"` | 0 |
| IDLE, every phase waits but a criterion is unlinked | `cxc loop link-criterion --work-phase wp3 --criterion c-4`, or do that work | 0 |
| IDLE, plan empty | `cxc loop add-criterion ... and cxc loop add-work-phase ...` | 0 |
| IDLE, no live work-phase | `cxc loop add-work-phase ...` | 0 |
| IDLE, a phase is ready | `cxc orchestrate P` | 0 |
| IDLE, dependency deadlock | the deadlock reasons go to `problem`, `next` is `repair the plan` | 1 |
| IDLE, phases done but no criterion exists | `cxc loop add-criterion ...` | 0 |
| IDLE, phases done but criteria open | `cxc loop meet-criterion --id c-3 --evidence "<proof>", or add a work-phase` | 0 |

The card never mentions `update_goal`. It offers `loop finish` only when `evaluateCompletion` accepts, which needs IDLE, every live phase done and every
criterion met. The step after `LOOP DONE` is in the goal objective.

**`--cwd` is carried.** When the caller passed `--cwd`, every `cxc` command that is printed as advice repeats it. A shared helper `withCwd(command, cwdFlag)`
in `recovery-card.ts` adds it, before a bare `--` in `receipt test`, and quotes the path for the shell. The parsers of `loop`, `orchestrate` and `receipt` record the flag as
an optional `cwdFlag`. Places that print advice:

- the `next` line, and the `next` line of `LOOP NOT DONE`
- `renderMutationReceipt` and the "run cxc loop init first" refusals in `src/goalplan-cli.ts` (`:312`, `:326`, `:372`, `:414`, `:565`, `:622`)
- the refusals in `src/orchestrate-cli.ts` (`:384`, `:726`, `:883`) and `src/check-gate.ts` (`:35`, `:42`)

The Windows form writes the attest file under the `--cwd` directory, because `--attest-file` is resolved against it.

An unbound cycle in P to C prints `slug=none` and leaves `workPhaseId` and `testReceiptPath` out of the attest shape.

`STOP_NEXT_COMMAND` and `stopNextCommand` move here from `src/hook.ts:1404-1431`. `hook.ts` imports and re-exports `stopNextCommand` until wp3, so
existing test imports keep working. The card fills in the work-phase id and receipt path. On Windows it prints the existing
`--attest-file` form. **wp4 adds its research fields to this one table and to `renderOrchestrateHelp` and
`renderAttestShapeHint` (`src/orchestrate-cli.ts:181`, `:360`).**

There is no `--json` form. D5 asks for a short text card and nothing reads a machine form.

## 4. Orchestrate transitions

Transitions, attestation, source delta, receipts and D recovery keep their rules. Two hook-dependent pieces leave.

**The cycle's work-phase.** P>A stores it as `cycleWorkPhaseId`, and A, B and C keep it. Every later edge, the card and the D close
use the record. Deriving it from the plan on each edge let `loop ask` on the running work-phase move the cycle to the next one.
D refuses while the recorded work-phase waits on a decision. P, I and IDLE drop the record. State without it derives the
work-phase as before and stores it on the next edge, or before `loop ask` or `loop decide` changes the plan. The chat path in `src/hook.ts` does not write the record and goes in wp3.

**Review rounds (A7).** Delete from `src/orchestrate-cli.ts`:

- `validateReviewBinding` and its comment, `:31-93`
- the call at `:688-694`
- the stale-round sweep at `:1095-1135`
- the imports at `:123-124`

A>B is then decided by `validateAttest` alone. It already requires `auditOutput` and `auditVerdict`, needs `auditResidual` for
near-pass, and refuses a declared fail.

Delete `src/review-round-cli.ts` and its branch at `src/cli.ts:323-333`. Remove the verb from `bin/cxc.mjs:56,85` (plugin) and from
`bin/codexclaw.mjs:287,545-550` (repo root). Both must change together, `test/payload-bin.test.mjs:43` compares them.

`Goalplan.reviewRounds` and its reader in `src/goalplan.ts:649` stay. The schema 2 final gate reads that field (`:1933`), and old
plans must survive a rewrite.

**Path safety helpers.** `src/source-receipt.ts:20` needs `hasValidReceipt` and `hasSymlinkComponent`. Move them with their three private
helpers (`src/subagent-evidence.ts:85-90`, `:139-196`) to NEW `src/evidence-path.ts`. `subagent-evidence.ts` and `evidence-cli.ts`
import them from there until wp3. This is a move without behaviour change, and it lets wp3 delete `subagent-evidence.ts` whole.

**Lost: the chat command.** Typing `orchestrate P` in chat was handled by a hook, without attestation. After wp3 the agent runs the
CLI on the user's request and supplies the attestation. The user's I>P override becomes `"override":true` with
the reason in `did`, and the ledger row says `actor:"agent"`.

## 5. Native goal cooperation (A5)

Order of one loop:

```text
create_goal
  -> cxc loop init, criteria, work-phases
  -> each work-phase: P -> A -> B -> C -> D
  -> cxc loop finish prints LOOP DONE
  -> update_goal status complete
```

Codex starts the next goal turn when the thread is idle, and its continuation prompt points back to the objective. The loop
instructions therefore go into the objective, where compaction does not remove them. The skill tells the agent to append this text:

```text
Loop protocol:
- At the start of every goal turn and after compaction, run cxc loop status and follow its next line. If it prints --cwd, use that --cwd on every cxc command.
- Completion condition: cxc loop finish exits 0 and prints a line starting LOOP DONE. Do not call update_goal with status complete before that line appears.
- If status says to wait for the user, do not repeat the question or poll.
```

The block goes at the **end**. `deriveSlug` (`src/freeze.ts:60`) uses the first 48 characters of the objective, so a common opening would
give every loop the same slug and `loop init` would refuse the second one.

**Limit.** An agent can call `update_goal` without running `finish`. Nothing enforces the condition.

### Waiting on user decisions

The old Stop hook released the turn when all remaining work waited on the user. Codex continues an active goal regardless, so
silence would burn turns. The rules below follow the continuation prompt and `update_goal` handler in the local Codex checkout
d178ce1773 (`codex-rs/ext/goal/templates/goals/continuation.md`, `src/tool.rs:276`).

1. Ask through the host, record it with `cxc loop ask --work-phase <id> [--criterion <id>]`, and continue independent work.
2. When `loop status` says to wait, state the open question once and end the turn.
3. When the same wait holds for three consecutive goal turns, call `update_goal` with status `blocked`. Codex forbids it earlier.
   Use `paused` only when the user asks for a pause.
4. When the reply arrives, run `cxc loop decide`, then `cxc loop status`, and work in that turn. The agent cannot reactivate a blocked goal, so
   tell the user to resume it if automatic continuation is wanted.

The cost is up to three short turns per wait.

## 6. Recovery after compaction

`loop status` rebuilds the position from three durable sources: session state, goalplan and decisions. It needs nothing from the
transcript. The PostCompact handler only reset `lastInjectedPhase` (`src/hook.ts:1916`), which has no reader after wp3.

In a linked worktree the command runs from the native directory or with `--cwd <native directory>`. The error in section 1 prints it. If
the session's work lives in another directory, the card names that directory and the recovery path of section 1 applies.

## 7. Subagent evidence (A8)

The counters, tombstones and markers are retired without a runtime replacement. `evaluateCompletion` does not read them, so an old marker can no
longer block a finished loop.

What the skills require instead:

- The packet names the verifier command and an evidence file, and the child ends with `EVIDENCE_RECORDED: <path>`.
- The main agent opens that file, checks the changed files, and runs the decisive check itself through `cxc receipt test -- <command>`.
- The C>D `did` names the child's evidence path.

The receipt has no field for child evidence, and none is added. What it proves is that the main session ran a passing command
against the current source, which is stronger than a non-empty file written by the child.

## 8. Interview answers (A6)

Extend `cxc scan record`. A new verb would need the same session, dimension and round handling.

```text
cxc scan record --asked fmt="Which export format?" --answer fmt="CSV" --derive --map fmt=goal
```

### MODIFY `src/interview-ledger.ts`

```ts
export interface TypedQa { questionId: string; text: string }

const typedTurn = (text: string) => `cli-${createHash("sha256").update(text).digest("hex").slice(0, 12)}`;

/** Record questions and answers typed by the main session. Throws in state mode none. */
export function recordTypedQa(cwd: string, sessionId: string, asked: TypedQa[], answers: TypedQa[]): string | null {
  ensureDurableDir(cwd);
  const known = new Set(readQaEvents(cwd, sessionId)
    .filter((e) => e.event === "question_asked").map((e) => e.questionId));
  for (const q of asked) known.add(q.questionId);
  const orphan = answers.find((a) => !known.has(a.questionId));
  if (orphan) return `--answer ${orphan.questionId}: no such question; add --asked ${orphan.questionId}=<question text>`;
  const put = (event: InterviewQaKind, qa: TypedQa) => {
    const turnId = typedTurn(qa.text);
    const eventId = deriveEventId(turnId, qa.questionId, event);
    if (alreadyRecorded(cwd, sessionId, eventId)) return;
    appendEvent(cwd, { ts: new Date().toISOString(), sessionId, turnId, event, questionId: qa.questionId, eventId,
      ...(event === "question_asked" ? { question: qa.text } : { answers: [qa.text] }) });
  };
  asked.forEach((q) => put("question_asked", q));
  answers.forEach((a) => put("answer_recorded", a));
  return null;
}
```

The id comes from the text, so repeating a command adds nothing, while a corrected answer is a new row.

### MODIFY `src/scan-cli.ts`

- Add optional `asked` and `answers` to `ScanCliArgs` (`:46`). Parse both flags with `splitPair` (`:75`), repeatable, and refuse empty text.
- In `runScanCli` call `recordTypedQa` before `appendInterviewEvent` (`:325`). A returned string exits 1 with nothing written.
- Print one `eventId` per recorded answer. Assumption records cite it (`skills/interview/references/assumption-provenance.md`).
- Update the help and the `--dim max` message (`:151`), and the warning at `src/interview.ts:333`, to show the new flags.

### With `request_user_input_async`

That tool returns before the user answers and has no question ids. The agent picks a short id.

1. After the host accepts the question: `cxc scan record --asked fmt="..." --derive --map fmt=goal`. The question becomes an open gap, the dimension stays at
   `mid`, and I>P stays closed.
2. When the reply arrives as a later message: `cxc scan record --answer fmt="..." --derive --map fmt=goal`. The gap closes.

`deriveFromLedger` already handles both steps (`src/scan-cli.ts:254-270`). Synchronous `request_user_input` remains the first choice in an
Interview, because the next question often depends on the answer. Async is allowed when the synchronous tool is not exposed.

## 9. Skill edits

All in wp2. Edits describe the state after wp3.

### `skills/loop/SKILL.md` (4,359 bytes, budget 8,192)

| Line | Change |
|---|---|
| 23 | "HOTL entry, resumption or completion diagnosis" keeps its link and adds "`cxc loop status`, `cxc loop finish`" |
| 37 | Replace "Missing capability/binding is a preflight failure, never armed continuation" with "Codex continues the goal. codexclaw checks state only when a `cxc` command runs. A missing goal tool or failed session check is a preflight failure." |
| 38 | Replace "hooks neither choose nor advance phases" with "only `cxc orchestrate` moves a phase" |
| 39 | LOOP-CONTINUE-01: replace "after D or context loss, read the bound goalplan and ledger" with "at the start of each goal turn, after D and after compaction, run `cxc loop status` and follow its next line". Keep the rest. |
| 52 | Replace "the runtime-lifecycle completion gate (GOAL-COMPLETE-GATE-01)" with "a `LOOP DONE` line from `cxc loop finish` (GOAL-COMPLETE-GATE-01)". Replace "Compaction, wait timeout and Stop release" with "Compaction, a wait timeout and an ended turn". |

wp4 edits the same file for research. It starts from this text.

### `skills/loop/references/runtime-lifecycle.md`

- `:17-26`: add the order from section 5. Delete the sentence on prompt-time arming and GOAL-IDLE-CONTINUE-01.
- `:28-63`: replace the guard description with `cxc loop finish`. Say what it checks, that it refuses on error, and that `update_goal` is not blocked
  without it. Delete `evidence resolve` and the unrecordable marker. Rewrite the PR record rules: the record
  only lets B>C pass with an unchanged source, and never replaces a phase, a criterion or IDLE. It does not count towards completion. Replace "re-approve the hooks" and the "installed hooks" sentence with "update the plugin and open a new thread".
- `:71-75`: keep the link to waiting. Replace the Stop sentence with "the native goal starts a new turn when the thread is idle".
- `:77-106`: delete the Stop section and matrix. Add "Each goal turn" (status first) and "Waiting on the user" with the four rules of section 5.

The anchor `#completion-gate-goal-complete-gate-01-shipped` is linked from `durable-goalplan.md:30` and `:106`. Keep the heading text.

### `skills/loop/references/durable-goalplan.md`

- `:8-10`: "before relying on Stop-continuation" becomes "so that Codex continues the work". Add "Create the goal without `token_budget` unless the
  user asked for a budget", because the hook that refused a budget goes in wp3.
- `:12-24`: add the protocol block, state that it goes last and why, and drop `--session <id>` from the init command.
- `:70`: "activates the soft native observation advisory" becomes "marks the criterion as needing native observation in Check".
- `:87-108`: write `[--session <id>]` for every verb, and add `loop status` and `loop finish`.
- `:106`: `pr-record` records a merged or green PR for the B>C source check. Remove "completion record".
- `:113`: replace the Stop sentences with the wait rule and the `link-criterion` line that `loop status` prints.

### Other loop references

- `waiting.md:111-115`: delete the automation hook paragraph. Ownership is checked by reading `automation.toml`, as `:104` already says.
- `divergence-tiers.md:9-10` and `:86-87`: the plateau signal is the `plateau` line of `loop status`.
- `divergence-tiers.md:14`: the documented `divergence mode --session <id> on` does not work today, because `src/divergence-cli.ts:97` reads
  the word after `mode`. Correct it to `cxc divergence mode on --collapse P|D --reason <why>`.

### `skills/pabcd/`

| File | Change |
|---|---|
| `SKILL.md` | No runtime text depends on hooks. No edit. |
| `references/phase-control.md:5-7` | State lists phase, interview tracker and close recovery. Interview rows are written by `cxc scan record`. |
| `phase-control.md:11-39` | Delete the chat grammar and human path. Keep the Windows `--attest-file` advice. Say that a user request in chat is carried out by the agent through the CLI. |
| `phase-control.md:93-119` | Rewrite SESSION-IDENTITY-01: omit `--session` inside Codex, the CLI verifies `CODEX_THREAD_ID` and creates missing IDLE state, a different id is refused, `cli` is for plain terminals, from another directory pass `--cwd`, and when a refusal names a directory with existing work, continue with that `--cwd`. Delete the footer and `hooksVerified` sentences. Report the phase from the last command output. |
| `phase-control.md:130` | `session source` creates missing state itself |
| `references/phase-audit.md:7-9` | Replace the LEAN-REVIEW-01 paragraph with "the A>B attestation carries the reviewer's verdict; nothing else records it". Keep "dispatch reviewers where they help". |
| `phase-audit.md:33-38` | Delete the review-round and `review_signoff_unparsed` text |
| `references/delegation.md:24-28` | Replace the SubagentStop receipt rules with the three rules of section 7 |
| `references/dispatch-surfaces.md:117` | Drop the separate `session bind` step |

The rest of `delegation.md` (dispatch card, spawn hook) and `dispatch-surfaces.md:108,121` belong to wp3 under A9.

### Interview and async questions

- `skills/interview/SKILL.md:13,17-20,42,55`: no SessionStart binding. Sync first, async allowed as in section 8. Record each round with `scan record`.
- `skills/interview/references/runtime-status.md:5-16,31-37`: explicit recording replaces capture and reinjection. "Do not run an Interview during
  an active goal" becomes an instruction without enforcement.
- `ledger-grounding.md:9-16`, `readiness-closeout.md:22-23,32-33,47-48`, `assumption-provenance.md` (source and status items): same change.
- `skills/dev/references/async-questions.md:10-13`: delete the SessionStart and PostCompact sentences. `:56`: "otherwise Stop keeps the goal running" becomes
  "otherwise `loop status` keeps naming other work". `:71` and `:81-86`: point to section 8's two commands.

### Outside this phase

Consumers for wp6: `structure/20_pabcd_dispatch_doctrine.md:132-141`, `docs-site/.../reference/commands.md`, `reference/hooks.md`,
`guides/pabcd.md`, `concepts/state-model.md`, the three READMEs. Consumers for wp3: `skills/qa/references/evidence-contract.md:35-41`,
`skills/qa/references/scope-and-binding.md:20-23`, `skills/skill-hub/references/catalog.md:15`.

## 10. Tests

Subprocess tests inherit `CODEX_THREAD_ID` when an agent runs them, and would now be refused. Delete it in `withoutStateEnv`
(`scripts/test.mjs:69`) and in `runCli` (`scripts/platform-smoke.mjs:34`). Running one file directly with `node --test` inside Codex needs
the variable cleared by hand.

| File | Change |
|---|---|
| NEW `test/session-resolve.test.ts` | fixture from `test/session-status.test.ts:15`. Rows 1 to 7 below, plus insertion before `--`, `--session=x`, `--help` writes nothing |
| NEW `test/completion.test.ts` | one test per row of the comparison table in section 2, **one PR recorded while two later phases and one criterion are open** (refused at IDLE and at B, accepted only after they close), an injected read error, output has no `LOOP DONE` line on failure |
| NEW `test/recovery-card.test.ts` | one test per `next` row, caps at five entries, directory bytes unchanged after the call, no output contains `update_goal`, every printed `cxc` command contains the supplied `--cwd` |
| NEW `test/session-recovery.test.ts` | the phase B scenario below, a blank native file, an unreadable copy, two copies with work, `session bind` with a copy elsewhere |
| `test/pr-record.test.ts` | result text. The B>C test (`:166`) stays. The two gate tests stay until wp3, because `goal-gate.ts` does |
| `test/scan-cli.test.ts`, `test/interview-readiness.test.ts` | `askAndAnswer` uses the new flags. Add ask-only, late answer, orphan answer, repeat, corrected answer, mode none |
| `test/session-binding.test.ts` | no `hooksVerified`, the mismatch error names the directory, `session source` creates state |
| `test/session-status.test.ts:99` | drop the `hooksVerified` assertion |
| `test/crlf-inputs.test.ts` | delete the review-round section (`:79` to the end of the test at `:124`), the import at `:20` and the imports only it used (`writeState`, `defaultState`, `buildGoalplan`, `writeGoalplan`). The patch and ledger cases stay until wp3 |
| `test/state-root.test.ts:16`, `test/subagent-evidence.test.ts:18` | import `hasValidReceipt` from `../src/evidence-path.ts` |
| `test/goalplan-public-surface.test.ts:495` | the unknown-verb text ends with `pr-record|finish|status` |
| `plugins/codexclaw/test/hook-e2e.test.mjs:444` | the padded id is now refused with `not a canonical session id` |
| `test/help-verbs.test.ts` | drop the `review-round` import and tests (`:83`, `:93`), add `loop finish` and `loop status` to the usage check |
| `test/reviewer-producer-contract.test.ts:48` | delete that test and its import |
| `test/orchestrate-cli.test.ts` | replace the stale-round housekeeping test (`:2603`) with "A>B advances on the attest when an old plan still holds a failed round" |
| DELETE `test/review-binding.test.ts`, `test/review-deadlock.test.ts` | they open rounds through the removed CLI. Port "A>B advances on the attest" (`:281`) first |
| NEW `plugins/codexclaw/test/hookless-loop.test.mjs` | full loop through `bin/cxc.mjs` in a git fixture with a native database row and no hook call: init, add, P to D, finish |

The last test is the proof for this phase. It must contain no `hook` invocation and no `--session`.

**Phase B recovery scenario.** Native directory N and linked worktree X. X holds this session at phase B with a bound plan. N holds nothing, then in a
second run a blank IDLE file.

1. From N, `cxc orchestrate C` exits 1 and names X. N is unchanged and X is byte-identical.
2. From N, `cxc loop status` exits 1 with `next: cxc loop status --cwd "X"`.
3. `cxc loop status --cwd X` shows phase B, the work-phase, and a C command that contains `--cwd`.
4. After a source change in X, that command is accepted. The printed receipt and D commands follow, then `cxc loop finish --cwd X` prints `LOOP DONE`.

Commands:

```text
npm run build
npm test
npm run gate
node plugins/codexclaw/scripts/check-prompt-architecture.mjs
npm run smoke
```

`dist/` is committed but also listed in `.gitignore:2`. Existing files are tracked and stage normally. New ones are skipped silently, so this phase must
run `git add -f` on `session-resolve.js`, `completion.js`, `recovery-card.js` and `evidence-path.js` in `plugins/codexclaw/components/pabcd-state/dist/`, and stage the
deletion of `review-round-cli.js`. Check with `git ls-files --error-unmatch <file>`. An untracked file would break the shipped CLI while local tests pass.

### Does wp2 end green on its own?

Checked by searching every import and assertion that touches a removed export or changed text. The suite was not run, because no code exists yet.

- `review-round-cli.ts` has five test importers: `crlf-inputs`, `help-verbs`, `reviewer-producer-contract`, `review-binding`, `review-deadlock` (none
  outside `pabcd-state/test`). All are in the table. Its only source importers are `orchestrate-cli.ts` and `cli.ts`.
- `review-observer.ts` and `review-round.ts` still compile, because the observer imports only the second. `test/review-round.test.ts` stays.
- The observer has no test between wp2 and wp3. It can only write a verdict that nothing reads.
- State fields, `goal-gate.ts`, hook capture and hook JSON files are unchanged, so their tests and the hook counts stay valid.
- `state is missing` is also matched by `test/payload-bin.test.mjs:85` and `.github/workflows/packed-install.yml:78`. The new text keeps it.
- The README badge may not claim more tests than run. If the total falls below the published number, run
  `node plugins/codexclaw/scripts/inventory.mjs --write --tests <N>` in this phase. wp6 repeats it with the final number.

wp2 is finished only when `npm run build`, `npm test` and `npm run gate` all exit 0 on its own commit.

## 11. Acceptance

| # | Claim | Trigger | Observed |
|---|---|---|---|
| 1 | State is created on first use | `cxc orchestrate P` in a fresh native fixture | exit 0, `sessions/<id>.json` at P |
| 2 | A different id is refused | `--session <other>` | exit 1, both state files byte-identical |
| 3 | A subagent cannot act as the parent | child database row, with and without the parent id | exit 1 twice, parent file unchanged |
| 4 | Corrupt state survives | truncated JSON, then `orchestrate P` | exit 1, bytes unchanged |
| 5 | Wrong directory gives the fix | run from a sibling directory, then repeat with the printed `--cwd` | exit 1 with the path, then exit 0 |
| 5a | A matching explicit id is still verified | archived database row, or a subagent source, with state present | exit 1, bytes unchanged |
| 5b | Existing work is never hidden | phase B scenario, steps 1 and 2 | exit 1 naming X, no blank state created |
| 5c | Existing work stays usable | phase B scenario, steps 3 and 4 | loop closes in X with `LOOP DONE` |
| 5d | `--cwd` is carried | every `next` row with `--cwd` supplied, including a path with a space | the printed command runs as printed |
| 6 | No latest-file fallback for writes | newer foreign state present, session omitted | the foreign file is unchanged |
| 7 | Plain terminal is unchanged | no `CODEX_THREAD_ID`, `--session cli` | exit 0 |
| 8 | Finish needs a plan | fresh session, `loop finish` | exit 1, `no goalplan is bound` |
| 9 | Finish refuses open work | phase C, then one open criterion | exit 1, each reason named |
| 10 | Finish refuses on error | the bound source worktree was removed | exit 1, `could not be evaluated` |
| 11 | A PR record does not finish a loop | PR recorded in wp1, wp2 and wp3 open | `loop finish` exits 1 and names both, `loop status` prints `cxc orchestrate P` |
| 12 | Old worker markers do not block | tombstone and spent counter present, plan complete | `LOOP DONE` |
| 13 | Status survives lost context | call it in every phase in a new process | right phase, work-phase and `next` |
| 14 | The printed command works | run the `next` line for P, A, B and C with real values filled in | each edge is accepted |
| 15 | Waiting is visible | all phases linked to an open decision, then `decide` | wait line, then `cxc orchestrate P` |
| 16 | Async answers count only when given | `--asked` only, then `--answer` later | I>P refused, then accepted |
| 16a | A question does not move the cycle | `loop ask --work-phase wp1` in A and in C | the card waits, wp2 is refused, D closes wp1 after `decide` |
| 16b | `loop init` keeps open work | open cycle, then an unfinished plan, then `--supersede` at IDLE | exit 1 twice with nothing written, then the reason in the old ledger |
| 16c | Damaged state is visible | truncated JSON, then `orchestrate status`, plain and `--json` | exit 1, bytes unchanged |
| 16d | A deleted worktree can be restored | delete it, run the printed command | the card continues where it was |
| 17 | The loop closes with no hook | `hookless-loop.test.mjs` | `LOOP DONE`, zero hook calls |

## 12. What is lost

| Lost | Effect |
|---|---|
| Completion check before `update_goal` | An agent can skip `loop finish` |
| Stop caps (3 per phase, 24 per turn) | Codex's own limits and LOOP-DOOM-01 remain. A turn that produces output without progress is not capped |
| Automatic plateau message | Visible only when `loop status` runs |
| Child forced to write evidence | The main agent must check. A skipped check is not detected |
| Reviewer verdict tied to plan digest | The A>B verdict is the main agent's statement, as in every cycle without a round today |
| Automatic answer capture | Answers are typed by the agent. The I>P gate proves a record exists, not that the user said it |
| Interview refused during a goal | Instruction only |
| Chat `orchestrate` command and human ledger rows | The agent runs the CLI |
| Codex threads without a database row, such as ephemeral runs | Identity cannot be verified, so mutating verbs are refused |

A failed `loop init` can leave an empty IDLE state file. It is harmless and reused by the next command.

## Part 2: removal list for wp3

Same commit as the deletion of `src/hook.ts`.

1. **State fields (A11).** Remove from `State`, `defaultState` and `readStateStrict` in `src/state.ts` (`:115-223`, `:300-332`, `:529-629`):
   `injectedTurns`, `lastInjectedPhase`, `orchestrationActive`, `stopBlockPhase`, `stopBlockCount`, `stopBlockWorkPhaseId`, `stopMetricCursor`,
   `stopBlockTotal`, `stopBlockTurnId`, `stopBlockCapNotified`, `loopArmSeen`, `idleEditNudges`, `memoryWriteRequested`, `memoryWriteTurn`,
   `memoryWriteGrant`, `unverifiedSubagents`, `unverifiedCorrupt`, `planEpoch`. The reader rebuilds from known keys, so old files load and lose
   them at the next write. An older build reads their absence as defaults.
2. **Writers of those fields.** `src/fsm.ts:142-143`, `src/orchestrate-apply.ts:46-51,57,92`, `src/orchestrate-cli.ts:95-104,565,601-608,655,752,1038-1039,1091,1136`.
   `mintEpoch` stays for `checkEpoch`. `planBinding` keeps `unit` only. `cycleWorkPhaseId` stays.
3. **Worker evidence (A8).** Delete `src/subagent-evidence.ts`, `src/evidence-cli.ts`, the `evidence` branch at `src/cli.ts:286-296` and both dispatcher
   entries. Delete `reconstructUnverified`, `UnverifiedSubagent` and `withSessionLock` from `src/state.ts`. Before deleting `test/subagent-evidence.test.ts`, move
   the four path tests (`:179`, `:191`, `:206`, `:222`) to NEW `test/evidence-path.test.ts`. Old files on disk are left alone.
4. **Review rounds (A7).** Delete `src/review-observer.ts`, `src/review-round.ts`, `test/review-round.test.ts`. Keep the types in `src/goalplan.ts`.
5. **Completion hook.** Delete `src/goal-gate.ts`. Move its plan cases in `test/goal-gate.test.ts:307-433` to `test/completion.test.ts` if not already covered, and
   delete the two gate tests in `test/pr-record.test.ts:120,137`. `readNewerPrRecord` and `newerPrRecordNote` (`src/pr-record.ts:119,135`) then have no caller and go too.
6. **Interview capture.** Delete `captureInterviewAnswers`, `parseQuestions`, `parseAnswers`, `asRecord` and `firstRecord` from `src/interview-ledger.ts`. Delete
   `hasPendingInterviewWork` from `src/rescan-coordinator.ts:66`, which has no production caller. `src/goal-active.ts` then has no caller and goes too.
7. **Memory grant (A11).** Delete `src/memory-cli.ts`, its branch at `src/cli.ts:301-321` and the special routing in both dispatchers.
8. **Ledgers.** Delete `src/render-observations.ts` and the two `resetRenderLedger` calls, `src/friction.ts`, `src/friction-gate.ts` and `src/edit-shape.ts`.
9. **Settings without a reader.** `cxc config interview` and the PABCD on/off switch are read only by hook handlers and by the code deleted above. 030 deletes
   `config interview`.

## Handover to other phases

- **wp3:** the Part 2 list, and `cxc bg drain` under A10. `plugins/codexclaw/test/hook-e2e.test.mjs` and `probe-compiled-hooks.test.mjs` contain the removed fields.
  Two lines in 030 change with this list: `goal-active.ts` can go once `hasPendingInterviewWork` is deleted, and the path helpers live in
  `evidence-path.ts`, so `subagent-evidence.ts` goes whole.
- **wp3 and 002:** add four entries to the list of ending protections: Stop caps, chat `orchestrate`, the reviewer verdict binding, and hook-captured answers.
- **wp4:** one attest table in `src/recovery-card.ts`, and the loop skill text above as the starting point.
- **wp6:** the documentation consumers named in section 9.

## Unverified

- Whether Codex pauses goal turns while an async question is open. The design assumes it does not.
- Behaviour of the native goal in 0.180.0 itself. The prompt and handler were read in checkout d178ce1773, dated 2026-12-22.
- The code samples were not compiled.
