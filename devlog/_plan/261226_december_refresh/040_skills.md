# wp4: Other skills

Edit lists: 041_server_ledger.md (48 rows), 042_delivery_ledger.md (61 rows), 043_codex_ledger.md (28 rows).

| Slice | Files |
|---|---|
| A | dev-security |
| B | dev-backend, dev-data, dev-architecture |
| C | dev-devops |
| D | dev-testing, dev-debugging, dev-code-reviewer, dev-scaffolding, ast-grep, repo-map |
| E | pabcd, loop, lunasearch, search, interview, skill-hub, agents/, all docs-site content about Codex, components/subagent-config (role registration test, catalog.ts:6), config-guard/src/multi-agent-v2.ts:24-25, messenger-bridge discord-commands.ts:39-40 |

Slices run in parallel and own only their files.

Points that need care:
- A: renaming ASI01 to ASI10 changes references in llm-supply-chain.md and mcp-supply-chain.md. Change them together and grep for every ASI, AST and MCP ID.
- C: templates move to current action majors and keep one line about the runner version that self-hosted machines need.
- D: ast_grep_helper.py install points at files that do not exist. Fix the command or its text, with a test under plugins/codexclaw/test. repo-map: keep the tree-sitter pin that the script supports and state it. Correct the PageRank sentence and leave the ranking alone.
- E: subagents inherit the parent sandbox. Say that read-only is an instruction. Remove `sandbox_mode` from architect.toml together with the claim, and assert its absence in role-registration.test.ts:25, 43 and 229. The changelog tells users to run `cxc subagents register architect` again. Skill descriptions are omitted by default since Codex 0.176, so docs must recommend naming the skill. An unseen goal tool may be deferred: search for it before calling it missing. Update the alias map from the live catalog with its date.

Accept: full tests, prompt-architecture, gate, every changed command run once or checked against --help, or listed as not run. A table of applied, changed and rejected rows in 044_applied.md.

## Amendment, 2026-12-26

044_skills_comparison.md scored 18 of 22 skills below the closest popular one, by one reader and without agent trials. Each slice therefore also moves the working procedure into SKILL.md and removes repeated text. The 3% growth limit gives way to a different measure: bytes an agent must read before the first step, which must go down. The six alias skills are removed because every picker lists them as duplicates.
