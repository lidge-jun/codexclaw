---
name: cxc-dev
description: "Use for coding, PR delivery, scaffolding and QA. Skip for questions that change nothing. Triggers: develop, fix, refactor, test, review, docs, browse, stacked PR, 개발, 수정, 검토, 스택 PR."
metadata:
  last-verified: "2026-12-26"
  short-description: "Size the change, follow local patterns, prove the result, stay safe."
---

# Development

Change code or project documents with the least process that still proves the result. Skip this skill for conversation and for questions that need no repository work. User and host rules win. A request to review or diagnose permits no edits.

## Procedure

1. Classify the work (§0.0).
2. Read the repository's instructions, the code you will change, its callers and its tests. Search for an existing helper before you write one.
3. For C2 and higher, read the skill for the surface you will change (§1).
4. Make the smallest change that meets the request. Follow the patterns next to it. Report unrelated problems instead of fixing them.
5. Prove it (§3).
6. Report the result first, then the evidence, then what you did not check.

## §0.0 Work classes

DEV-CLASS-01 (DEFAULT): pick the class first and raise it when the work grows. Between two classes take the higher.

| Class | Signals | Process |
|---|---|---|
| C0 | Text only, no behavior change | Edit, check consistency |
| C1 | One file, local behavior, no new abstraction | Edit, focused check |
| C2 | Ordinary feature slice, for example route, service and storage | Short plan, focused tests |
| C3 | Module boundaries, shared types, broad behavior | [cxc-pabcd](../pabcd/SKILL.md), depth by risk |
| C4 | Auth, payments, deletion, migration, release, permissions, security | Full cxc-pabcd with an independent reviewer |
| C5 | Still ambiguous after one round of questions | [cxc-interview](../interview/SKILL.md), then reclassify |

DEV-ESCALATE-01 (STRICT): security, data deletion or migration, public contracts, releases, permissions and new dependencies or frameworks make the affected part C4. Split that part out. The class alone needs no question to the user.

### §0.1 C0 and C1

Skip surface skills, references and plan documents unless one is named or the change touches security or data. Keep §3 and §5. C1 adds a line to an existing plan unit if the change belongs to one. Never create a unit for it.

### §0.2 Rule strength

STRICT blocks completion. DEFAULT needs a stated reason to deviate. HEURISTIC is advice. ESCALATE means stop and ask the user. Project conventions beat DEFAULT rules on size, naming, layout and style. Unlabelled rules are DEFAULT, except safety, permissions and truthful proof, which are STRICT. Production (§0.4) means deployed to users other than the author.

## §1 Surface skills

DEV-ROUTE-01 (STRICT): before a C2 or higher edit, read each matching `SKILL.md` to the end. If output was cut, read the rest. Resolve its links from its own folder.

| Change | Read | Add |
|---|---|---|
| API, server, application database | `dev-backend` | `dev-security` for auth or input, `dev-testing` for migrations |
| UI, web, design, copy | `dev-design` | |
| Pipelines, analytics, data quality | `dev-data` | |
| Tests | `dev-testing` | |
| Auth, secrets, untrusted input | `dev-security` | the surface skill |
| Module boundaries, dependencies | `dev-architecture` | |
| New project, module or docs layout | `dev-scaffolding` | |
| Bug, crash, slow or unknown system | `dev-debugging` | the surface skill |
| Containers, CI, deploy, native desktop, signing | `dev-devops` | `dev-security` for credentials |
| Code review | `dev-code-reviewer` | |
| Diagram, chart, report, PDF | `dev-visualizer` | |
| Drive a finished UI, CLI or API by hand | `cxc-qa` | |

## 3. Verification Before Completion (STRICT)

1. Name the command that proves the claim.
2. Run it now. An earlier or cached run does not count.
3. Read the full output, the exit code and the number of failures.
4. Claim only what it shows.

| Claim | Proof |
|---|---|
| Tests pass | The expected tests ran, zero failures, none skipped without a reason |
| Build works | Build exits 0. Lint does not show this |
| Bug fixed | The original symptom is gone |
| Regression test works | It fails without the fix and passes with it |
| Feature complete | Each requirement checked |
| Subagent finished | You read its diff and reran the decisive check |

DEV-VERIFY-FLOOR-01 (STRICT), the least each class needs:

| Class | Checks |
|---|---|
| C0, C1 | C0 reads consistently. C1 has a focused check, or a reproduction with its limits stated |
| C2 | Integration or contract tests, build or typecheck, a look at changed UI |
| C3 | Affected suites, public contract and documents agree |
| C4 | All relevant gates, negative tests, evidence kept on disk |

If a check cannot run, write NOT RUN and why.

## Family Invariants

- FAMILY-CITE-01 (STRICT): findings, plans and reviews cite `path:line`. Proof gives the command and its output.
- FAMILY-PROOF-01 (STRICT): every `dev-*` skill finishes with §3.
- FAMILY-SLOP-01 (DEFAULT): no filler, placeholders, fake fallbacks, or wrappers and guards without a boundary that needs them.

## 5. Safety Rules

- Deleting files, dropping tables, resetting state and clearing caches need the user's explicit approval (ESCALATE). A request that names the target counts.
- DEV-GIT-COMMIT-01 (DEFAULT): commit each complete step locally.
- DEV-GIT-PUSH-01 (ESCALATE): pushes, force pushes, remote branches and tags need the user's approval in this session.
- DEV-SHELL-TEXT-01 (STRICT): pass generated text through a file, `--body-file` or a quoted heredoc, never inside a double-quoted shell string.
- Never put credentials, client documents or private conversations in the repository, tests or evidence. Before the first push of a branch, search the pushed range for private names. If you find one, rewrite the unpushed commits, because a later commit leaves it in history.
- Search all users of an export before removing it. Removing a public one needs a migration decision.
- Handle async errors where they can be acted on, and log their context.

## Subagents

Read-only questions that are independent of your current step can go to an `explorer`. Give it one question and a bounded area, and check the lines it cites. Name each skill it must read with its full path. Before any dispatch read [Delegation](../pabcd/references/delegation.md).

## Conditional Routes

| When | Read |
|---|---|
| C2 product feature with create, read, update, delete | [CRUD slice](references/product/crud-product-development.md) |
| New abstraction, broad change or unfamiliar repository | [Development practice](references/development-practice.md) |
| PR creation, review, merge or dependent branches | [Stacked PRs](references/stacked-prs.md) (DEV-STACK-06/07) |
| CI results as evidence | [CI evidence](references/hosted-ci-evidence.md) (DEV-CI-EVIDENCE-01) |
| Types and static checks | [Static analysis](references/static-analysis.md), [gates](references/static-analysis-gate.md) |
| Adding or changing logs | [Logging](references/logging.md) |
| A report or summary for a person | [Reader documents](references/reader-documents.md) |
| Browser use | [Browser routing](references/browser-routing.md) |
| Library behavior, current or public facts | [cxc-search](../search/SKILL.md), official documents first |
| Earlier work you cannot see | [cxc-recall](../recall/SKILL.md) before you ask the user |
| A question for the user during work | [Async questions](references/async-questions.md) |
| Batching tool calls or shrinking output | [Native execution](references/native-execution.md) |
| Another task or its owner must be contacted | [Peer collaboration](references/peer-collaboration.md) |
| The user or repository names a method such as TDD | [Methodology overlays](references/methodology-overlays.md) |
| No installed skill covers the need | `cxc skill search <words>`, see [Skill catalog](references/skill-catalog.md) |
| Changing these skills | [Ownership](references/skill-ownership.md) |
