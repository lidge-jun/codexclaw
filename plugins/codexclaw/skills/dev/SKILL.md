---
name: cxc-dev
description: "Use for coding, PR delivery, scaffolding and QA. Skip for questions that change nothing. Triggers: develop, fix, refactor, test, review, browse, stacked PR, 개발, 수정, 검토, 스택 PR."
metadata:
  last-verified: "2026-12-30"
  short-description: "Size the change, follow local patterns, prove the result, stay safe."
---

# Development

Change code or docs with minimal process that proves the result. Skip questions needing no repo work. User/host rules win; review/diagnosis permits no edits.

## Procedure

1. Classify work (§0.0); keep C0/C1 zero-ceremony, scale with risk.
2. Read repo rules, touched code, callers, and tests; reuse helpers first.
3. For C2+, load only the matching surface skill (§1) and needed reference row.
4. Subtract before adding; migrate callers and drop legacy APIs in one wave; keep diffs focused.
5. Prove at the lowest catching layer (§3), run `cxc lint --files`, promote 2x mistakes via `$cxc-correct`.
6. Report outcome first, fresh evidence second, `NOT RUN:` last.

## §0.0 Work classes

DEV-CLASS-01 (DEFAULT): pick the class first; raise it as work grows; take the higher between two.

| Class | Signals | Process |
|---|---|---|
| C0 | Text only, no behavior change | Edit, consistency check |
| C1 | One file, local behavior, no new abstraction | Edit, focused check |
| C2 | Feature slice (route, service, storage) | Short plan, focused tests |
| C3 | Module boundaries, shared types, broad impact | [cxc-pabcd](../pabcd/SKILL.md) |
| C4 | Auth, payments, deletion, migration, release, perms, security | Full cxc-pabcd + reviewer |
| C5 | Ambiguous after one question round | [cxc-interview](../interview/SKILL.md), reclassify |

DEV-ESCALATE-01 (STRICT): security, data deletion/migration, public contracts, releases, permissions, and new deps/frameworks make that part C4; split it out (class alone needs no user question).

### §0.1 C0/C1 & §0.2 Autonomy

C0/C1 skip surface skills, references, and plans unless named or touching security/data; keep §3 and §5. C1 never creates a plan unit.

STRICT blocks; DEFAULT needs a deviation reason; HEURISTIC advises; ESCALATE stops and asks. Act autonomously on reversible local/branch choices (`never-block-on-the-human`); escalate only on irreversible boundaries (data loss, public contract breaks, push/merge/prod without grant). Repo conventions beat DEFAULT style; unlabelled rules are DEFAULT except safety, permissions, and proof (STRICT).

## §1 Surface skills

DEV-ROUTE-01 (STRICT): C2 reads relevant sections; C3/C4 reads each affected router in full. Resolve links from its folder.

| Change | Read | Add |
|---|---|---|
| API, server, app DB | `dev-backend` | `dev-security`, `dev-testing` (migrations) |
| UI, web, design, copy | `dev-design` | |
| Pipelines, analytics, data | `dev-data` | |
| Tests | `dev-testing` | |
| Auth, secrets, untrusted input | `dev-security` | surface skill |
| Layout, boundaries, deps | `dev-architecture` | |
| Bug, crash, slow/unknown | `dev-debugging` | surface skill |
| CI, deploy, containers, desktop | `dev-devops` | `dev-security` (credentials) |
| Code review | `dev-code-reviewer` | |
| Diagram, chart, report, PDF | `dev-visualizer` | |
| Hand-test UI, CLI, API | `cxc-qa` | |

## 3. Verification Before Completion (STRICT)

Name the command, run fresh now (no cache), read full output, exit code, and failures; claim only what it shows.

| Claim | Proof |
|---|---|
| Tests pass | Expected tests ran, 0 failures, no unreasoned skips |
| Build works | Build exits 0 (lint != build) |
| Fix / Regression | Symptom gone; regression fails before fix, passes after |
| Done / Subagent | Requirements checked; diff read and decisive check rerun |

DEV-VERIFY-FLOOR-01 (STRICT): C0 consistency; C1 focused check/repro; C2 integration/contract + build/typecheck + UI; C3 affected suites + contracts/docs; C4 all gates, negative tests, evidence on disk. Write `NOT RUN:` + reason if skipped.

## Family Invariants

Criteria (Two-Edit, comment/test bans, PR sizing): [Family Invariants](references/family-invariants.md).

- FAMILY-CITE-01 (STRICT): cite `path:line` in findings/plans/reviews; proof gives command + output.
- FAMILY-PROOF-01 (STRICT): every `dev-*` skill finishes with §3.
- FAMILY-DESIGN-01 (STRICT): **Codebase/API > Static analysis & ratchets > Runtime verification > Minimal prose > Human review**; promote 2x mistakes via `$cxc-correct`, drop replaced prose.
- FAMILY-SLOP-01 (STRICT): subtract first; validate untrusted boundaries, trust internal types; drop 1-line wrappers/re-exports and legacy APIs in one wave; derive state; 1–2 concerns/PR (<300 net prod L).
- FAMILY-LEVER-01 (DEFAULT): script repeated checks; offload bulk reads to subagents; ship small end-to-end units.
- FAMILY-TEST-01 (STRICT): default 0 new tests; prove via existing checks/probes (screenshots for visual fixes); retain 1–2 cases (`<=100L`) only for uncovered data-loss/security/race/wire/platform risks passing Two-Edit.
- FAMILY-COMMENT-01 (STRICT): default 0 comments (<=4L); keep only licenses, external/protocol constraints/`@WARNING`, justified single-rule suppressions, public API contracts, or issue/RFC links; keep existing invariants.
- FAMILY-SIZE-01 (STRICT): excl. blanks/comments, TS/JS <=500L, MJS <=600L, tests <=800L, prod functions <=200L/<=40 branches; oversized paths shrink-only.

## 5. Safety Rules

- Deleting files, dropping tables, resetting state, or clearing caches needs approval (ESCALATE); naming the target counts.
- DEV-GIT-COMMIT-01 (DEFAULT): commit each complete step locally.
- DEV-GIT-PUSH-01 (ESCALATE): pushes, force pushes, remote branches, and tags need session approval.
- DEV-SHELL-TEXT-01 (STRICT): pass generated text via file, `--body-file`, or quoted heredoc, never double-quoted strings.
- Never commit secrets, client docs, or private chats; scan before first push and rewrite unpushed commits if found.
- Check all callers before removing exports (public needs migration). Handle actionable async errors with context.

## Subagents

Offload independent read-only questions to `explorer` (one bounded question, full skill paths); verify lines. Read [Delegation](../pabcd/references/delegation.md) first.

## Conditional Routes

| When | Read |
|---|---|
| C2 CRUD feature | [CRUD slice](references/product/crud-product-development.md) |
| New abstraction / unfamiliar repo | [Development practice](references/development-practice.md) |
| PRs, reviews, merges, stacks | [Stacked PRs](references/stacked-prs.md) (DEV-STACK-06/07) |
| CI evidence | [CI evidence](references/hosted-ci-evidence.md) (DEV-CI-EVIDENCE-01) |
| Types & static checks | [Static analysis](references/static-analysis.md) |
| Enforcing static checks | [gates](references/static-analysis-gate.md) |
| Logs | [Logging](references/logging.md) |
| Report / summary | [Reader documents](references/reader-documents.md) |
| Browser use | [Browser routing](references/browser-routing.md) |
| Library / public facts | [cxc-search](../search/SKILL.md), official docs first |
| Earlier work not in context | [cxc-recall](../recall/SKILL.md) before asking |
| Async user question | [Async questions](references/async-questions.md) |
| Batching tools / smaller output | [Native execution](references/native-execution.md) |
| Peer task / owner contact | [Peer collaboration](references/peer-collaboration.md) |
| Named method (TDD, etc.) | [Methodology overlays](references/methodology-overlays.md) |
| Missing skill | `cxc skill search <words>`, [Skill catalog](references/skill-catalog.md) |
| Mistake happened twice | [cxc-correct](../correct/SKILL.md) (`cxc lint`, `cxc correct --check`) |
| Editing these skills | [Ownership](references/skill-ownership.md) |
