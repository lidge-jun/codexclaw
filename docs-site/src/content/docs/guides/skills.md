---
title: Skills
description: How codexclaw skills load, why to name them, the four naming forms, and the dev-* routing table.
---

codexclaw ships its discipline as skills.

:::tip[Name the skill to be sure it loads]
Since Codex 0.176 the model's skill list shows only names and locations by default, without the descriptions and their
trigger words. Mention the skill you want, for example `$cxc-dev` or `$cxc-loop`. To show the descriptions again, set
`omit_skill_descriptions = false` under `[features]` in `~/.codex/config.toml`.
:::

## Implicit vs on-demand

- **Five skills are implicit.** Codex lists `dev`, `pabcd`, `recall`, `loop`,
  and `dev-design` to the model, which may pick one by its name. `cxc-dev` classifies coding work
  ([C0-C5](/codexclaw/concepts/work-classes/)).
- **Everything else is on-demand.** `correct`, `search`, `interview`, `dev-backend`, `dev-testing`, `qa`, `repo-map`, `ast-grep` and the rest
  load when you name them or when `cxc-dev` sends the agent to them.

## Four names for one skill

Codex exposes the same skill under several forms. Docs and prompts may use any of them:

| Form | Example |
|---|---|
| Directory shorthand | `dev-testing`, `search`, `ast-grep` |
| Skill name | `$cxc-dev-testing`, `$cxc-search`, `$cxc-ast-grep` |
| Plugin-native mention | `$codexclaw:cxc-dev-testing` |
| Source-path fallback | `plugins/codexclaw/skills/dev-testing/SKILL.md` |

## Subagent attachment (resolvable mentions in the spawn message)

Nothing attaches a skill to a subagent automatically. The main agent does it in the spawn message:

- On V1, link-form `[$cxc-<skill>](skill://<abs SKILL.md path>)` or `$codexclaw:cxc-<skill>` loads the full
  skill on the child's first turn. The structured `items` channel works too.
- On V2, a mention is plain text. The message gives the full path of each `SKILL.md` and tells the child to read it.
- The dispatcher names every skill the child needs, including `cxc-dev` and the surface router. Nothing adds a missing one.

## dev-* routing

After classifying a task, `cxc-dev` routes to surface-specific skills. A sample of the routing
overlays:

| Trigger | Loads | When |
|---|---|---|
| `tdd` / `testing` | `dev-testing` | TDD enforced or regression risk |
| `ddd` / `clean_arch` / `architecture` | `dev-architecture`, `dev-backend` | Boundary pressure at C3/C4 |
| `review` / `code_review` | `dev-code-reviewer` | Review requested or C3/C4 |
| `threat_model` / `security` | `dev-security` | C4 security/data/tooling risk |
| `debugging` / `debugging_rca` | `dev-debugging` | Repeated failure needs root cause |
| `devops` / `infra` / `deploy` | `dev-devops` | Container/K8s/IaC/deploy/SRE |
| `frontend_ui` | `dev-design` | UI/design intent or prototype work |
| `crud_fullstack` | `dev-backend`, `dev-design`, `dev-testing` | Full-stack slice with coupled UI + API |

## Search skills

- **`cxc-search`** is for external / current / public web information. Use it when the answer
  would change with recent events, versions, or prices.
- **`cxc-recall`** is for past-session context. Use it before asking the user to repeat earlier
  work.
- **`cxc-lunasearch`** is a cheap parallel discovery lane that hands candidates back to
  `cxc-search` for proof.
- **`cxc-search` Tier 3** is the deeper multi-wave research protocol for broad
  investigations. It is part of `cxc-search`, not a separate skill.
- **`cxc-ast-grep`** is a structural code-search helper. Reach for plain `rg` first for ordinary
  text search, and `ast-grep` when you need syntax-aware matching or rewrites.

## Shipped skill inventory

codexclaw ships 24 skill folders. Six old names were removed. Use the new ones: `orchestrate` → `pabcd`, `goalplan` → `loop`, `skill-hub` → `dev`, `dev-frontend` and `dev-uiux-design` → `dev-design`, `dev-diagram-viewer` → `dev-visualizer`.

| Skill | Folder | Role |
|---|---|---|
| `cxc-dev` | `dev` | Development classifier, modularity, verification, and safety. |
| `cxc-pabcd` | `pabcd` | IPABCD / PABCD workflow discipline. |
| `cxc-interview` | `interview` | Persistent I-phase requirements discovery and contradiction tracking. |
| `cxc-loop` | `loop` | Research-first loop until the goal is complete, with the durable goalplan and evidence. |
| `cxc-dev-architecture` | `dev-architecture` | Module boundaries, circular deps, coupling, validation placement. |
| `cxc-dev-backend` | `dev-backend` | API, server, database, queues, and backend operations. |
| `cxc-dev-data` | `dev-data` | Pipelines, ETL/ELT, SQL, schema, backfills, and reports. |
| `cxc-dev-debugging` | `dev-debugging` | Runtime root-cause debugging method. |
| `cxc-dev-design` | `dev-design` | Finding a direction, planning a page as a film with one subject that changes, three openings placed differently and compared before polish, choosing a typeface from a sheet, UX states, copy, frontend build, WCAG 2.2 AA checks, finishing the whole scroll, eight interaction rules for apps with a test each, audits, lint. |
| `cxc-dev-testing` | `dev-testing` | Test strategy, QA, Playwright, contracts, CI, and coverage. |
| `cxc-qa` | `qa` | Manual surface-driving QA evidence for web, TUI, CLI, API, and desktop GUI surfaces. |
| `cxc-dev-code-reviewer` | `dev-code-reviewer` | Review verdicts, findings, and risk assessment. |
| `cxc-dev-security` | `dev-security` | Auth, secrets, validation, supply chain, and threat-model work. |
| `cxc-dev-devops` | `dev-devops` | Containers, deploy pipelines, IaC, SRE, release surfaces, and native desktop acceptance. |
| `cxc-dev-scaffolding` | `dev-scaffolding` | Project/module scaffolding and source-of-truth docs. |
| `cxc-search` | `search` | Current/public lookup ladder and source-proof discipline. |
| `cxc-recall` | `recall` | Read-only past chat and memory recall before asking the user. |
| `cxc-repo-map` | `repo-map` | Files of a folder with the symbols they define, for unfamiliar code. |
| `cxc-ast-grep` | `ast-grep` | AST-aware structural search and deterministic codemods. |
| `cxc-lunasearch` | `lunasearch` | Parallel public-web discovery lane that depends on `cxc-search`. |
| `cxc-dev-visualizer` | `dev-visualizer` | Visual documents, reports, charts and diagrams, rendered and checked. |
| `cxc-kwrite` | `kwrite` | Korean long-form writing and revision protocol. |
| `cxc-remote` | `remote` | Telegram and Discord bridge setup. |
| `cxc-worktree-guardian` | `worktree-guardian` | Managed-worktree identity safety: renaming in place and the never-list. Guidance only, nothing blocks a command. |

:::note[chat-search retired]
An earlier `chat-search` CLI wrapper was retired (L13). Codex thread search is a native runtime
concern; codexclaw does not reimplement it or grep the filesystem to fake it.
:::
