# Skill Ownership Map

Each rule area has exactly one canonical owner. Other skills may contain stubs but MUST NOT duplicate canonical content.

| Rule Area | Canonical Owner | Stub Locations |
|-----------|----------------|----------------|
| Circular dependencies | `dev-architecture` | `dev`, `dev-code-reviewer` |
| Module boundaries / layers | `dev-architecture` | `dev-backend`, `dev-design` |
| Coupling taxonomy | `dev-architecture` | `dev-code-reviewer` |
| Barrel / re-export | `dev-architecture` | `dev` |
| Pre-write search | dev references/development-practice.md (§1.5) | `dev-code-reviewer` |
| Independent peer collaboration | `dev/references/peer-collaboration.md` | `dev`, `search`, `pabcd`, `loop`, structure 20/60 |
| Native execution selection / tool composition | `dev/references/native-execution.md` | `dev`, `loop`, `pabcd`, peer collaboration, structure 60 |
| Mid-work async user questions | `dev/references/async-questions.md` | `dev` Conditional Routes, `loop`, structure 60; Interview remains separate |
| Stacked pull requests (`DEV-STACK-*`) | `dev` `references/stacked-prs.md` | `pabcd`, `loop`, `dev-code-reviewer`, `dev-devops` |
| Edge-first testing | `dev-testing` `references/edge-first-testing.md` | — |
| Flaky tests / CI re-run (`TEST-FLAKE-*`) | `dev-testing` `references/ci-pipeline.md` §5 | `dev-testing` `references/ci-integration.md`, `dev-debugging` Scenario D, `dev-devops` `references/ci-cd-deploy.md` §6.2/§6.5 |
| Manual surface QA / evidence matrix | `cxc-qa` | `dev-testing` `references/browser-testing.md` §4.7; selection in `dev/references/browser-routing.md` |
| Test-induced defense | `dev-testing` `references/tdd-and-regressions.md` §6.7 | `dev-code-reviewer` |
| Boundary-only defense | `dev-architecture` §4 | `dev-backend`, `dev-security` |
| Process isolation | `dev-backend` references/ | `dev-code-reviewer`, `dev-devops` |
| Long-lived connections | `dev-backend` `references/core/02-connections-queues.md` | `dev-design`, `dev-devops` operational gates |
| Async task queue | `dev-backend` `references/core/02-connections-queues.md` | `dev-devops` operational gates |
| Debugging methodology | `dev-debugging` | `dev-code-reviewer` |
| Browse / QA tool routing | `dev/references/browser-routing.md` | `dev`, `dev-testing` `references/browser-testing.md` §4.7, `search`, `dev-design`, `dev-visualizer` |
| Data pipeline patterns | `dev-data` | `dev-backend` |
| Frontend implementation | `dev-design` (build mode) | `dev-design` direction mode |
| Design intent discovery | `dev-design` (direction mode) | `dev-design` build mode |
| Design judgment | `dev-design` (direction mode) | `dev-design` build mode |
| App interaction in use | `dev-design` `references/build/interaction-craft.md` | other `dev-design` references |
| Visual document composition / diagram and report rendering and delivery mechanics | `dev-visualizer` | `dev`; format-specific document owners retain PDF/DOCX/Slides mechanics |
| Reader-facing document structure (READER-DOC-*) | `dev/references/reader-documents.md` | `dev` Family Invariants, `dev-visualizer`, `pabcd` plan-output/phase-check/D, `pabcd` implementation units, `kwrite`, `search` deep-research |
| Deep research protocol (SEARCH-DEEP-*) | `search/references/deep-research.md` | `search` Tier 3, `dev` browser-routing |
| Operational gates | `dev-devops` | `dev-backend` |
| Repository bootstrap (rulesets, merge settings, PR limits) | `dev-devops` `references/repo-bootstrap.md` | `dev-devops` SKILL.md |
| Agent PR intake and supersede (`DEVOPS-AGENT-*`, `DEVOPS-PR-SUPERSEDE-01`) | `dev-devops` `references/agent-pr-intake.md` | `dev` stacked-prs, `dev-devops` agent-infra-safety, ci-cd-deploy |
| Local worktree/branch GC (`DEVOPS-LOCAL-GC-*`) | `dev-devops` `references/local-gc.md` | `worktree-guardian` "Remove another worktree", `dev-devops` ci-cd-deploy |
| Native desktop acceptance matrix (`DESKTOP-*`) | `dev-devops` `references/native-desktop-acceptance.md` | `dev` routing table, `dev-testing`, `qa`, `cross-platform-release.md`, `mobile-native.md`, `dev-debugging` runtimes/swift.md |
| macOS system approval prompts (`MACOS-APPROVAL-*`) | `dev-devops` `references/macos-system-approvals.md` | `cross-platform-release.md` §2/§3, `qa` Desktop GUI row |
| Project scaffolding / docs | `dev-architecture` | `pabcd` |
| C0/C1 classification and record exemption | dev §0.0/§0.1 | pabcd |
| Unit residence and numbered roadmap contents | pabcd references/implementation-units.md, subject to dev §0.1 | loop |
| Loop intent, docs-first activation, scoped continuation | loop SKILL.md | pabcd |
| Goalplan schema and runtime lifecycle | loop references/durable-goalplan.md and references/runtime-lifecycle.md respectively | pabcd |
| Phase control and phase work | pabcd references/phase-control.md and phase-plan/audit/check.md respectively | loop |
| C2+ P-phase loop-spec output fields | pabcd references/plan-output.md | pabcd P router, phase-plan |
| Repair and optimization method | pabcd references/loop-engineering.md and optimization.md respectively | loop |
| PABCD workflow | `pabcd` | — |
| Anti-slop output | `dev` §Family Invariants | all `dev-*` |
| file:line evidence | `dev` §Family Invariants | all `dev-*` |
| Completion proof | `dev` §Family Invariants | `pabcd`, all `dev-*` |

When updating a rule, update the canonical owner first, then verify stubs still point correctly.
