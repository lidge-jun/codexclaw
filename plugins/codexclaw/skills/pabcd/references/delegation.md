## Delegation Model (subagents)

Choose [dispatch surfaces](dispatch-surfaces.md) for isolation and goal/FSM ownership
(DISPATCH-ISOLATION-01, LEAF-TOPOLOGY-01).

For threads use [lane dispatch](../../loop/references/lane-dispatch.md).

### Packet contract

**DISPATCH-TASK-01 (DEFAULT).** Every packet contains `TASK`, `SCOPE`, `MUST DO`,
`MUST NOT`, `PROOF`, `RETURN FORMAT` and a decision/stop boundary. Supply the
concrete plan, read bounds, write scope and peer-edit protections; the child must
not reconstruct the plan. For a managed-worktree worker, name the absolute path
as every shell workdir and use absolute edit paths.

**DISPATCH-ECONOMY-01 (DEFAULT).** Delegate specifiable work only when its
coordination cost is justified. Children return evidence and unresolved judgments;
main decides and integrates.

**DISPATCH-AGENT-TYPE-01 (DEFAULT).** Use supported read-only roles for consultation
and review, and a supported write role for implementation. Formal P and A duties
belong to [Plan](phase-plan.md) and [Audit](phase-audit.md).

A registered executor uses native `executor`; otherwise use built-in `worker`
if permitted. Nothing checks a child's evidence automatically, so:

- The packet names the verifier command and an evidence file, and the child ends with
  `EVIDENCE_RECORDED: <path>`.
- Main opens that file, checks the changed files, and runs the decisive check itself with
  `cxc receipt test -- <command>`.
- The C>D `did` names the child's evidence path.

**DISPATCH-VERIFIER-01 (DEFAULT).** Return one verifier result per required
command, each matching its command with exit 0; no result may name an unrequired
command when the packet specifies commands. Put extra checks in commands-run.
In a shared-read packet, only an explicitly read-only verifier
(`expectedWrites: []`) runs in the shared tree. Declared writes, isolation or
missing declarations require an isolated copy or referral to main. Effect
declarations are claims; codexclaw neither executes the verifier nor proves isolation.

### Optional worker progress checkpoint

Only with a grant, record Done, Remaining and Partial files (absolute paths and unfinished parts) in the assigned worktree's PROGRESS.md after coherent steps. Main verifies termination and partial edits before handing the same packet and tree to a replacement who rechecks file state.

**DISPATCH-PROMOTE-01 (DEFAULT).** Record verified results, provenance and gaps. Memory writes require explicit requests. Load required sources before acting or report them missing.

### Discovery packet

Dev owns the discovery decision. Specialize the packet above as follows:

| Field | Discovery content |
|---|---|
| TASK | One independently answerable question |
| SCOPE | Bounded child read area and main's separate work |
| MUST DO | Trace the answer and stop when answered |
| MUST NOT | Writes or overlap with main |
| PROOF | Exact `path:line` quotations, figures and source URLs |
| RETURN FORMAT | Direct answer, key anchors and uncertainties; no full dumps, candidate lists or exploration narrative |
| DECISION BOUNDARY / STOP | Return unresolved judgments and scope growth to main |

For managed discovery, use [configured first fallback](delegation-recipes.md#configured-first-fallback)
reports: `created` records creation, not completion. Validate native completion
before a separate `complete` report; omit `observedModel` without runtime proof.

### Live tool schema and role transport

Use the loaded schema rather than a version label. Explicit native explorer tasks
remain explorer despite review words. On legacy reviewer-as-explorer transports,
use a deliberate `CXC-ROLE: reviewer` header; nothing infers a role from the task
text. V1 accepts `message` or `items`: preserve attachments and do
not send both as a routing workaround.

Use `agent_type` and `task_name` only when exposed. Otherwise put the logical
role, task/lens and exact read/write bounds in the message. Prompt labels cannot
select native permission profiles or bypass receipts/guards. Report any required
protection the transport cannot represent.

Prefer native `executor` when exposed; built-in `worker` is the permitted
unregistered fallback. Use worker when
`$CODEX_HOME/agents/executor.toml` is absent. Disk registration does not prove the
current session loaded a role. Optional authorized setup is
`cxc subagents register executor`, then restart Codex; it updates unchanged
managed prompts while preserving user edits, models and permissions. Never
substitute a role forbidden by the user or host.

Use the actual returned handle and live follow-up/wait/retirement schema, not
display labels or guessed IDs. Apply only supported fork/model/effort/tier fields
within user constraints. Observe actual settings before claiming exact identity;
do not mutate shared or persistent role configuration without authorization.
Reading this owner does not turn ordinary work into an A audit.

Discover spawn capability through the host catalog/search where available; report
a missing capability. Fan out independent packets before waiting. Reuse the same
reviewer throughout one A loop. Before waits or retirement, read
[waiting](../../loop/references/waiting.md). Suspected-stall checkpoints are
non-interrupting: V1 `send_input` without `interrupt`, V2 `send_message`.
A queued checkpoint may be unread and proves no stall.

Before dispatch, use the [family check and tool recipes](delegation-recipes.md).

### Delegation safeguards

**REVIEW-DECORRELATE-01 (DEFAULT).** Prefer independent context. Use a different
model family only within host policy and user authorization; otherwise inherit
and disclose that family independence was not established. Review packets carry
the original brief, constraints, rubric and source anchors, excluding main's or
a prior reviewer's conclusion. Repair rounds may include prior findings.

**SPECIALIST-CRUX-01 (DEFAULT).** Have a specialist re-derive a narrow crux outside
the builder's domain. Preserve exact `path:line` quotations, figures and URLs
for main's spot-check.

### Before every spawn

**DISPATCH-PACKET-01 (DEFAULT).** Main must:

1. Read the role's saved settings with `cxc subagents get <role>` or the `subagents_get`
   tool. Pass `model` and `reasoning_effort` yourself when they are set. Put `promptOverride` at the top of the task.
2. Name every skill the child must read and give the full path of its `SKILL.md`. A skill
   mention in a V2 message is not expanded.
3. State the write scope and add "You are a leaf. Do not spawn agents."
4. Verify evidence per the packet contract.

### Failure classes

Report transport, capacity, timeout and child failure separately. Stop equivalent
retries after transport failure, including encrypted work main cannot read;
change neither settings nor permissions to work around it. A timeout proves
neither rate limiting nor encryption. Retirement belongs to
[waiting](../../loop/references/waiting.md#retirement-and-handoff); managed recovery
belongs to [configured first fallback](delegation-recipes.md#configured-first-fallback).

### Architect context and routing

Architect is a configurable read-only logical role with `dev` and
`dev-architecture` attached. It cannot own goal/FSM, write, spawn children,
replace main's decisions or replace independent review. Select from live schema:

| Available transport | Action |
|---|---|
| Native `agent_type: "architect"` | Use it; native type owns routing even without a marker |
| No `agent_type` field | Lead supported `message` or text-`items` with `CXC-ROLE: architect` before `TASK:`; attach both skills and read-only/no-child/no-goal/FSM boundaries |
| `agent_type` exists but architect is absent | Report unmet setup; only with installation authority register architect, start a fresh session and verify it |

The no-role-field route is supported dispatch, not an exception needing approval,
registration or restart. Never register secretly or substitute explorer/reviewer
for a required architect. Logical read-only scope is an instruction, not a native
sandbox. If native protection is required but unavailable, report the gap.

When ARCHITECT-SCOPE-01 applies, consultation, same-architect reflection and independent
review follow [formal P](phase-plan.md#architect-consultation-for-formal-p).
Do not discard real consultation evidence or claim a blocker solely because the
schema lacks a role field. Preserve existing approvals across continuations.
Missing output, failed calls or unavailable required protection remain gaps.

The same header supports read-only reviewer/explorer routing. Explicit native
write/reviewer roles win; a marker cannot select a write role. Keep `CXC-ROLE:`
out of role prompt overrides. Use supported payload instructions and skill attachments.

Retain configured model/effort, default inheritance and caller overrides; no
provider is a universal architect default. Saved settings reach a child only
when main passes them. A prompt label does not prove runtime settings.
On V1 a full-history fork rejects `agent_type`. Report unobserved routing as unverified.

Use the returned handle for proposal, reflection and decision revisions within
one plan. Start fresh for a new plan; promise no reuse cost savings. Empty timed
waits do not prove failed calls.

Preserve actual call-failure evidence. Managed recovery follows
[configured first fallback](delegation-recipes.md#configured-first-fallback); unmanaged recovery follows
[retirement and handoff](../../loop/references/waiting.md#retirement-and-handoff)
(DISPATCH-RETIRE-01). When ARCHITECT-SCOPE-01 applies, main self-check cannot replace
missing consultation: report it and stop dependent completion. Do not silently change models, register roles
or bypass host/user restrictions.

## Speculative dispatch (DISPATCH-SPECULATE-01, HEURISTIC)

Phase-N+1 dispatch during phase N is default-off. Only phase-invariant external
research reading no repository state may overlap. Mark it `candidate — unverified`,
revalidate against the landed tree at the next P and discard it when the phase map
changes (DISPATCH-ECONOMY-01).
