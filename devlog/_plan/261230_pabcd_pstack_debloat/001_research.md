# Research Record — PABCD-Plus Modern Harness & Debloat (2026-12-30)

## Lanes

| Question | Handle | Answer |
|---|---|---|
| Exact structure & enforcement model of `cursor/plugins/pstack` (`comment-sicko`, `/correct`, core principles, 5-layer pyramid)? | aside `IzclIeGTRsDEM4Df` | 643 files (60 skills, 2 agents, 0 hooks/lints). Strong `/correct` 2-occurrence 4-level ladder, 5-clause comment allowlist, Two-Edit test litmus, 5-layer pyramid; lacks shipped mechanical gates, Research Gate, A-Gate, and CLI-enforced PABCD FSM. |
| Exact mechanical rules & thresholds of `pingdotgg/t3code` and `stablyai/orca`? | explorer `thr_170648fc98de17fb8dc724b0029d8096` | T3: `no-low-value-comments` (<=4L, narration/divider/AAA/unlinked-TODO/dead-code/name-restatement bans + fix hints), `no-mock-soup`, PR test-delta advisory (`>=8` cases / `>=150` lines / new file). Orca: 500/600/800 LOC caps (ex-blanks/comments), 200L/40-branch fn budgets, per-path shrink-only baselines, unused-export/re-export detection. |
| Anti-bloat patterns in OMO/OMC/gstack/superpowers + counter-evidence? | aside `DMwZTxEGmKgo1CbO` | OMO exact-match ratchet counts disable directives; OMC <2KB shims & diff-scoped cleanup; gstack eager-token ratchets & lead-based test audit; superpowers hard 20KB `SKILL.md` cap. Counter-evidence: Claude Code #49743/#22530 ("no comments" deleted `@WARNING`/perf rationale), blind test pruning causes silent regressions, over-trimming skills loses safety guardrails. |
| Exact bloat hotspots in `codexclaw` (`dev` + `goat/8972511d`), `devlog/`, `lidgeclaw`, `~/.gemini/config/skills/`? | explorer `thr_e5e9ee4bd87335e5c7bd49cf09060218` | Skills: 2.27MB total (1.60MB Markdown, 1.49MB in 264 refs). Tests: 231 files / 48,899L / 212.5s (`3,054` pass). `devlog/`: 73MB tracked (12.3MB MD + ~60MB binary/HTML/JSON). `state-root.ts` (668L) copied 5x. 22 oversized/complex fns (`orchestrate-cli.ts` 463L/121 branches). |
| Local cleanroom verification of t3code, orca, superpowers, OMC lint & skill architecture? | explorer `thr_807d9862e8ab2b6b4ead5aaaa696cfdc` | Confirmed exact regex/AST rules, shrink-only baseline semantics, and superpowers 20KB compaction cap. |

## Sources

- `https://github.com/cursor/plugins/tree/main/pstack` (`21a2ea88a5d7`) — opened 2026-12-30: `comment-sicko.md` 5-clause keep list, `skills/correct/SKILL.md` 2-occurrence ladder, Two-Edit litmus, forwarding-layer collapse.
- `https://ai.engineer/talks/O_zcc6Xl12g-all-code-is-slop-except-mine` — opened 2026-12-30: Poteto 5-layer inverted pyramid (`Codebase > Static analysis > Verification > Prose > Human review`).
- `https://github.com/pingdotgg/t3code/blob/35317d5ce5f40b30974d62a0d5d64ed8d7585cca/oxlint-plugin-t3code/rules/no-low-value-comments.ts` — opened 2026-12-30: exact comment lint rules, 4-line cap, actionable fix-hint messages.
- `https://github.com/stablyai/orca/blob/ecc66cc43576e963fb6606c64ced6cf2932b52b7/.oxlintrc.json` — opened 2026-12-30: 500/600/800 LOC caps, 200L/40-branch fn caps, shrink-only baselines.
- `https://github.com/code-yeongyu/oh-my-openagent/commit/83fe708f79be53cd3090d55d022db9c4fb0fe2bb` — opened 2026-12-30: exact-match lint ratchet counting suppression directives.
- `https://github.com/garrytan/gstack/commit/9bceba9f04e897dfdb61251ef4aa19e97024be86` — opened 2026-12-30: eager context-budget ratchet, lead-based test audit, module-size ratchet.
- `https://github.com/anthropics/claude-code/issues/49743` — opened 2026-12-30: counter-evidence that blanket "no comments" rules cause deletion of existing `@WARNING`/perf invariants.
- `plugins/codexclaw/scripts/gate.mjs:1-371` — opened 2026-12-30: existing gate checks.
- `plugins/codexclaw/components/pabcd-state/src/plan-cli.ts:1-231` and `plan-gate.ts:1-188` and `plan-delta.ts:1-140` — opened 2026-12-30: `planUnit` directory & `NNN_*.md` digest contract.

## Alternatives

1. **Keep `goat/8972511d` PR-only `diff-review.mjs` (uses `typescript` devDep) + prose rules**: Leaves installed payload without `cxc lint`/`cxc correct`, leaves 1.60MB skill Markdown, 73MB tracked `devlog/`, 48.9K test lines, and no multi-host deployment.
2. **Zero-Dep Shipped Mechanical Harness + Compact Directory Plan + Full Debloat + Multi-Host Deploy (CHOSEN)**: Build zero-dependency Node 24 `plugins/codexclaw/scripts/lint-discipline.mjs` + `check-corrections.mjs` (`cxc lint` / `cxc correct` / `npm run gate` / `.github/scripts/check-diff.mjs`), keep `planUnit` directory shape (default `--phases 0` → single `000_plan.md` with inline research so `plan-delta.ts` stays 100% sound), purge all non-Markdown bloat from `devlog/` (73MB → ~12.3MB), slash skill Markdown by >=65% with hard L3+L4 ratchets, prune low-value/prose/duplicate tests, and deploy to Antigravity + `lidgeclaw`.
3. **Blanket deletion of tests & all historical `devlog/` markdown**: Rejected due to regression risk in FSM/security/protocol coverage and loss of historical decision text.

## Decisions changed

- **Before**: Planned to move `typescript`-importing `diff-review.mjs` into `plugins/codexclaw/`.
- **After**: Implement `plugins/codexclaw/scripts/lint-discipline.mjs` with **zero third-party dependencies** (`node:*` only) so standalone installed payloads run `cxc lint` and `cxc correct` without `node_modules` (caused by A-Gate Blocker #2 & `README.md:72`).
- **Before**: Planned single-file `planUnit` (`YYMMDD_slug.md`) outside a directory.
- **After**: Keep `planUnit` as directory `<devlog>/_plan/YYMMDD_slug/` with default `--phases 0` (creating only `000_plan.md` with inline `## Research` support) so `plan-delta.ts` digest & symlink containment stay 100% intact (caused by A-Gate Blocker #3).
- **Before**: Targeted `<= 5MB` tracked `devlog/` by deleting `_fin/` binaries only.
- **After**: Purge ALL tracked non-Markdown artifacts (`.png`, `.jpg`, `.html`, `.json`, `.txt`, `.mjs`, `.cjs`, `.patch`, `.log`, `.sh`) across `devlog/` while keeping `.md` decision records (~12.3MB), cutting tracked `devlog/` from 73MB to <=13MB (-82%) and migrating `emergence-html-structure.test.mjs` in the same WP (caused by A-Gate Blockers #4–5).

## Counter-evidence

- **Comment bans erasing real invariants (`claude-code#49743`, `#22530`)**: Mitigated by 5-clause keep allowlist (`@WARNING`/external constraint/license/public contract/justified suppression), diff-scoped failure on legacy files, and explicit instruction never to strip pre-existing invariant comments outside the change.
- **Blind test pruning causing regressions (R3/R4)**: Mitigated by preserving all behavioral/FSM/security/protocol/parser tests and pruning only prose-pinning, source-grep, duplicate, archived-HTML, and mock-sequence tests.
- **Ratchet gaming via tiny wrappers/shims or suppression directives (R3)**: Mitigated by detecting 1-line pass-through wrappers, single-re-export shim files, and counting lint-disable directives in `lint-discipline.mjs`.
