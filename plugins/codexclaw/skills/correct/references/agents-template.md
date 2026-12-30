# Repository Agent Discipline Template & Instruction Heuristics

Drop the template below into a repository's `AGENTS.md` and bind every row in the Rule-Enforcer Table to a live command.

## How to Inject Instructions Heuristically (Modern Harness Rules)

1. **Layer before writing prose**: Codebase/types -> `cxc lint`/ratchets/CI -> runtime tests -> minimal prose -> human review. Delete any prose line the moment a mechanical check enforces it.
2. **Error-message-as-prompt**: Put the exact replacement file, API, or command inside the linter/type/CLI error message so the model pays 0 context tokens until it actually hits the rule.
3. **Budget eager context**: Keep `AGENTS.md <= 80` lines (commands, invariants, traps, Rule-Enforcer table only — zero motivational filler). Keep every `SKILL.md <= 7,900B` (Codex `0.180.0` 8KB truncation safe) with 1-link-per-row lazy L4 references (`<= 16 KiB` each).
4. **Eval-gated implicit skills**: Keep `allow_implicit_invocation: true` ONLY for 4–6 core skills that beat native tools under `omit_skill_descriptions = true`; demote any 0%-hit skill (e.g. when host native web search wins) to explicit `$skill` invocation.
5. **Outcome-first + Reversibility split**: Specify verified outcomes and non-negotiable invariants, not step-by-step choreography. Grant autonomy on reversible local/branch choices; gate only irreversible boundaries (`push`/`merge`/`delete`/`prod`) and risk-scaled `C3/C4` audits.
6. **Model-upgrade pruning ("Earn Its Place")**: Re-evaluate prose rules on major model upgrades; drop any instruction that no longer improves on a plain prompt.

## Drop-In `AGENTS.md` Template

```md
# Working on <repo>

Follow the 5-layer pyramid: **Codebase/API > Static analysis & ratchets > Runtime verification > Minimal prose > Human review**.
Prefer high-autonomy execution inside PABCD (`P -> A -> B -> C + C-Gate -> D`): keep C0/C1 zero-ceremony; scale research, compact `000_plan.md`, and independent audit with risk (C2–C4).

## Commands
- Build / Typecheck: `<build cmd>` / `<typecheck cmd>`
- Lint & ratchets: `cxc lint --check` / `cxc lint --files <paths>` / `cxc lint --exports`
- Correction fixtures: `cxc correct --check`
- Focused test: `<focused test cmd>`

## Invariants
- **Subtract before adding**: inline 1-line pass-through wrappers, delete single-re-export shims, migrate callers and delete legacy internal APIs in one wave.
- **Comments (default 0, max 4 lines)**: keep only licenses, external/platform/protocol constraints, `@WARNING` invariants, justified single-rule suppressions (`-- <reason>`), public API contracts, or issue/RFC links. Keep existing invariant comments.
- **Tests — Orca 7-Whitelist Keep Bar (default 0 new permanent tests)**: prove fixes via existing checks or temporary probes. Retain permanent tests ONLY for: (1) security/auth/secrets/sandbox, (2) wire/parser/serialization/schema migration, (3) persistence/DB integrity/atomic write/recovery, (4) destructive-action guards, (5) concurrency/FSM/order invariants, (6) cross-platform OS/path/symlink/encoding, (7) golden E2E journeys. Delete non-whitelist bloat (copy/badge/markup/snapshot/wiring/duplicates) at file level. Every retained test passes Two-Edit (break behavior -> red; refactor internals -> green). C-Gate reviewers never veto deleting non-whitelist tests as a "coverage drop".
- **Size budgets (shrink-only)**: excl. blanks/comments <= 500 (TS/JS), 600 (MJS), 800 (tests); prod functions <= 200L and <= 40 branches. Oversized paths freeze shrink-only.
- **Recurring mistakes (2x)**: run `$cxc-correct` to promote into types, lint, or a red/green fixture, then delete replaced prose.

## Rule-Enforcer Table
| Rule | Enforcer |
|---|---|
| Comments, wrappers, shims, test slop, size caps, prod unused exports & cycles | `cxc lint --files` / `--exports` / dual-policy CI |
| Oversized file/function/export freeze & anti-tamper | `cxc lint --check` + trusted-base CI |
| Promoted recurring-mistake fixtures | `cxc correct --check` |
| Phase order, workClass lock, research record, fresh receipt | `cxc orchestrate` / `cxc receipt test` |
| Semantic behavior & Two-Edit compliance | Independent C-Gate review |
```
