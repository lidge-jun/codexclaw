# 070 — Cycle 2: Surpassing pstack, tstack, T3 Code, Orca & OMO

Driven by empirical findings from `E1`–`E4` (all 25 skills), `Aside-R1` (`wxU5RLfcKsaPuwqN`, `NOT_YET_SUPERIOR (blocking_gaps=5)`), `Aside-A3` (`pstack`/`tstack` UX), `GOAT2GOAT` (`stablyai/orca#81904/#82825`), and `OpenCodex` Intel #2 (`empty_catch`, lexical suppression tracking, prod-only unused exports).

## Disjoint Parallel Lanes

| Lane | Owner | Disjoint Write Scope | Key Deliverables |
|---|---|---|---|
| **C2-1** | Astra `$cxc-loop` | `plugins/codexclaw/scripts/{lint-lexer.mjs,lint-test-rules.mjs,lint-discipline.mjs,check-corrections.mjs,size-ratchet-baseline.json}`, `plugins/codexclaw/corrections/**`, `.github/scripts/check-diff.mjs`, `plugins/codexclaw/test/lint-discipline.test.mjs` | Class/object/ctor/getter/setter method sizing (closes 207L blind spot); exact `expectedRules` per correction fixture + downstream `.codexclaw/corrections/registry.json` resolution; expanded test lint (`Promise setTimeout`, wall-clock assertions, workspace-alias/Proxy mock-soup, async/variable source-grep, `NODE_ENV==='test'` prod leak, bare `empty-catch` preserving single-comment catch); OMO suppression-growth ratchet; prod-only `unused-exports` helper; `CORR-007` & `CORR-008` fixtures. |
| **C2-2** | Neon `$cxc-loop` | `plugins/codexclaw/scripts/{pr-wait.mjs,gate.mjs}`, `plugins/codexclaw/bin/cxc.mjs`, `bin/codexclaw.mjs`, `plugins/codexclaw/components/pabcd-state/{src,dist,test}/plan-{cli,gate}.*`, `plugins/codexclaw/test/{cli-help-safety,payload-bin,cli-usage,gate}.test.mjs` | Ship zero-dep `cxc pr-wait <pr> [--until green\|ready\|any-change]` (`gh`-backed head-bound wait lever); `plan-cli.ts --research inline\|separate\|skip` emitting the 4 headings `plan-gate.ts` requires; aggregate shrink-only tracked `devlog/` Markdown byte ratchet in `gate.mjs`; CLI help-safety/parity/usage tests. |
| **C2-3** | Astra `$cxc-loop` | `plugins/codexclaw/skills/**`, `plugins/codexclaw/scripts/{check-prompt-architecture.mjs,prompt-architecture-baseline.json}`, `plugins/codexclaw/port-provenance.json`, `plugins/codexclaw/test/{manifest-policy,prompt-architecture,design-direction,skill-catalog}.test.mjs` | Retire `dev-scaffolding` (3/10) & merge `lunasearch` (4/10) into `search` (with provenance retirement records); fix all `E1`–`E4` & Aside R1/A3 contradictions (`pabcd` C3 obligation table, `phase-check.md:37` PNG, `quality-thresholds.md` 40B, `dev-architecture` 500L, `anti-slop-backend.md`, `dev-design` scope/quota, `dev-debugging` `attack-the-premise`, `kwrite`, `worktree-guardian:29`, `interview` implicit `false`); enforce single-file-per-routing-row + hard 16KiB per-ref / shrink-only aggregate L4 reference budget in `check-prompt-architecture.mjs` (splitting `delegation.md` 20.6KB). |

## Verification (Cycle 2 Gate)
- `npm run build && npm run gate && npm run smoke && node .github/scripts/check-diff.mjs origin/dev HEAD && npm test`
- Standalone zero-`node_modules` payload smoke (`lint`, `correct`, `pr-wait --help`)
- Re-run independent C-Gate + parallel `$aside-jun exec` comparative audits until `COMPARATIVE_VERDICT: SUPERIOR`.
