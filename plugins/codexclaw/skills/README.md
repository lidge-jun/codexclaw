# codexclaw skills

The skills that ship with the plugin. Each folder has a `SKILL.md`. Mention one by its display name, for example `$cxc-loop`.

<!-- skill-catalog:start -->
- `ast-grep/`
- `correct/`
- `dev/`
- `dev-architecture/`
- `dev-backend/`
- `dev-code-reviewer/`
- `dev-data/`
- `dev-debugging/`
- `dev-design/`
- `dev-devops/`
- `dev-security/`
- `dev-testing/`
- `dev-visualizer/`
- `interview/`
- `kwrite/`
- `loop/`
- `pabcd/`
- `qa/`
- `recall/`
- `remote/`
- `repo-map/`
- `search/`
- `worktree-guardian/`
<!-- skill-catalog:end -->

`scripts/inventory.mjs` checks this list against the folders. Keep it sorted.

| Need | Skill |
|---|---|
| Code, tests, reviews, pull requests | `dev`, which names the `dev-*` skill for each kind of change |
| Promote repeated mistakes into lints/fixtures | `correct` |
| Plan and check one substantial change | `pabcd` |
| Continue until the work is proven done | `loop` |
| Clarify requirements | `interview` |
| Web and current facts | `search` (includes parallel discovery) |
| Earlier sessions | `recall` |
| Drive a finished UI, CLI or API by hand | `qa` |
| Diagrams, reports, PDF | `dev-visualizer` |
| Code structure | `repo-map` for an overview, `ast-grep` for syntax-aware search and edits |
| Korean prose | `kwrite` |
| Telegram and Discord | `remote` |
| Codex app worktrees | `worktree-guardian` |

## How Codex selects them

Codex 0.176 and later shows the model only names and locations by default. The description matters for people who browse the skill picker, and for the model only with `features.omit_skill_descriptions = false`. Mention a skill by name when it must be used.

`dev`, `dev-design`, `loop`, `pabcd` and `recall` allow implicit use in `agents/openai.yaml`. The others (including `interview` and `search`) run when they are mentioned or when another skill names them.

## Writing rules

- Frontmatter has `name`, `description` (job, exclusion, trigger words) and `metadata`.
- `SKILL.md` handles the common case alone. A reference has one stated condition for reading it.
- Each rule has one home. `dev/references/skill-ownership.md` lists the owners.
- `node scripts/check-prompt-architecture.mjs` checks sizes, links and rule IDs.
