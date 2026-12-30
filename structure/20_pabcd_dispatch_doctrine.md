---
created: 2026-06-30
tags: [codexclaw, pabcd, dispatch, routing, doctrine, sot, cli-jaw-lineage]
aliases: [PABCD Dispatch Doctrine, cli-jaw lineage, codexclaw orchestration philosophy]
---

# PABCD + Dispatch + Routing Doctrine (SOT)

> Where `00_philosophy.md` states the invariants, this file states the *operating
> doctrine* codexclaw inherits from cli-jaw and how it is translated to a serverless
> Codex plugin. cli-jaw is the design ancestor; codexclaw keeps its discipline and
> drops its server.
>
> Reference ancestors (read-only, in `../cli-jaw/`):
> `src/prompt/templates/orchestration.md`, `structure/agent_spawn.md`,
> `structure/prompt_flow.md`, `src/orchestrator/attestation.ts`.

---

## 0. The translation table (cli-jaw -> codexclaw)

cli-jaw is a multi-runtime server with employees, a dashboard, and a DB. codexclaw is
a single Codex plugin with skills, a CLI and `.codexclaw/` files. The doctrine survives the
move; the machinery does not.

| cli-jaw concept | codexclaw translation |
| --- | --- |
| Boss agent | the main Codex session (you) |
| Employee (`cli-jaw dispatch --agent`) | a Codex `spawn_agent` subagent (`explorer`/`worker`) — a leaf in the parent's own working directory, no goal, no FSM |
| A parallel lane that owns its own branch/checkout | a separate Codex task (`create_thread`) with its own worktree, goal and FSM — not a subagent |
| A worker inside one of those lanes | a `spawn_agent` subagent of that lane's thread, running in that lane's worktree — workers are not lanes |
| Employee registry (server) | role TOMLs in `plugins/codexclaw/agents/` (prompt sources only) |
| `cli-jaw orchestrate I/P/A/B/C/D` (HTTP) | `cxc orchestrate I/P/A/B/C/D` (agent-gated CLI over `.codexclaw/`) |
| `--attest` gate (`orchestrator/attestation.ts`) | `cxc orchestrate <phase> --attest` (same JSON gate) |
| Shared Plan auto-inject (server pipeline) | main agent inlines the plan into each spawn (no server to inject it) |
| Worklog `## Plan` SSOT | `.codexclaw/` session files + devlog evidence path |
| Goal autonomy (`src/goal/`) | the native Codex goal, which codexclaw neither reads nor writes |

The honesty rule from `00_philosophy.md` §1 governs every row: where cli-jaw enforced
something server-side, codexclaw can only enforce it when a `cxc` command refuses;
otherwise it is doctrine the main agent follows, not a runtime guarantee.

---

## 1. PABCD: explicit entry, no auto-advance

cli-jaw's load-bearing rule (`orchestration.md`): **YOU advance phases by running the
exact command. Narrating "현재는 B입니다" does nothing.** codexclaw keeps this exactly.

- Entry is explicit: the user invokes the orchestrate/interview surface, or the agent
  runs `cxc orchestrate P` (task needs structure) / `cxc orchestrate I` (request
  unclear). A chat message such as `orchestrate P` is a request to the agent and moves nothing.
- **No auto-advance.** A phase advances only when the exact `cxc orchestrate <phase>`
  command runs. Codex's native goal starts the next turn, and `cxc loop status` prints the
  next command. Nothing blocks a turn from ending.
- The IPABCD ladder: **I** (Interview, optional) -> **P** (Plan) -> **A** (Plan Audit)
  -> **B** (Build) -> **C** (Check) -> **D** (Done, closes to IDLE).

### Honesty note (updated 2026-12-25)
Earlier versions had a Stop hook that blocked premature termination. It is gone. `cxc loop finish`
decides completion when the agent runs it, and nothing prevents `update_goal` without it.

---

## 2. The attest evidence gate

cli-jaw's `attestation.ts` requires forward transitions to carry evidence; narration is
rejected. codexclaw mirrors this as the one place the agent path is genuinely gated:

- Forward transitions (P->A->B->C->D) require an attest object carrying at minimum
  `{"from":"P","to":"A","did":"..."}` — `from` and `to` name the edge and are
  coerced BEFORE any gate runs, so omitting them is refused on every edge
  (ATTEST-SHAPE-01). Per-edge extras and copy-paste objects: `cxc-pabcd`
  `references/phase-control.md`.
- P->A additionally requires `planUnit` and `research` (RESEARCH-GATE-01).
- A->B additionally requires a pasted `auditOutput` (the dispatched reviewer subagent's
  verdict tail — WP3) plus `auditVerdict` (`pass|near-pass|fail`, the MAIN agent's own
  judgment; `near-pass` also needs `auditResidual` naming each residual blocker's
  disposition). A declared `fail` never advances, and a tail whose final verdict line
  says FAIL is rejected (AUDIT-LOOP-01). This is a form-only gate: it checks that
  `auditOutput` and `auditVerdict` are present and valid, but cannot verify the paste's
  provenance. The discipline requires a real reviewer dispatch and judged loop exit;
  the runtime gate cannot enforce that dispatch.
- C->D additionally requires a pasted `checkOutput` (tsc/test tail) and `exitCode: 0`, and
  a test receipt when a goalplan is bound. For added test lines supply
  [review](../plugins/codexclaw/skills/pabcd/references/phase-control.md#test-additions).
  Check compares gross additions, rejects visual tests and checks declared fix cases and lines.
  A ratio exception needs a reviewer and reason. The normal close records them with the counts.
  Review the full PR separately for intent, removed coverage and the accuracy of those claims.
- A bare agent `cxc orchestrate <phase>` without attest is rejected (409-style).
- There is no free pass. The chat command ended with the hooks, so the ledger records
  `actor:"agent"`. When the user decides to leave an unready interview, the I->P attest
  carries `"override":true` and the reason.

This gate is real because the orchestrate CLI owns it. Treat it as the spine of "DONE
means shipped + tested" — D cannot close without verification output.

---

## 3. Dispatch doctrine: who spawns whom, and what they may write

The main/child rules below govern delegated subagents. Independent user-owned tasks
are peers, not additional employees of this main session. Keep their evidence
read-only by default. Outbound contact is limited to explicit user requests or
necessary confirmed blocking CI/merge collision coordination, subject to host
permissions and wake checks in the canonical
[peer collaboration reference](../plugins/codexclaw/skills/dev/references/peer-collaboration.md).
They retain separate user instructions, goals and FSMs; this adds no team manager.

cli-jaw: **only the Boss dispatches employees; employees use their own CLI sub-agents;
in B phase the Boss writes code and workers are read-only verifiers unless `--mutable`.**
codexclaw translation:

- The main session is the only dispatcher. A spawned subagent should not fan out
  another orchestration layer; it does its scoped task and returns.
- Role -> built-in agent type: `explorer`/`reviewer` -> `explorer` (read-only by instruction),
  `executor` -> `worker` (scoped write). The plugin payload does not auto-register custom roles, so the
  main agent puts the role prompt into the message (the B-opt2 pattern). Architect uses its own
  registered `architect` type. A role file cannot set a sandbox: every child inherits the parent's, and
  read-only is an instruction. Explicit registration
  and fresh-session schema verification are prerequisites; never alias it to explorer
  or reviewer when unavailable. Registration is not a dispatch side effect.
- **DISPATCH-AGENT-TYPE-01 (DEFAULT).** Read-only audit, research, and review dispatches
  use a supported read-only role: a registered role when exposed, otherwise
  `agent_type:"explorer"` when available. With schema-minimal native tools, carry the
  logical role and read-only scope in the message instead. That label is not native role
  enforcement. Follow the live-schema/returned-handle owner in installed
  `pabcd/references/delegation.md`; never invent unsupported fields or IDs.
- **Worker evidence.** The SubagentStop evidence gate and `cxc evidence resolve`
  (EVIDENCE-TERMINAL-01, 260826) ended on 2026-12-25. The main agent opens the child's
  evidence, reruns the decisive check through `cxc receipt test` and names the evidence path
  in the C>D `did`. A skipped look at the child's work is not detected.
- **Research and architect in P.** P>A needs a research entry (RESEARCH-GATE-01, owner `pabcd/references/research-gate.md`).
  Standard sends at least two research lanes, deep three, and the record names their handles.
  An architect comes after the synthesis and is consulted only under ARCHITECT-SCOPE-01 (owner `pabcd/references/phase-plan.md`). Main keeps every final decision,
  and the independent A review is always required. The architect rule is E7 guidance without a runtime check.
- **Audit (A) is never skipped.** Before B, the main session must dispatch an independent
  reviewer subagent via `spawn_agent` for an adversarial review pass. Untested code is
  not "done"; C must run real tsc/tests.
- **Write scope is opt-in and bounded.** A read-only investigation spawns an `explorer`;
  only a deliberate implementation slice spawns a `worker`, with an explicit write scope
  in its task. Do not hand a broad write mandate to a subagent by default.
- **The plan travels with the dispatch.** cli-jaw's server auto-injects the approved
  plan into every worker task. codexclaw has no server, so the main agent must inline
  the relevant plan/context into the spawn message — a subagent must never reconstruct
  the plan from a thin task description.
- **LEAF-TOPOLOGY-01 (guidance since 2026-12-25).** Subagents are star-topology leaves:
  they never spawn their own subagents unless the packet grants it. The packet and the
  role TOMLs say so. Only the host's own limits block a child spawn. The main agent also
  passes the saved `model` and `reasoning_effort`. An omitted
  field inherits. Design history:
  `devlog/_plan/260709_multi_agent_v2_switch/060_leaf_agent_hardening.md`.
- **DISPATCH-ACTOR-01 (reuse).** Follow-up rounds in the same role and work context
  reuse the existing agent instead of spawning fresh: V2 `followup_task` to its
  task_name (triggers a turn when idle; `send_message` is context-only delivery), or
  V1 `send_input` to its agent_id. V1 alone supports `resume_agent` after close.
  The point is context preservation — the reviewer or
  worker keeps what it already read. A reused reviewer's re-audit stays bounded to
  blocker closure and amendment regressions (AUDIT-REAUDIT-SCOPE-01 in the pabcd
  phase-audit reference), which is what lets reuse converge. Do NOT justify reuse with "same provider = prompt
  cache reuse"; that assumption was tested and rejected in the jawcode lineage
  (`../jawcode/devlog/_fin/260614_subagent_cache_actor_lifecycle/95_d_cycle2_done_summary.md`,
  implementation-verified). Carve-out: the final C adversarial gate — and any reviewer
  that has already shaped the fix through synthesis rounds — gets a FRESH reviewer or a
  direct independent file:line audit, so anchoring never grades its own influence.
- **Lifecycle wait + concurrency.** V1 `wait_agent` returns final status plus content;
  V2 `wait_agent` is a no-content mailbox. The concurrency control is
  `agents.max_concurrent_threads_per_session`, which counts children only (default 6 on V1, 3 on V2).
  `features.multi_agent_v2.max_concurrent_threads_per_session` overrides it on V2 and includes the root.
- **DISPATCH-RETIRE-01 (fresh-spawn fallback).** This is the exception to the reuse
  default above: an agent id that failed is retired, not nursed — where failure
  means an actual terminal error, nonsense output, or stagnation evidenced per
  the waiting reference's evidence rule
  (`plugins/codexclaw/skills/loop/references/waiting.md`). A bare wait timeout is
  a normal outcome, not a failure. Explicit cancellation or an exhausted
  user/host bound stops within authority and is reported as such; it is not a
  failure and grants no retry, replacement, or reclaim. At most ONE retry against the
  same task_name; then
  abandon it (V2 has only `interrupt_agent`; V1 has `close_agent` and `resume_agent`)
  and fresh-spawn with the failure summary folded into the new
  TASK packet. Repeated `followup_task`/`send_message` against a broken agent is a
  broken-resume loop — the dispatch analogue of LOOP-REPAIR-01's doom loop. When the
  fresh spawn — a SECOND distinct agent — also fails the SAME task packet, stop
  blaming agents: two independent failures on one packet are evidence the packet
  itself failed the DISPATCH-ECONOMY-01 specifiability bar. Absent a managed
  dispatch, the main session
  reclaims that slice and does the work directly instead of dispatching a third
  copy (packet-failure reclaim, 260711 fork-debate verdict #4); under configured
  first fallback the protocol result owns that decision — `main-direct` permits
  reclaim, `reconcile`/`stop` permit neither reclaim nor a replacement spawn. Lineage:
  `../jawcode/devlog/_plan/260616_actor_fresh_fallback/_fin/00_moc.md`
  (implementation-verified). Both rules are E7 doctrine (agent-followed). Nothing
  observes agent lifecycles.
- **DISPATCH-ECONOMY-01 (delegability + triage economy).** E7 doctrine
  (agent-followed). Nothing measures delegation quality. Adopted 260711 from the
  fork-debate verdicts plus Tier-2 arXiv evidence (claim-ledger:
  `devlog/_plan/260711_dispatch_economy_docs_site/005_research_claim_ledger.md`).
  For authorized source/log investigation, [dev's subagent rules](../plugins/codexclaw/skills/dev/SKILL.md#subagents)
  owns the early ownership decision, concrete local exceptions and reconsideration
  after scope growth or truncation. Parallelism alone does not reduce returned context;
  this guidance adds no runtime enforcement or mandatory spawn count.
  Four clauses:
  - *Three-axis delegability test.* Decide what to delegate by
    **specifiability** (the TASK packet can carry the full spec, including its
    DECISION BOUNDARY — which judgments the subagent may settle vs must return
    unresolved) x **verifiability** (a mechanical check — tests, gate, diff
    inspection — can prove the return) x **judgment ownership** (load-bearing
    decisions stay with the main session: collapse/crux verdicts, API contract
    shape, plan amendments; re-DERIVING a crux may be dispatched per
    SPECIALIST-CRUX-01, the verdict on it may not). Complexity is NOT an axis: a
    complex-but-fully-specified algorithm with a test oracle is a valid worker
    task, while an easy-but-ambiguous naming or boundary decision is not. A slice
    whose packet cannot state its decision boundary fails specifiability and stays
    with the main session.
  - *Triage disposition obligation (output-side).* There is no self-reported
    "how many agents I can honestly judge" cap — that is unauditable. Instead:
    every returned lane gets a RECORDED disposition — accept / reject / merge plus
    a one-line rationale — before the next wave spawns. Wave-granular judgment is
    allowed (so `cxc-search` Tier-3 wave floors are never cut); spawning new lanes
    while returns sit untriaged is a violation, auditable in the ledger/devlog.
    Evidence basis: selector quality outweighs generator diversity
    (arXiv 2603.20324, single-author — low evidence grade), logistic saturation of
    agent scaling (MacNet, arXiv 2406.07155), verification failures as a first-class
    MAS failure category (MAST, arXiv 2503.13657).
  - *Model routing (a DEFAULT, not an override).* Standardized implementation
    slices ride cheap/fast model families by default; crux re-derivation and
    adversarial review default to a decorrelated family. This clause preserves
    DIVERGE-TIER-01's tier selection untouched (conceptual-tier candidate work is
    not force-promoted to strong models) and adds nothing to
    REVIEW-DECORRELATE-01 beyond its existing invariant — family independence
    from the producing model is the requirement; "strong" is a default choice,
    not a mandate.
  - *Batch-spawn preference.* Fan out a full wave, then synthesize once;
    drip-feed spawning taxes the main session's context once per return and
    fragments triage. This extends the "fan out before waiting" lifecycle rule
    from mechanics to economy.
- **DISPATCH-VERIFIER-01 (verifier coverage and effects).** A receipt reports one
  result per packet verifier command. Under a shared-read packet, only a verifier
  declared read-only runs in the shared tree; any other runs isolated or returns
  to main. Library contract, called by no runtime path:
  `receiptSatisfiesPacket` and `verifierPreflight` in
  `plugins/codexclaw/components/subagent-config/src/dispatch-contract.ts` (#276,
  #277); E7 guidance in `plugins/codexclaw/skills/pabcd/references/delegation.md`.
  A declaration is a claim, not proof.

---

## 4. Skill routing as an attachment (the cli-jaw "dev-pabcd MUST-READ", translated)

cli-jaw routes phase/surface discipline by naming a MUST-READ skill in the prompt
pipeline. codexclaw split the discipline into independent on-demand skills
(`cxc-dev-architecture`, `cxc-search`, ...). The doctrine: **route by attaching the
skill to the work, not by hoping the model loads it.**

- For the main agent: the `cxc-dev` hub names the exact surface skill to read before
  writing in that surface. This is guidance (nothing enforces skill loading), so the
  routing table must be strong and unambiguous.
- For a subagent: the main agent names the matching `cxc-*` skill in the spawn packet, as a V1
  mention or `items` entry, or as the full `SKILL.md` path on V2. "Investigate per `cxc-search`" becomes a real skill attachment,
  not a sentence in the task text.

### Honesty note (updated by WP2)
`cxc-dev` is the only skill with an always-on implicit BODY; all `dev-*` siblings except
`dev-design` are `allow_implicit_invocation: false`. So routing for the implicit-visibility surface
collapses to "dev only" unless the agent deliberately reads further. (The other
six implicit skills — search/interview/pabcd/recall/loop/dev-design — improve discovery by
name, and only dev-design is a dev-* router. Since Codex 0.176 their descriptions are omitted by default.) Nothing repairs a mention, inlines a skill body or adds a missing skill since
2026-12-25. Dispatchers are responsible for naming every required skill (DISPATCH-TASK-01,
DISPATCH-PACKET-01). The former spawn hook and builder are described in
`10_subagent_skill_routing.md`, which is a dated record.

---

## 5. HITL interview vs HOTL goal (the mode firewall)

cli-jaw runs interview-driven planning and goal autonomy as distinct flows. codexclaw
keeps them strictly separated (`00_philosophy.md` §4):

- **Interview (HITL)** gathers requirements, dispatches contradiction-rescan subagents
  (the "1..N minds" idea), and ends by asking the user to proceed or keep interviewing.
- **Goal (HOTL)** drives autonomous PABCD and suppresses the interview. This is guidance.
  Nothing denies `request_user_input` under a goal since 2026-12-25.
- The firewall: **a goal suppresses the interview.** Never let an interview fire
  mid-goal, and never let the goal loop ask the user a clarification it should have
  settled in the interview.

---

## 6. What codexclaw deliberately does NOT inherit from cli-jaw

Per `00_philosophy.md` §2, these cli-jaw surfaces are non-goals — do not port them:

- No *orchestration* server, no employees-as-processes, no multi-runtime registry.
  (The opt-in loopback messenger bridge — `cxc serve` + `.codexclaw/bridge.db`,
  2026-07-03 — is a scoped exception recorded in `00_philosophy.md` §2; it relays
  chat messages to stock `codex exec` and never dispatches subagents.)
- No goal path: only the main session calls `create_goal` and `update_goal`.
- No `cli-jaw dispatch` HTTP path; subagents are Codex-native `spawn_agent` calls.
- No memory/chat/project/worklog server stores; `.codexclaw/` files (including the
  bridge's project-local `bridge.db`) are the only durable state (user-level
  `~/.codexclaw` holds rebuildable derived caches only — recall FTS index, ast-grep
  runtime — per the 2026-07-02 owner re-scope).
- No provider mutation; the provider bridge is detect-only.

If a future change wants one of these, it is a product-boundary decision, not a routine
feature — raise it against §2 first.

---

## 7. Inherited gate ideas (SHIPPED as the L18 gate)

cli-jaw hardens truth with mechanical gates; codexclaw grew analogues. These shipped as
the L18 E8 gate (`plugins/codexclaw/scripts/gate.mjs` + `gate.test.mjs`, `npm run gate`):

- A **status-sync gate** that diffs each `mvp_hard` ledger row's decision-state against
  its loop-doc `Status:` leading token (`checkStatusSync`).
- A **forbidden-claims scan** that flags false "a hook loads or enforces X skill" sentences
  in `skills/**/SKILL.md` and `structure/*.md` lacking a `gate-ok` escape
  (`checkForbiddenClaims`, extended to `structure/` in L20-WP5).
- An **inventory check** that fails when the manifest declares any hook, a `hooks/` folder
  exists, or published counts differ from the payload (`checkInventory`).

A complementary **src↔dist freshness** check shipped separately as `dist-freshness.test.mjs`
(L20-WP10). Remaining cli-jaw analogues not yet built (e.g. a broad capability-truth-table
drift check beyond the above) stay doctrine direction, not implemented surfaces.
