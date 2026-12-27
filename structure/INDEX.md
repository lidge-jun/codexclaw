---
created: 2026-06-30
tags: [codexclaw, architecture, codex-plugin, pabcd, module-map]
aliases: [Codexclaw Architecture Reference, codexclaw 구조 허브, structure index]
---

# Codexclaw Architecture Reference

> codexclaw 프로젝트의 구조 허브. Start here for the single-plugin shape, the Codex runtime boundary, component responsibilities, skill and CLI surfaces, and the `.codexclaw/` state model.
>
> Planning state lives under `devlog/_plan/`: `mvp_res/` is the shipped MVP source-of-record, while `mvp_hard/` is the parity-hardening track. In other repositories the devlog and durable state may live outside the checkout; see [`80_state_layout.md`](80_state_layout.md).

---

## structure/ SOT 파일

This directory is the maintainer source of truth for the current system shape and the
design philosophy behind it (opencodex-style flat SOT). `INDEX.md` is the "what is
where" hub; the numbered files carry the durable reasoning.

| File | Purpose |
| --- | --- |
| [`INDEX.md`](INDEX.md) | Architecture hub: component/skill/CLI/state map (this file). |
| [`00_philosophy.md`](00_philosophy.md) | Implementation philosophy: boundary invariants, the model-autonomy vs runtime-enforcement tension, truthfulness regime, HITL/HOTL split, subagent doctrine. |
| [`10_subagent_skill_routing.md`](10_subagent_skill_routing.md) | Dated design record of the former spawn hook and builder. Its first paragraph names the current owner. |
| [`20_pabcd_dispatch_doctrine.md`](20_pabcd_dispatch_doctrine.md) | PABCD + dispatch + routing operating doctrine inherited from cli-jaw, translated to a serverless plugin. |
| [`30_contradiction_register.md`](30_contradiction_register.md) | Truth table of doc↔code contradictions (claim vs reality, file:line), the input to L14 + any status-sync gate. |
| [`40_enforcement_methods.md`](40_enforcement_methods.md) | Enforcement ladder E1-E8: which tiers ended with the hooks, what the command gates refuse, and how to pick a tier. |
| [`50_emergence_gap.md`](50_emergence_gap.md) | Why PABCD is a convergence (exploitation) machine with no divergence/plateau surface — the structural weakness on emergent/algorithmic tasks (NYPC 3.5/8 diagnosis), with an honest E-tier fix taxonomy. |
| [`60_native_capabilities.md`](60_native_capabilities.md) | Live-verified Codex native capability matrix (browser/computer use, deferred V1 collab tools, catalog/flag-selected V2, lifecycle equivalents, `update_plan`, `view_image`, `imagegen`, flag-gated CSV fan-out) and the per-skill gap map the WP-N track patches. |
| [`70_prompt_architecture.md`](70_prompt_architecture.md) | Prompt layering standard: the six layers (guards, command output, catalog, SKILL.md routers, references, tests), the placement test for a rule, one owner per rule, size budgets and the `check-prompt-architecture.mjs` gate. |
| [`80_state_layout.md`](80_state_layout.md) | State layout: repo/local/external/none modes, durable vs volatile `.codexclaw` state, project ids, the evidence-root guard, and `cxc state path/sync/migrate` + `cxc devlog path`. |

Writing rule: keep this directory flat. Add or extend lexicographically ordered
`NN_topic.md` files (`00-09` philosophy/foundations, `10-19` subagent/routing, and so
on); do not nest subfolders. When code and SOT disagree, fix the code or amend the SOT
in the same change — never leave them silently divergent.

---

## 시스템 개요

```mermaid
graph LR
    CODEX["OpenAI Codex runtime"] -->|loads plugin manifest| PLUGIN["plugins/codexclaw/.codex-plugin/plugin.json"]
    PLUGIN --> SKILLS["skills/: $cxc-* mentions"]
    PLUGIN --> MCP[".mcp.json: codexclaw MCP"]
    USER["User prompt / $cxc-* autocomplete"] --> CODEX
    SKILLS --> AGENT["Main Codex agent discipline"]
    AGENT -->|runs| CLI["bin/codexclaw.mjs / cxc"] --> COMPONENTS["components/*/dist/*.js"]
    COMPONENTS --> STATE[".codexclaw/ file state"]
    STATE --> SESSIONS["sessions/<id>.json"]
    STATE --> LEDGER["ledger.jsonl"]
    MCP --> SUBCFG[".codexclaw/subagents.json"]
    OPENCODEX["opencodex / ocx (optional)"] -. detect-only .-> PROVIDER["provider-bridge"]
    PROVIDER --> COMPONENTS
```

codexclaw is a **single Codex plugin**, not a server. It reuses the OpenAI `codex` runtime and layers cli-jaw-style development discipline onto Codex through skill mentions, file state, subagent prompts, and the `cxc` CLI. There are no jaw employees, no boss token, no external orchestrator server, and no plugin-defined `/` slash commands; `/` commands live in the Codex runtime, while codexclaw's discovery surface is `$cxc-*` skills. It registers no lifecycle hook and injects no context. The one scoped exception is the opt-in loopback messenger bridge (`cxc serve`, `00_philosophy.md` §2): a relay to stock `codex exec`, not an orchestrator.

opencodex (`ocx`) is adjacent but optional. opencodex is a local provider proxy that can inject `model_provider = "opencodex"` into Codex config and serve `/v1/responses`; codexclaw only detects `ocx` status through `provider-bridge` and never vendors or auto-configures opencodex.

---

## 읽기 순서

| Tier | 문서 / code | 핵심 내용 |
|:----:|-------------|-----------|
| **1 — Foundation** | `README.md`, `plugins/codexclaw/.codex-plugin/plugin.json`, `devlog/_fin/mvp_res/000_INDEX.md` | single plugin boundary, manifest surfaces, shipped MVP ledger |
| **2 — Runtime Flow** | `plugins/codexclaw/components/pabcd-state/src/cli.ts`, `session-resolve.ts`, `orchestrate-cli.ts`, `recovery-card.ts`, `completion.ts` | `cxc` command -> verified session -> phase gate, status card or completion check |
| **3 — State + CLI** | `plugins/codexclaw/components/pabcd-state/src/state.ts`, `fsm.ts`, `bin/codexclaw.mjs`, `plugins/codexclaw/components/cxc-ops/src/*.ts` | `.codexclaw/` session files, phase legality, `cxc` command delegation |
| **4 — Capabilities** | `plugins/codexclaw/skills/`, `plugins/codexclaw/agents/`, `plugins/codexclaw/components/subagent-config/src/` | `$cxc-*` skill family, inline subagent roles, model/prompt config |
| **5 — Context** | `devlog/_fin/mvp_res/`, `devlog/_fin/mvp_hard/`, `../opencodex/README.md`, `../opencodex/src/codex-inject.ts` | shipped MVP vs hardening work, optional host/provider proxy relationship |

> Tier 1 -> 3 gives the live runtime shape. Tier 4 explains how users and subagents experience it. Tier 5 is for historical decisions and parity gaps.

---

## 문서 맵

| Area | Source of truth | 키워드 |
|------|-----------------|--------|
| Plugin manifest | `plugins/codexclaw/.codex-plugin/plugin.json` | skills, MCP, `"hooks": {}`, plugin metadata |
| CLI entry | `bin/codexclaw.mjs` | `cxc`, delegation, ops commands |
| PABCD state | `plugins/codexclaw/components/pabcd-state/src/` | IPABCD FSM, state files, phase gates, loop status and finish |
| Background jobs | `plugins/codexclaw/components/bg-wake/src/` | `cxc bg run/list/get/cancel/drain` |
| Feature activation | `plugins/codexclaw/components/config-guard/src/` | Codex feature flags, backup, revert manifest |
| Ops helpers | `plugins/codexclaw/components/cxc-ops/src/` | doctor, reset |
| Recall search | `plugins/codexclaw/components/recall/src/` | read-only chat/memory search over `~/.codex` |
| Provider bridge | `plugins/codexclaw/components/provider-bridge/src/` | ocx detect-only bridge |
| Subagent config | `plugins/codexclaw/components/subagent-config/src/` | role model/prompt config, MCP tools, catalog |
| Messenger bridge | `plugins/codexclaw/components/messenger-bridge/src/` | loopback GUI/API server, messenger agents, project bridge DB |
| Skills | `plugins/codexclaw/skills/` | `$cxc-*`, display_name autocomplete, dev routers |
| Visualizer maintenance | [Port workflow](../plugins/codexclaw/skills/dev-visualizer/reference/port-maintenance.md) | Shared fixes in codexclaw first; Aside port and downstream verification before issue closure |
| Subagent roles | `plugins/codexclaw/agents/` | explorer, reviewer, executor, architect inline prompts |

---

## Component Map

### `components/bg-wake`

Background jobs for `cxc bg`. `src/spawn.ts` starts a detached command and `src/registry.ts` keeps its record under `.codexclaw/bg/` in the folder where it was started. `drain` verifies the session, hands over that session's finished jobs (five per call) and marks them delivered. Jobs of other sessions are counted, and only `--adopt` takes them. Nothing wakes the agent.

### `components/config-guard`

Controlled activation for the Codex features codexclaw needs. `src/features.ts` declares `multi_agent`, `goals`, and soft `default_mode_request_user_input`; it parses `codex features list` output by exact feature name. `src/activate.ts` backs up `config.toml`, enables only missing declared flags through the official `codex features enable`, and writes `.codexclaw-install.json` (manifest v2) under Codex home. `src/deactivate.ts` reverts per item: a flag or managed key goes back only when codexclaw set it and that value is still live, and anything an external writer changed or removed is left to its current owner. The whole-file hash is reported as `fileDrifted` rather than obeyed — codexclaw is not the only writer of that file, so the old blind-revert refusal disabled uninstall after any unrelated edit — and it still gates the one destructive case (removing a key that did not exist before install), which additionally requires the activation backup to corroborate. `src/toml-edit.ts` owns the component's TOML table/key grammar and the setter for keys `codex features` cannot reach; `src/managed-keys.ts` holds that whitelist, each entry carrying its own `autoEnable` decision so installation writes only the keys that earned it. The boundary between the two vocabularies is not the TOML table name but whether the switch means anything without codexclaw: `DECLARED_FEATURES` are flags codexclaw needs to function, and `cxc enable` turns those on; `CONFIG_MANAGED_KEYS` holds switches whose effects reach past codexclaw (`memories.dedicated_tools` changes the whole memory pipeline), so an entry there is auto-enabled only on its own evidence and otherwise stays an explicit `cxc config set`. `memories.dedicated_tools` is auto-enabled since 260909, and `activate.ts` records the pre-install value in `tableKeys` so `cxc disable` restores it exactly. Since 2026-12-25 nothing blocks an unrequested memory write, only the skill text. `cxc disable` still reverts the `hooks` flag that an older version turned on. A flag that is off is reported by `cxc doctor` and no longer switched on by itself. `src/cli.ts` is the production binding that resolves `CODEX_HOME` / `~/.codex` and shells out to `codex`.

### `components/cxc-ops`

Local operations that do not require a codexclaw server. `src/doctor.ts` checks manifest parseability, the empty `hooks` declaration, feature flags, session state, the recall index, skill metadata, agent TOMLs, MCP config drift, and optional ast-grep availability. `src/reset.ts` removes only scoped `.codexclaw/` working state: `--state`, `--generated`, or `--all`. `src/cli.ts` dispatches `doctor` and `reset` (unknown subcommands print usage and exit 0). The former `chat-search` wrapper was retired (D1', mvp_hard L13/WP1): Codex app-server `thread/search` has no native CLI/agent surface, so wrapping it made codexclaw a self-implemented search surface; public-web lookups route through the `cxc-search` skill. Past-session recall was later re-scoped by owner directive (2026-07-02, `devlog/_fin/260702_codex_recall/`): the `recall` component reads Codex-native disk artifacts directly — a different mechanism than the retired app-server wrapper, which stays a non-goal.

### `components/messenger-bridge`

Loopback bridge for the dashboard and messenger agents. `src/cli.ts` dispatches `serve` and `service`: `serve` opens the project-scoped bridge DB, creates the HTTP server on `127.0.0.1`, starts enabled adapters through `BridgeController`, and shuts down the scheduler/controller/server/DB in order; `service` installs, uninstalls, or reports a macOS launchd daemon for `cxc serve`. `src/server.ts` serves the built GUI plus JSON API routes (`health`, compatibility, connect/manage, agents), with local Host and mutating-request guards. `src/db.ts` owns `.codexclaw/bridge.db` via `node:sqlite`, including channels, allowlists, bindings, jobs, named agents, and migrations. `src/agent-service.ts` serializes per-binding Codex turns, records jobs, persists thread ids, and terminates active child processes on shutdown.

### `components/recall`

Read-only recall search over the Codex session root (`CODEX_HOME`, default `~/.codex`); never writes. `src/rollout.ts` walks `sessions/YYYY/MM/DD/rollout-*.jsonl` with directory-date pruning, classifies main vs subagent rollouts from the `session_meta` first line (grow-until-newline head reads survive 40KB meta lines), filters harness-injected synthetic user messages, and extracts message + tool-log entries. `src/chat-search.ts` runs AND-default (OR with `--any`) case-insensitive word matching with file-level prefilter, exact per-message `--days` cutoff, cwd/role/source filters, context windows, and a truncation warning at the 200-cap limit. `src/threads-db.ts` enriches hits from the `threads` table (title, git branch) via a lazily-required read-only `node:sqlite` handle, degrading to a warning when unavailable. `src/memory-search.ts` paragraph-scans `memories/**/*.md` plus `stage1_outputs` in `memories_<N>.sqlite` with md/db thread dedupe. `src/cli.ts` dispatches `[chat|memory, "search"|"index", ...]` (jaw-style text or `--json`).

WP2 sidecar index: chat search is served by default from a rebuildable derived cache at `$CODEXCLAW_HOME ?? ~/.codexclaw` + `/recall/index-v3.sqlite` (one file per schema; the old shared `index.sqlite` is never opened) — the one codexclaw surface that is user-level rather than project-local `.codexclaw/`, because sessions span all projects (`devlog/_fin/260702_codex_recall/20_wp2_index.md`). `src/index-db.ts` owns the schema (msgs content table + trigger-synced `msgs_fts` unicode61 and `msgs_tri` trigram external-content FTS5 tables; a file with another schema is refused and left unchanged, and `--rebuild` replaces any but a newer one). `src/ingest.ts` re-ingests only files whose (mtime,size) changed, prunes vanished files, caps stored messages at 4KB (tool outputs 1KB), and holds the index under a byte budget (default 48MB, oldest-active sessions trimmed to metadata; devlog/_plan/261022_memory_size_budget). `src/index-search.ts` compiles the WP1 filter set to SQL — trigram MATCH for >=3-char words (substring semantics, CJK-capable), LIKE fallback below — with refresh-on-query keeping results live (measured: full build 1,533 files/326k msgs in ~161s once; queries ~20-40ms full-history vs 2-16s scans; ~2.1GB disk). `--scan` forces the JSONL path; index failure degrades to scan with a warning; `~/.codex` stays read-only either way.

### `components/pabcd-state`

The IPABCD file-state engine and the loop commands. `src/state.ts` owns `Phase = "IDLE" | "I" | "P" | "A" | "B" | "C" | "D"`, `.codexclaw/sessions/<sessionId>.json`, and `.codexclaw/ledger.jsonl`. `src/fsm.ts` defines `nextPhase()`, legal entry checks, attest-gated A->B and C->D flag flips, and D->IDLE cycle close. `src/session-resolve.ts` verifies `CODEX_THREAD_ID` for every state-writing verb, creates missing IDLE state and names work the session has in another directory. `src/plan-gate.ts` checks the plan unit and the research record at P->A. `src/recovery-card.ts` prints `cxc loop status`, and `src/completion.ts` decides `cxc loop finish`. `src/cli.ts` dispatches all verbs.

Supporting files include `attest.ts` for evidence validation, `goalplan.ts` for the durable plan, `receipt-cli.ts` for test receipts, `scan-cli.ts` / `interview.ts` / `triage.ts` for interview records and readiness, and `freeze.ts` / `freeze-cli.ts` for freeze manifest handling. `cli.ts` exits silently for the old `hook` argument for one release, for sessions that were open during the upgrade.

### `components/provider-bridge`

opencodex detection, not opencodex management. `src/detect.ts` resolves whether `ocx` is on PATH and parses read-only `ocx status --json` into `provider`, `native`, or `error` status. `src/cli.ts` is the `cxc provider` entry. It explicitly does not run `ocx ensure`, `ocx sync`, or mutate Codex config.

### `components/skill-search`

External skill-catalog discovery. Searches the jaw (cli-jaw-skills, first-class default),
ClawHub, and Hermes catalogs so a capability that is not installed can still be found and
loaded on demand via `cxc skill search` / `cxc skill show`. Read-only against remote catalogs;
the adapter preamble applies on load and `cxc-dev` discipline wins on conflict.

### `components/subagent-config`

Per-role subagent model, reasoning-effort, and prompt configuration. `src/store.ts` reads/writes `.codexclaw/subagents.json` atomically for `explorer`, `reviewer`, `executor`, and `architect`, defaulting each role to the main Codex model with inherited effort (`effort: null`; valid overrides are the catalog-supported values low/medium/high/xhigh). `src/catalog.ts` builds a selectable model catalog from the native Codex cache allowlist plus optional ocx-backed model ids, with native models first. `src/mcp.ts` serves a stdio MCP server with `subagents_get`, `subagents_set`, and `catalog_list` tools. `src/dispatch-contract.ts` holds the typed DispatchPacket/DispatchReceipt contract (#17): verifier coverage for receipts (#276) and a pure verifier-effects preflight (#277); no runtime path calls it yet.

---

## Skills Map

codexclaw skills live under `plugins/codexclaw/skills/`. Their `agents/openai.yaml` `interface.display_name` values are the user-facing `$` autocomplete names; folder names are implementation paths. The implicit-visible set is `{dev, search, interview, pabcd, recall, loop, dev-design}` (`dev` alone carries always-on body discipline). All other `dev-*` routers and the remaining skills are on-demand and explicitly invokable.

| Skill display name | Folder | Role |
|--------------------|--------|------|
| `cxc-dev` | `skills/dev/` | always-on development discipline: classifier, modularity, verification, safety |
| `cxc-pabcd` | `skills/pabcd/` | Codex-native IPABCD workflow discipline |
| `cxc-interview` | `skills/interview/` | explicit I-phase entry and continuous contradiction-interview contract |
| `cxc-loop` | `skills/loop/` | research-first loop over PABCD cycles, completed by `cxc loop finish` |
| `cxc-dev-architecture` | `skills/dev-architecture/` | module boundaries, circular deps, coupling, validation placement |
| `cxc-dev-backend` | `skills/dev-backend/` | API/server/database/backend operations guidance |
| `cxc-dev-data` | `skills/dev-data/` | pipelines, ETL/ELT, SQL, schema/data quality |
| `cxc-dev-debugging` | `skills/dev-debugging/` | root-cause debugging method |
| `cxc-dev-design` | `skills/dev-design/` | finding a direction, planning the page as a film with one subject, fixing three different placements before the build and comparing them before polish (`scripts/placements.mjs`), choosing a typeface from a sheet, finishing the whole scroll with fresh eyes, copy, UI/frontend build, WCAG 2.2 AA verdicts, visual audit loop, lint |
| `cxc-dev-testing` | `skills/dev-testing/` | test strategy, QA, CI gates |
| `cxc-qa` | `skills/qa/` | manual surface-driving QA gate: evidence matrix, adversarial classes, teardown receipts |
| `cxc-dev-code-reviewer` | `skills/dev-code-reviewer/` | review verdicts, findings, risk assessment |
| `cxc-dev-security` | `skills/dev-security/` | auth, secrets, validation, supply-chain/security review |
| `cxc-dev-devops` | `skills/dev-devops/` | containers, deploy, IaC, SRE/release surfaces, native desktop acceptance; `scripts/verify-lipo-command.mjs` is the behavioral lipo oracle (inventory.mjs counts shipped skill scripts) |
| `cxc-dev-scaffolding` | `skills/dev-scaffolding/` | project/module scaffolding and structure audits |
| `cxc-search` | `skills/search/` | current/public lookup ladder and Korean search intent guard |
| `cxc-recall` | `skills/recall/` | past-session chat/memory recall before asking the user to repeat context |
| `cxc-ast-grep` | `skills/ast-grep/` | AST-aware search/codemods using `sg` |
| `cxc-repo-map` | `skills/repo-map/` | files of a folder with the symbols they define (vendored RepoMapper, tree-sitter) |
| `cxc-lunasearch` | `skills/lunasearch/` | cheap parallel public-web discovery lane that hands proof back to `cxc-search` |
| `cxc-worktree-guardian` | `skills/worktree-guardian/` | Codex-app managed-worktree identity safety: adopt-in-place renaming, never delete/recreate. Guidance only |
| `cxc-dev-visualizer` | `skills/dev-visualizer/` | render and inspect Mermaid/diagram artifacts |
| `cxc-kwrite` | `skills/kwrite/` | Korean long-form writing and revision protocol |
| `cxc-remote` | `skills/remote/` | Telegram and Discord bridge setup |

The `dev` hub routes by change surface toward on-demand `dev-*` skills. `allow_implicit_invocation` controls auto-rendered skill visibility, while explicit `$skill` / path mention still works unless a skill is disabled. Codex 0.176 and later omit descriptions from the model's skill list by default, so documents tell users to name a skill. The six redirect folders were removed on 2026-12-26. `port-provenance.json` lists them under `retired`.

Stack awareness (`DEV-STACK-06/07`) belongs to `skills/dev/references/stacked-prs.md`,
not exclusively to DevOps. The agent inspects native membership and CI on demand. DevOps remains on-demand and points to the same owner.

---

## Lifecycle hooks

None. The manifest declares `"hooks": {}` and the payload has no `hooks/` folder. `scripts/build.mjs`, `cxc doctor`, `inventory.mjs` and `test/no-lifecycle-hooks.test.mjs` refuse any other state. The public list of the protections that ended is `docs-site/src/content/docs/reference/hooks.md`. The former handlers and the reason for each deletion are in `devlog/_plan/261224_hookless_loop/030_remove_hooks.md`.

---

## Quality Gate (E8)

`plugins/codexclaw/scripts/gate.mjs` (run via `npm run gate`, enforced by
`plugins/codexclaw/test/gate.test.mjs` so `npm test` fails on drift) holds these checks:

- `checkStatusSync`: every `mvp_hard/000_INDEX.md` ledger row's **decision-state** must equal
  the leading `Status:` token of its loop doc (the two-axis legend, `132_L13.2`, makes the
  loop-doc leading token the decision axis; parentheticals express impl and are not parsed).
  Status tokens are a LOCKED enum (`DONE|FROZEN|PLANNED|ANALYZED|DEFERRED|BLOCKED|PROPOSED|PARTIAL`).
  Rows decomposed inside a shared doc (L15/L16/L17 → `141`) are allowlisted in `NO_OWN_DOC`.
  L20 has its own loop doc (`200_L20_gap_register.md`) and is validated directly, not allowlisted.
- `checkForbiddenClaims`: NARROW false-enforcement phrases in `skills/**/SKILL.md` (e.g.
  "hook automatically loads the X skill") are violations unless the line carries a trailing
  `<!-- gate-ok: <reason> -->` escape for a claim that is true for another host.
- `checkInventory`: the skills, components and empty hook declaration match `inventory.json`, and the
  README badges match the payload.
- `checkPromptArchitecture`: sizes, links and rule ownership from [`70_prompt_architecture.md`](70_prompt_architecture.md).

Test-script asymmetry (C9): the root `package.json` `test` glob is the single source of test
discovery; it already globs every component `test/` dir. Component packages do NOT each carry a
local `test` script by design — the root glob covers `provider-bridge`/`subagent-config` even
though they have no package-local `test` script. This asymmetry is intentional, not drift.

---

## CLI Surface

`package.json` exposes both `codexclaw` and `cxc`, with `cxc` as the preferred short alias. `bin/codexclaw.mjs` is a small delegator. It owns the top-level agent-oriented help contract: `cxc help`, `cxc --help`, and `cxc -h` print grouped usage and recovery notes, while unknown top-level commands exit non-zero with a `cxc --help` hint.

| Command | Delegates to | Notes |
|---------|--------------|-------|
| `cxc enable` | `components/config-guard/dist/cli.js enable` | activates declared Codex feature flags; a soft flag that cannot be enabled warns on stderr with its impact and recovery commands |
| `cxc uninstall` / `cxc disable` | `components/config-guard/dist/cli.js disable` | reverts only flags codexclaw enabled when safe |
| `cxc status` | `components/config-guard/dist/cli.js status` | prints declared feature enabled/disabled state |
| `cxc doctor` | `components/cxc-ops/dist/cli.js doctor` | plugin health report: payload files, feature flags, session state, recall index |
| `cxc reset` | `components/cxc-ops/dist/cli.js reset` | scoped `.codexclaw/` cleanup |
| `cxc chat-search` | RETIRED (D1', L13/WP1) | removed; native `thread/search` has no CLI/agent surface = non-goal; use `cxc-search` |
| `cxc chat search` | `components/recall/dist/cli.js chat search` | read-only recall over `~/.codex` rollout JSONL (owner re-scope 2026-07-02; not the retired app-server wrapper) |
| `cxc memory status` | `components/recall/dist/cli.js memory status` | read-only jobs snapshot; effective extraction route and startup guard remain explicitly unknown |
| `cxc memory search` | `components/recall/dist/cli.js memory search` | read-only search over `~/.codex/memories` + `stage1_outputs` |
| `cxc gui` | `plugins/codexclaw/gui` via `npm run dev` | starts the Vite dashboard when deps exist |
| `cxc orchestrate` | `components/pabcd-state/dist/cli.js orchestrate` | agent-gated terminal phase control over the same `.codexclaw/` session files; supports `help`/`--help`/`-h`; explicit-session text output includes current phase context |
| `cxc freeze` | `components/pabcd-state/dist/cli.js freeze` | freezes the interview plan + writes the goal-activation handoff manifest at `.codexclaw/interview/freeze.json` |
| `cxc metric` | `components/pabcd-state/dist/cli.js metric` | records/shows objective metrics for emergence-harness loops |
| `cxc divergence` | `components/pabcd-state/dist/cli.js divergence` | records divergence mode and candidate archive state |
| `cxc loop` | `components/pabcd-state/dist/cli.js loop` | goalplan verbs, plus `status` (position and next command) and `finish` (`LOOP DONE` or the reasons) |
| `cxc goalplan` | `components/pabcd-state/dist/cli.js goalplan` | deprecated alias dispatching the same full verb set as `cxc loop` |
| `cxc bg` | `components/bg-wake/dist/cli.js` | background jobs; `drain` returns this session's results, `--adopt` takes those of others |
| `cxc subagents` | `components/subagent-config/dist/cli.js` (list/get/set) | reads/writes the per-role `.codexclaw/subagents.json` model+effort+prompt config |
| `cxc subagents dispatch` | `components/subagent-config/dist/fallback-dispatch-cli.js` | records main-owned claims and outcomes; provider failures and explicit `task_failed` evidence use bounded handoff after child reconciliation; never invokes a model itself |
| `cxc provider` | `components/provider-bridge/dist/cli.js` (detect) | read-only ocx provider detect/status; never mutates provider state |
| `cxc serve` | `components/messenger-bridge/dist/cli.js serve` | runs the loopback bridge server for the GUI, JSON API, and messenger adapters |
| `cxc service` | `components/messenger-bridge/dist/cli.js service` | installs, uninstalls, or reports the macOS launchd daemon for `cxc serve` |
| `cxc map` | `skills/repo-map/scripts/repomap.py` via the bootstrap ladder in `plugins/codexclaw/bin/repo-map.mjs`, shared by both dispatchers (env override > `uv run` > `~/.codexclaw/venvs/repomap` > bare `python3`) | files with their symbols; first skill-owned Python subcommand — vendored upstream script, so no TS component/dist build; `--help` bypasses the ladder (dep-free); degrades to an install hint without Python deps |

`cxc reset` is an ops cleanup command for `.codexclaw/` state/generated files. `cxc orchestrate reset`
is the PABCD phase reset command; keep the two meanings distinct when writing docs or tests.

---

## State Model

Runtime project state is file-based and rooted at the working directory:

```text
.codexclaw/
  sessions/
    <sessionId>.json
  ledger.jsonl
  subagents.json
  interview/
    freeze.json
  interviews/
    <sessionId>.jsonl
```

`sessions/<id>.json` follows the `State` shape from `components/pabcd-state/src/state.ts`: `phase`, `sessionId`, `slug`, `updatedAt`, `flags`, `supersededBy`, `interview`, and the cycle records `planUnit`, `cycleWorkPhaseId`, `phaseEntrySource`, `checkEpoch` and `dcloseRecovery`. Reads are strict reconstruction: unknown fields are dropped, including those that only the former hooks used, invalid phase values fall back to default state, and the interview flag is derived from the normalized interview tracker.

The phase enum is `IDLE/I/P/A/B/C/D`. `IDLE` is the closed/rest state. `I` through `D` are work phases. `D` is a transition phase that closes the current work-phase back to `IDLE`; it is not the resting state. In `fsm.ts`, `nextPhase(D)` returns `IDLE`, while `nextPhase(IDLE)` returns `null` because callers choose the next entry explicitly.

`ledger.jsonl` is the append-only audit-trail target exposed by `appendLedger()`. Every
CLI phase transition appends one entry. A P->A entry also records the accepted research.

`subagents.json` is owned separately by `components/subagent-config/src/store.ts` and stores role-level model/effort/prompt selection. It is not part of the PABCD phase session JSON.

`interview/freeze.json` is the per-session interview-plan freeze manifest written by `cxc freeze` (`components/pabcd-state/src/freeze.ts`); on a plan-hash mismatch the plan must be re-frozen before proceeding. `interviews/<sessionId>.jsonl` is the append-only Interview ledger of questions, answers and scan rounds written by `cxc scan record` (`components/pabcd-state/src/interview-ledger.ts`, `state.ts`).

---

## Subagents

Native architect registration is owned by
`components/subagent-config/src/role-registration.ts`: `cxc subagents register architect`
explicitly publishes its canonical prompt, with
managed-file preservation. The shared registrar also supports executor. Registration
omits model/effort pins; architect CXC settings remain independent. Verify a fresh
session exposes architect before native typed dispatch; no explorer/reviewer alias fallback.
When the live schema has no `agent_type`, V1 instead carries `CXC-ROLE: architect`
in its supported message/text-items, with dev/dev-architecture attachments and
explicit read-only, no-child and no-goal/FSM constraints. This supported logical
role needs no exception approval or registration and does not claim native sandbox
isolation. A typed schema missing architect still has an unmet native setup requirement.

Subagent role TOMLs live under `plugins/codexclaw/agents/`: `explorer`, `reviewer`, `executor`, and `architect`. They are canonical prompt sources, not auto-registered plugin roles. Codex plugin manifests have no field for agents; the main agent puts the role prompt into the message for logical roles and explicit registration for the independent native `architect` role. The native mappings below apply only when the live schema exposes them; write scopes remain task constraints on untyped V1.

| Role | Codex `agent_type` | Writes | Purpose |
|------|--------------------|--------|---------|
| `explorer` | `explorer` | no | read-only codebase investigation with file evidence |
| `reviewer` | `explorer` | no | adversarial plan/diff review with PASS/FAIL blockers |
| `executor` | `worker` | scoped yes | bounded implementation inside an assigned write scope |
| `architect` | `architect` | no | design proposals and executable-plan reflection; main owns decisions |

The subagent config component selects per-role model, effort and prompt overrides; default mode inherits the main Codex model. Architect attaches the existing `dev` and `dev-architecture` skills. Plans that meet ARCHITECT-SCOPE-01 and changed-decision rechecks follow `skills/pabcd/references/phase-plan.md`, `phase-audit.md` and `delegation.md`; `plan-output.md` records the consultation and main's answers. These are agent-followed instructions. The one runtime part of P is the research entry that P>A checks (RESEARCH-GATE-01, `components/pabcd-state/src/plan-gate.ts`).

---

## Planning Tracks

`devlog/_fin/mvp_res/` is the canonical shipped MVP ledger. It records L1-L28 as DONE, including state engine, directive hook, goal gate, dev router skills, subagent roles, install activation, provider bridge, subagent config, model catalog, and GUI subagent page. L29-L31 are deferred/planned future work.

`devlog/_fin/mvp_hard/` is the parity-hardening lane after the MVP. It documents the gap between codexclaw's `$cxc-*` + hook UX of that time and cli-jaw/jawcode-style explicit PABCD phase control. Its locked constraints are important: no codex-rs fork, no plugin slash commands, no external orchestrator, file-based state only.

The L14 hardening design (subagent skill routing + loop/goal handoff) has largely shipped: its
root-cause diagnosis lives in `devlog/_fin/mvp_hard/140_L14_loop_goal_routing_followup.md`, its
fix shape is the design SOT at [`10_subagent_skill_routing.md`](10_subagent_skill_routing.md), and
the work landed across L14-L19 (all `DONE | DONE`, its hook parts removed on 2026-12-25) — including the E5 spawn-attachment builder (L15),
the E3 PreToolUse mention normalizer (L15.2), and the forward `GOAL_ACTIVATION_DIRECTIVE`
bridge (`cxc freeze`). One piece stays deferred by design: the **reverse** goal-active auto-arm path
("set a goal → loop runs" without a separate orchestrate trigger). The most recent lane is **L20**,
the L1-L19 full-span gap-remediation loop (`devlog/_fin/mvp_hard/200_L20_gap_register.md`).

---

## Boundary Rules

- codexclaw is loaded by Codex; it does not replace Codex.
- codexclaw registers no lifecycle hook. It neither adds context to a prompt nor denies a tool call.
- codexclaw state is project-local `.codexclaw/`, not a jaw server database; user-level
  `~/.codexclaw` may hold rebuildable derived caches only (recall FTS index, ast-grep runtime).
- `ocx` is optional provider infrastructure; codexclaw's provider bridge is detect-only.
- `$cxc-*` names are skill mentions/autocomplete; they are not slash commands.
- `cxc` is a local CLI alias for plugin ops, not a server API.

---

*Last updated: 2026-12-26. Grounded in `README.md`, `plugins/codexclaw/.codex-plugin/plugin.json`, component `src/` files, skill metadata, subagent TOMLs, `devlog/_fin/mvp_res/000_INDEX.md`, `devlog/_fin/mvp_hard/000_INDEX.md`, `devlog/_fin/mvp_hard/141_L14_L19_contradiction_patch_plan.md`, `structure/00_philosophy.md`, `structure/10_subagent_skill_routing.md`, `structure/20_pabcd_dispatch_doctrine.md`, `structure/30_contradiction_register.md`, `structure/40_enforcement_methods.md`, and opencodex + cli-jaw `structure/` files.*


The lane packet validator distinguishes pre-creation `dispatch`, observed creation
with unresolved canonical ID (`pending`), and canonical `bound` addresses. Pending
records retain creation metadata but cannot supply a tool address or authorize a
second creation. The validator is a local contract check, not a host ID resolver.

With `--council` (LANE-COUNCIL-01, `scripts/lane-council.mjs`, after Quorum) the same
script gives each `dispatch` lane of a valid set deterministic CEO, Reviewer, QA and CSO
stances: duplicate objectives reject, near duplicates and undeclared outbound actions
(`authority.merge/push/openPr`, `authority.outbound`) hold. It is an advisory preflight,
the same tier as the validator. No hook starts it: the coordinator runs the command.
