# 000 hookless_loop: plan

codexclaw starts helper processes around every command and injects reminders at every session start. On a busy Mac
those hooks time out, and the protections they carry are skipped at that moment. The owner mainly uses `$loop`. This
unit removes the hooks, lets Codex's native goal keep the loop going, moves every check to the moment a phase changes,
and makes the loop research before it plans. It also protects the recall index from an older sibling plugin and gives
dev-design a process for finding a fresh direction.

## Loop-spec

- **Archetype:** satisfy-spec, multi-cycle, docs-first.
- **Trigger:** owner requests of 2026-12-24 (hook timeouts, research before planning, generic design output).
- **Goal:** criteria c-1 to c-7 in the bound goalplan.
- **Non-goals:** push, PR, release, live install, user config changes, other repositories, messenger-bridge features.
- **Verifier:** `npm run build`, `npm test`, `npm run gate`, `node plugins/codexclaw/scripts/check-prompt-architecture.mjs`,
  `node plugins/codexclaw/scripts/inventory.mjs --check`, plus the fixtures named in each phase document.
- **Stop condition:** all criteria carry fresh evidence and the final review has no unresolved blocker.
- **Expected terminal outcomes:** DONE, BLOCKED, NEEDS_HUMAN. NOOP is ruled out by the evidence below.
- **Escalation:** anything outside the worktree, or a protection whose loss was not disclosed here.
- **Resource bounds:** none stated, host limits apply. Heavy builds stop below 40 GB free disk.

## Evidence

| Observation | Value | Source |
|---|---|---|
| Hook timeouts in GOAT thread logs | 229, of which 187 on 2026-12-24 | local log count |
| Share from the two per-command hooks | 180 | same |
| Exec calls, 2026-12-10 to 12-24 | 63,852 in 1,208 sessions | Codex rollouts |
| Visible effects of the per-command and edit hooks | 5 advisories, 3 contexts, 6 blocks, 0 worktree-deletion blocks | marker count, other wording may be missed |
| Loop arming text | 92 times in 88 sessions | same |
| Stop continuation text | 9 times in 4 sessions | same |
| Codex 0.180.0 hashes the whole plugin root before each plugin hook, inside its timeout | 1,300 files, 11.8 MB | `codex-rs/hooks/src/engine/plugin_fingerprint.rs`, `command_runner.rs` |
| Recall index emptied 2026-12-24 11:51 KST | schema 3 replaced by schema 2, 0 rows | index file, session banners |

External research is summarized in [001_research.md](001_research.md). The architect consultation is in [002](002_architect_consultation.md).

## Alternatives

| Option | Load per command | Why not chosen, or why chosen |
|---|---|---|
| Merge 32 handlers into 8 and split a small hook plugin | one process plus a small hash | Still depends on scheduling under load, needs a second plugin and renewed approval |
| MCP-tool hooks against the running server | no process, full hash remains | Hash still runs per event, MCP availability becomes a new failure mode |
| **Zero hooks: native goal, CLI checks, skill text** | **none** | Chosen. Loses automatic blocking of memory writes and worktree deletion, which fired rarely |

## Decisions

| ID | Decision |
|---|---|
| D1 | The manifest registers no lifecycle hook and states that explicitly, so Codex cannot fall back to a default hooks file. |
| D2 | Hook declarations, hook-only handlers and their tests are deleted. Pure logic still used by the CLI stays. |
| D3 | Mutating `cxc` verbs resolve the session from `CODEX_THREAD_ID` when `--session` is omitted, verify it as `session current` does, and create a missing IDLE state. An explicit mismatching id is refused. |
| D4 | `cxc loop finish` evaluates completion strictly: it needs a bound plan, refuses on unexpected errors, and never counts a PR record towards completion (A2, audit B1). Success prints one line starting `LOOP DONE`. The loop skill puts that line into the goal objective as a completion condition. |
| D5 | `cxc loop status` prints a short recovery card: phase, active work-phase, unmet criteria, next command. The loop skill runs it at the start of each goal turn and after compaction. |
| D6 | The current recall schema uses its own file name. The old shared file is neither migrated in place nor deleted. An older build can only affect its own file. |
| D7 | P>A requires a research entry: size, plus either a record with opened sources, alternatives and changed decisions, or a skip reason. |
| D8 | Session-start notices become `cxc doctor` findings or on-demand commands. Nothing is injected into every session. |
| D9 | Every protection listed in [002](002_architect_consultation.md) ends and is documented, with optional user-level Codex rules and permission profiles and their known gaps. |
| D10 | No opt-in hook pack. One supported path is easier to keep correct. |
| D11 | No reference to trygoat.ai in any shipped skill. |

## Work-phase map

| Phase | Document | Consumes | Produces |
|---|---|---|---|
| wp0 | this unit | research | audited roadmap |
| wp1 | [010](010_recall_index.md) | none | isolated index, doctor finding |
| wp2 | [020](020_hookless_runtime.md) | wp1 doctor surface | D3, D4, D5 working while hooks still exist |
| wp3 | [030](030_remove_hooks.md) | wp2 CLI replacements | D1, D2, D8, D9, ratchet |
| wp4 | [040](040_research_gate.md) | wp2 loop text, wp3 clean skills | D7, research-first P and loop |
| wp5 | [050](050_dev_design.md) | wp4 research routing | fresh direction process |
| wp6 | [060](060_docs_and_verification.md) | all | docs, inventory, final evidence |

Order follows dependencies: replacements exist before the hooks that they replace are removed.

