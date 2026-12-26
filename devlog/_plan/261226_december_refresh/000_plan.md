# December 2026 refresh

Base: origin/dev at 7a8809de (0.3.0). Branch: codex/refresh-2026-12. Class C3, with C4 care for workflows and the dashboard's local-access guard.

## Objective

Correct what is wrong or outdated in the workflows, the two web projects and the skills. Do not rewrite skill prose. The research found that broad rewrites by a model tend to lower results, while wrong commands and wrong facts cost real work (002_counter_evidence.md).

## Rules for every edit

1. A change needs a ledger row or a research finding. The editor opens the cited source again before editing. If the source does not support the row, the row is rejected and listed.
2. Replace the wrong words. Keep the sentence, the rule ID and the structure around them.
3. Prefer "detect the installed version first" over a patch number. Keep a number only where it changes what the agent does.
4. Older versions stay usable: gate a new convention by version instead of deleting the old one.
5. The byte size of each skill's Markdown may not grow by more than 3 percent. Exceptions are listed with a reason.
6. `last-verified` moves to 2026-12-26 only for a skill whose ledger covers all of its files.

## Work phases

| Phase | Document | Write scope |
|---|---|---|
| wp1 GitHub | 010_github.md | .github/, SECURITY.md, CONTRIBUTING.md, AGENTS.md, README*.md, docs-site development pages |
| wp2 Frameworks | 020_frameworks.md | plugins/codexclaw/gui, docs-site config, styles and lockfiles, root package.json and lockfile |
| wp3 dev-design | 030_dev_design.md | plugins/codexclaw/skills/dev-design |
| wp4 Other skills | 040_skills.md | the other skills, plugins/codexclaw/agents, docs-site guides that describe Codex |
| wp5 Finish | 050_finish.md | inventory, changelog, review fixes |

wp1 to wp4 have separate write scopes. README edits belong to wp1, docs-site content about Codex to wp4.

## Not in this unit

Release and fleet update (open question to the owner), lidgeclaw, deleting remote branches, enabling features in user config.
