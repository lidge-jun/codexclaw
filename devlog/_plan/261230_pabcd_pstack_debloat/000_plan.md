# 000 — PABCD-Plus Harness Overhaul, Self-Debloat & Multi-Host Deploy

Preserve codexclaw's CLI-enforced PABCD skeleton (`P -> A -> B -> C + C-Gate -> D`, `RESEARCH-GATE-01`, A-Gate, C-Gate) while surpassing `cursor/plugins/pstack` via zero-dependency shipped mechanical lints, per-path shrink-only ratchets, a `/correct` fixture-backed promotion loop, a compact `devlog` system, full skill/code/test debloat, and deployment across Codex, Antigravity, and `lidgeclaw`.

- Request: User + GOAT2GOAT explicit directive (owner-approved deletion of tracked `devlog` bloat, skill/test debloat, and multi-host deploy). Kind: meet a spec + improve bloat/speed scores.
- Class: **C4** (shared contracts, CI workflows, state/plan gates, tracked bloat deletion, multi-host deploy).
- Branch: `feat/pabcd-pstack-debloat` off `dev` (carries `goat/8972511d` `b442a980..58f4493d`; every commit signed off with `git commit -s`).
- Done when:
  1. `npm run build` exits 0; all `dist/` files fresh and git-tracked.
  2. `npm run gate` exits 0 (inventory, forbiddenClaims, statusSync, tightened promptArchitecture, new `lintDiscipline`, `checkCorrections`, `devlogHygiene`).
  3. Standalone payload smoke (temp copy of `plugins/codexclaw/` with NO `node_modules`) runs `node bin/cxc.mjs lint --help`, `node bin/cxc.mjs lint --files bin/cxc.mjs`, and `node bin/cxc.mjs correct --check` exiting 0.
  4. `node .github/scripts/check-diff.mjs origin/dev HEAD` exits 0.
  5. `npm test` exits 0 with 0 failures, leaner/faster than baseline (`231` files / `48,899L` / `212.5s`), preserving all FSM/security/protocol/parser coverage.
  6. Skill Markdown cut from `1,596,452B` to `<= 500,000B` (>=68% cut) with hard L3+L4 ratchets; tracked `devlog/` cut from `73MB` to `<= 13MB` (zero tracked non-Markdown artifacts).
  7. Independent C-Gate audit (`PASS`), deployed to Antigravity (`~/.gemini/config/skills/`) and `lidgeclaw` (passing `build`/`gate`/`test`/`check-claudeclaw`/`global-install.sh --status`), and final external `aside exec` audit (`PASS`).
- Research: [001_research.md](001_research.md) (deep, 5 lanes).

## Work-Phase Map (Dependency Order)

| WP | Doc | Scope | Depends on |
|---|---|---|---|
| WP1 | [010_wp1.md](010_wp1.md) | Zero-dep `lint-discipline.mjs`, shrink-only `size-ratchet-baseline.json`, `/correct` skill + fixtures + `cxc lint`/`cxc correct` + atomic inventory/CLI test registration | — |
| WP2 | [020_wp2.md](020_wp2.md) | Compact `plan-cli.ts` (`--phases 0` default), inline research in `plan-gate.ts`, `checkDevlogHygiene` in `gate.mjs`, tracked `devlog/` non-MD purge + `emergence-html-structure.test.mjs` removal | WP1 |
| WP3 | [030_wp3.md](030_wp3.md) | Tightened `check-prompt-architecture.mjs` (L3+L4 hard ratchets, 0 `READER-DOC` exemptions), full 25-skill Markdown debloat (`1.60MB -> <=500KB`), PABCD-Plus docs sync | WP2 |
| WP4 | [040_wp4.md](040_wp4.md) | Codebase & test suite self-debloat (AI comments cleanup, `orchestrate-cli.ts` split, shrink-only baseline lock, prose/source-grep/duplicate test pruning & lint replacement) | WP3 |
| WP5 | [050_wp5.md](050_wp5.md) | Fresh full verification (`build`, `gate`, `test`, `smoke`, standalone payload check, `check-diff`), inventory `--tests <N>`, independent C-Gate audit | WP4 |
| WP6 | [060_wp6.md](060_wp6.md) | Multi-host deployment (Codex local, Antigravity `~/.gemini/config/skills/`, `lidgeclaw` clean branch + build/gate/test/install) + final external `aside exec` audit | WP5 |

## New Enforcement Surface Disclosure (`PLAN-BYPASS-NAMED-01`)

| Gate | Tier | Executing Surface | Known Bypass | Residual Risk | Wording Downgrade (what prose must NOT claim) | Final Enforcement Layer |
|---|---|---|---|---|---|---|
| `lint-discipline` (comments, size, fn/branch, wrappers, re-export shims, test slop, suppressions) | E8 | `npm run gate`, `cxc lint`, `.github/scripts/check-diff.mjs` (CI PR gate) | Editing `size-ratchet-baseline.json` in same PR; omitting `cxc lint` locally before CI | Semantic comment value or subtle behavioral test weakness not decidable by lexer | Never claim semantic code/test quality is "fully enforced"; state "static pattern & size check only; semantic review stays C-Gate" | CI `check-diff` + `gate` + C-Gate independent review |
| `check-corrections` (`/correct` fixture runner) | E8 | `npm run gate`, `cxc correct --check` | Weakening fixtures in same PR | New recurring mistakes not yet registered in `corrections/registry.json` | Never claim `/correct` auto-detects every mistake; state "verifies registered correction fixtures only" | CI `gate` + C-Gate review |
| `devlogHygiene` (ban non-MD files in tracked `devlog/`) | E8 | `npm run gate` | Placing binaries outside `devlog/` | Markdown-only bloat inside `_plan/` | Never claim repo-wide binary prevention; state "guards tracked `devlog/` only" | CI `gate` + PR diff review |
| Tightened `promptArchitecture` (L3+L4 hard caps + repo-wide total cap) | E8 | `npm run gate` | Raising cap constants in same PR | Semantic duplication across differently worded references | Never claim zero semantic overlap; state "structural byte, link, and rule-ID uniqueness check only" | CI `gate` + C-Gate review |

Design documents updated: `AGENTS.md`, `structure/40_enforcement_methods.md`, `structure/70_prompt_architecture.md`, `structure/80_state_layout.md`, `README.md`, `README.ko.md`, `README.zh.md`, `plugins/codexclaw/skills/README.md`.
