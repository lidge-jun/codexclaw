# Working on codexclaw

Branch from `dev` and open pull requests against `dev`. Only a maintainer promotes `dev` to `main`.
Sign off every commit (`git commit -s`).

## Governance (Poteto 5-Layer Pyramid + PABCD)

1. **Codebase/API > Static analysis & ratchets > Runtime verification > Minimal prose > Human review.**
2. **Autonomy inside PABCD**: keep C0/C1 zero-ceremony; scale `P -> A -> B -> C + C-Gate -> D`, research, and independent review with risk (C2–C4). Apply [Family Invariants](plugins/codexclaw/skills/dev/SKILL.md#family-invariants).
3. **Subtract before adding**: inline 1-line pass-through wrappers, delete single-re-export shims, migrate callers and delete legacy internal APIs in the same wave.
4. **Comments (default 0, max 4 lines)**: keep only licenses, external/platform/protocol constraints, `@WARNING` invariants, justified single-rule suppressions (`-- <reason>`), public API contracts, or issue/RFC links. Never strip pre-existing invariant comments outside your change.
5. **Tests — Orca 7-Whitelist Keep Bar (default 0 new permanent tests)**: prove every fix first (existing check or temporary probe). Retain permanent cases ONLY for uncovered high-cost invariants: **(1)** security/auth/secrets/sandbox, **(2)** wire/parser/serialization/schema migration, **(3)** persistence/DB integrity/atomic write/recovery, **(4)** destructive-action guards, **(5)** concurrency/FSM/order invariants, **(6)** cross-platform OS/path/symlink/encoding, **(7)** golden E2E journeys. Everything outside (copy/badge/markup/snapshot/wiring/shallow duplicate) is deleted at file level. Every retained test must pass Two-Edit (break behavior -> red; refactor internals -> green). C-Gate reviewers never veto deleting non-whitelist tests as a "coverage drop".
6. **Instruction-injection heuristics**: keep `AGENTS.md <= 80` lines; put fix instructions inside linter/type/CLI diagnostics (error-message-as-prompt) instead of prose; keep every `SKILL.md <= 7,900B` (Codex 8KB cutoff) with 1-link lazy L4 routing and only eval-proven implicit skills; prompt outcomes & reversibility boundaries, never step choreography; delete prose once promoted or obsolete.
7. **Shrink-only budgets**: code lines excluding blanks/comments <= 500 (TS/JS), 600 (MJS), 800 (tests); functions <= 200 lines and <= 40 branches. Oversized paths freeze at baseline and only shrink.
8. **Recurring mistakes (2x threshold)**: run `$cxc-correct` to promote into architecture, lint, or a red/green fixture, then drop duplicate prose.

## Rule-Enforcer Table

| Rule | Enforcer (E8) |
|---|---|
| Comments, wrappers, re-export shims, test slop, size caps, prod-only unused exports & import cycles | `cxc lint --files` / `--exports` & `.github/scripts/check-diff.mjs` |
| Oversized file/function/skill-script freeze & dual-policy base anti-tamper | `cxc lint --check`, `npm run gate`, `.github/scripts/run-trusted-base-policy.mjs`, CI `gates` job |
| Promoted recurring-mistake red/green fixtures (incl. downstream `.codexclaw/corrections/`) | `cxc correct --check` & `npm run gate` |
| Prompt eager-context budgets (`<= 7,900B` per `SKILL.md` for Codex 8KB cutoff), single-link routing, orphan & overlap checks | `check-prompt-architecture.mjs` & `npm run gate` |
| Markdown-only tracked `devlog/` + aggregate Markdown byte ceiling | `checkDevlogHygiene` & `npm run gate` |
| Zero lifecycle hooks & fresh compiled `dist/` | `npm run build`, `npm run gate`, `packaging.test.mjs` |
| PABCD phase order, research record & fresh test receipt | `cxc orchestrate`, `cxc receipt test`, `cxc loop finish` |

## Commands

Use Node.js 24 from the repository root.

- `npm ci` installs everything except `docs-site/` (own lockfile).
- `npm run build` compiles each component's `src/*.ts` to `dist/*.js`.
- `npm run gate` runs inventory, forbidden-claims, status-sync, prompt-architecture, size-ratchet, `/correct` fixtures, and `devlog` hygiene checks.
- `node plugins/codexclaw/bin/cxc.mjs lint --check` / `--files <paths>` / `--exports` / `--lower` runs zero-dep discipline lint, prod-only unused-export/cycle checks, and shrink-only ratchets.
- `node plugins/codexclaw/bin/cxc.mjs correct --check` verifies promoted correction fixtures (auto-discovers downstream `.codexclaw/corrections/registry.json` when present).
- `node plugins/codexclaw/bin/cxc.mjs pr-wait <pr> --until green|ready|any-change` polls PR checks/review state bound to a head SHA via `gh`.
- `node .github/scripts/run-trusted-base-policy.mjs origin/dev HEAD` runs Dual-Policy CI verification (trusted base policy first, then HEAD policy) on PR and push diffs.
- `npm test` runs the whole suite; `node plugins/codexclaw/scripts/test.mjs "<glob>"` runs a focused slice safely in scratch homes (never call bare `node --test` on component tests).

## Traps

- `dist/` is the shipped product. After any `src/` edit, run `npm run build` and commit both (`git add -f` for new `dist/` files).
- `plugins/codexclaw/` ships with zero `node_modules`: keep all shipped scripts (`bin/`, `scripts/`, `components/`) strictly `node:*`-only.
- `inventory.json` is generated by `node plugins/codexclaw/scripts/inventory.mjs --write` (updates EN/KO/ZH README badges). Pass `--tests <n>` from the `tests` line of a full run, never `pass`.
- Pin wording in tests ONLY for wire keys, markers, CLI flags, owner pointers, and boundary messages — never general prose.
- `npm test` names each `.github/scripts` test explicitly in `package.json`; add new ones there.
- Keep `README.md`, `README.ko.md`, and `README.zh.md` in step.

## Where things live

- `devlog/_plan/<YYMMDD>_<name>/` holds compact Markdown-only plans (`000_plan.md` default via `cxc plan init <slug>`).
- `structure/` describes the current design; update together with code.
- `plugins/codexclaw/` is what users install. Root `bin/` and `cli/` exist only in a checkout.
