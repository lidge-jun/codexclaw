# Dispatch recipes

Use the [packet contract](delegation.md) first.

### Detect the family first (DISPATCH-SCHEMA-DETECT-01, STRICT)

Identify and record the exposed family from companion tools before dispatch.
`spawn_agent` alone cannot distinguish families.

| Signal | Family |
|---|---|
| `send_input`, `close_agent`, `resume_agent` | V1 |
| `followup_task`, `send_message`, `interrupt_agent`, `list_agents` | V2 |
| `wait_agent` | Neither; V1 has it, V2 optionally |

V1 uses `multi_agent_v1`; V2 defaults to configurable `collaboration`.
`multi_agent_v2` is a feature flag, never a namespace. Match bare names or the
`collaboration` prefix with empty, dot or underscore separators. If unresolved,
report the capability gap; do not substitute a thread for a subagent.

### Dispatch card

Run the cell below once before the first spawn, replace the probe message with the task,
and apply managed fallback first. With `CODEXCLAW_SPAWN_V1=1`, use
`tools.multi_agent_v1__spawn_agent`; wait, close, `send_input` and resume use the
same `multi_agent_v1__` prefix. Catalog membership does not prove runtime routing.

OpenAI model names, read from the Codex 0.180.0 catalog on 2026-12-26:

| Name | ID | Use |
|---|---|---|
| astra | `gpt-6.3-astra` | hardest work |
| sol | `gpt-6.2-sol` | everyday coding |
| terra | `gpt-6.1-terra` | visual and computer use |
| luna | `gpt-6-luna` | cheap search and simple tasks; OpenAI suggests starting at `high` effort |

For a newer date, or a name from another provider, read the IDs on this machine:

```sh
codex debug models | python3 -c 'import json,sys; [print(m["slug"]) for m in json.load(sys.stdin)["models"] if m["visibility"]=="list"]'
```

```js
const n = ALL_TOOLS.map(t => t.name), has = r => n.some(x => r.test(x));
const s = n.filter(x => /spawn_agent$/.test(x));
if (s.length !== 1) throw new Error("expected one spawn_agent helper, found " + s.length);
const v1 = has(/(send_input|close_agent|resume_agent)$/), v2 = has(/(followup_task|interrupt_agent|list_agents)$/);
if (v1 === v2) throw new Error("collab family unresolved: v1=" + v1 + " v2=" + v2);
const a = {message:"Report your model and say OK; do not edit files.",model:"gpt-6-luna",reasoning_effort:"low"};
text(await tools[s[0]](v1 ? a : {...a, task_name:"model_probe", fork_turns:"none"}));
```

### V1 — `multi_agent_v1`

| Concern | V1 |
|---|---|
| spawn | `spawn_agent({ message \| items, model?, reasoning_effort?, fork_context? })` |
| handle | returns `{ agent_id, nickname }`; address by `agent_id` |
| wait | `wait_agent({ targets[], timeout_ms })` returns final status that **may carry the final message**; a timeout is a normal outcome, not failure evidence |
| follow-up | `send_input({ target, message \| items, interrupt? })` |
| stop | `close_agent({ target })`, returning the previous status — which, for a completed child, can contain the ENTIRE report |
| restore | `resume_agent({ id })` |
| history | `fork_context: true` copies the parent's history and rejects `agent_type`; default is prompt-only |

A spawn needs `message` or `items` even if the schema marks neither required.
Address `agent_id`, never `nickname`. Before Code Mode spawn, follow
[the dispatch card](#dispatch-card).

**DELEGATE-MODEL-LIST-01 (STRICT).** The advertised model list is a hint, not an
allowlist. Pass a user-named model through unchanged; only an actual spawn
rejection proves unavailability. Report that rejection rather than silently
substitute a model or re-plan the requested ratio.

### V2 — the task-shaped family

| Concern | V2 |
|---|---|
| spawn | `spawn_agent({ task_name, message, ... })` — both fields required |
| handle | the caller-supplied `task_name`, canonical as an agent path |
| wait | `wait_agent` is a **no-content mailbox**: it reports that updates exist, never the text. It is also optional, and takes only `timeout_ms` — there is no `targets` argument |
| follow-up | `followup_task` starts a turn; `send_message` only queues context |
| interrupt | `interrupt_agent` stops the current turn; the agent stays available |
| close/resume | none |
| listing | `list_agents` |
| history | `fork_turns: "none" \| "all"`, default `all`. A number is read as `all`. A full-history fork accepts model and effort overrides (Codex 0.180) |

### V1 consume-once lifecycle

**DISPATCH-CONSUME-ONCE-01 (DEFAULT).** Consume a report once per child task per
turn from whichever surface delivers it first: notification, wait or close.
An in-flight wait may repeat already-read content; issue no extra wait solely to
fetch it again. Still close completed V1 children to release their slots; V2 has
no close operation.

When projection is available, return status/error metadata for already-consumed
content. Deduplication by agent ID alone fails when an agent is reused for another
task. Never discard unread content or new errors. Wait has no content-suppression
argument.

### The thread surface is a different schema

Before thread work, read [lane dispatch](../../loop/references/lane-dispatch.md)
for the single host envelope, and [dispatch surfaces](dispatch-surfaces.md)
for isolation and permission routing (DISPATCH-FORK-LANE-01).

## Configured first fallback

When a role has `fallback` configured, the main session uses `cxc subagents dispatch`
with JSON on stdin before its first native call. The command selects and records
candidates; it does not invoke a model or native tool. A direct native call made first cannot be
managed afterwards.

1. `start`: supply `sessionId`, a unique `dispatchId`, and `role`.
2. `claim`: supply those IDs and the returned `attemptId`. Only `action:spawn`
   permits one native call. Prepend the returned `marker` and a newline to the
   original bounded task and required skills. Use a fresh context and the returned
   candidate's model/effort (null inherits the original session). Preserve the role.
3. Every report includes `sessionId`, `dispatchId`, and the current `attemptId`.
   Report `outcome:created` and the actual `agentId`, then use native wait. Report
   `outcome:complete` with that ID only after validating the final work. A native
   completed status does not prove the task succeeded; terminal reports cannot be reopened.
4. On provider failure report `outcome:failed`, the original `error`, and `executionState`:
   `not_created`, `stopped`, `unknown`, or `running`. Known no-child failures need
   concrete `reconciliation` evidence. A stopped child requires its recorded
   `agentId` and evidence that work/processes stopped and changes were inspected;
   a stop call returning previous status `running` is not that evidence — verify
   the current terminal state and owned processes first. Pass only remaining work
   to the replacement. Unknown outcomes never authorize
   another child. If native spawn is absent, report `outcome:unavailable` with
   confirmed `not_created` and capability evidence, never a policy denial.
   For confirmed stagnation or unusable final output, use `outcome:task_failed`
   with `taskFailure: {kind: "stagnation" | "unusable_output", evidence: "..."}`.
   This requires a recorded child, `executionState:stopped`, matching `agentId`
   and `reconciliation`; running or unknown work must be reconciled first.
   Task evidence explains the failure; reconciliation explains termination and
   partial-work inspection. Both are non-empty text of at most 2000 characters.
   No other task kinds or taskFailure keys are accepted. Never label cancellation,
   exhausted bounds, a wait timeout alone or a supported disagreement as task failure.
5. `ready` means claim the next attempt. `main-direct` means main reclaims the
   remaining work; `independentReviewRequired` stays true for reviewer tasks.
   Main implementation is never independent review. `stop` or `reconcile` means
   no model switch or direct-execution permission. Inspect the reason and state.

A task-failure report has no provider `error`; for example:

```json
{"action":"report","outcome":"task_failed","sessionId":"<main-id>","dispatchId":"<task-id>","attemptId":"<attempt-id>","agentId":"<child-id>","executionState":"stopped","taskFailure":{"kind":"unusable_output","evidence":"Final answer addresses a different task; the required result is absent."},"reconciliation":"Verified terminal child, no owned processes, and inspected partial edits."}
```

A supplied provider error retains precedence: stop errors stop and unknown errors
reconcile; next-eligible provider errors must use `outcome:failed` instead of a mixed
report. Accepted task failures record `taskFailure` and clear the attempt's provider
`code`. These observations are main's assertions, not authenticated native receipts.

Use `action:status` to recover after interruption. It never reissues an executable
spawn. A claimed attempt with a lost response must be reconciled, not claimed
again. Do not remove locks to make a retry work. If a lock survives a crashed
CLI process, the task owner first verifies that no writer process remains and
reconciles native child status and workspace changes. Preserve the dispatch JSON
as evidence; only then remove that task's empty `.json.lock` directory with
`rmdir` and inspect `status`. A claimed attempt still does not become replayable.
Never delete dispatch state or create a replacement task ID to evade reconciliation. This is a main-followed protocol,
not universal enforcement over callers that bypass it.

OCX owns request retries, cooldown and its existing global/per-model fallback.
CXC bounds its own native attempts to primary plus one fallback; OCX may rewrite
those model IDs downstream. Record `observedModel` only from runtime evidence,
never copy the requested candidate as proof. Structured OCX codes are preferred.
Native wait may return prose: only complete JSON error envelopes, exact code
strings and a small set of canonical quota-message prefixes are decoded. Unknown
prose requires investigation; never invent an error code to force a fallback.
