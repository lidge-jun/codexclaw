**Our skills are worse than the closest popular skill in 18 of 22 comparisons.** We lead in three (`ast-grep`, `kwrite`, `recall`) by one or two points, which is within scoring noise, and tie on `worktree-guardian`. `remote` has no counterpart. The average is 8.9 for ours and 12.1 for theirs, out of 16.

The main fault is structural. Our `dev-*` files mostly tell the agent which other file to read, while the better rivals put the working procedure in `SKILL.md`.

- **Reading cost for a mid-size plan:** the files `pabcd` points to come to 46.9 KB. superpowers' writing-plans is 10.3 KB.
- **Reading cost to start `loop`:** 58.1 KB.
- **Rule IDs:** 402 distinct IDs across the library, 195 of them used only once.

I read our commit `cc765f93`; the repository is unchanged. I put shallow copies of the outside collections in scratch.

**Limits:**
- I was the only scorer, and I ran no agent trials. These scores rate the text, not the results it produces.
- I checked our reference files for errors harder than theirs. Without the accuracy column, the totals are still 164 to 224 against us.

## Collections used

Stars were read today.

| Collection | Stars |
|---|---|
| https://github.com/mattpocock/skills | 357,553 |
| https://github.com/obra/superpowers | 343,748 |
| https://github.com/affaan-m/everything-claude-code (searched, no closest match used) | 328,994 |
| https://github.com/anthropics/skills | 212,270 |
| https://github.com/garrytan/gstack | 145,819 |
| https://github.com/addyosmani/agent-skills | 126,771 |
| https://github.com/blader/humanizer | 84,455 |
| https://github.com/cathrynlavery/diagram-design | 84,058 |
| https://github.com/wshobson/agents | 44,118 |
| https://github.com/github/awesome-copilot | 42,439 |
| https://github.com/vercel-labs/agent-skills (React and Vercel focus, no match used) | 36,372 |
| https://github.com/openai/skills | 30,792 |
| https://github.com/EveryInc/compound-engineering-plugin | 26,561 |

I found no ast-grep skill in these collections, so I used the official one, which has only 921 stars.

## Heuristic

| | Criterion | 2 | 1 | 0 |
|---|---|---|---|---|
| W | When to use | Job, trigger and an exclusion in the first 1,500 bytes | Job and trigger | Neither |
| F | Bytes before the first job step, including files it says to read first | ≤1,500 | ≤6,000 | More |
| B | Of ten evenly spaced lines, how many direct job-specific behaviour (routing doesn't count) | ≥6 | 3–5 | ≤2 |
| C | Exact commands or observable pass conditions in `SKILL.md` | ≥2 | 1 | 0 |
| D | Rules repeated in the file or a sibling skill | 0 | 1 | ≥2 |
| J | Rule IDs and undefined private terms | ≤2 | 3–6 | ≥7 |
| A | Errors found | None | One minor | Several, or one that misleads |
| P | `SKILL.md` covers the common case alone; references have load conditions | Both | One | Neither |

## Scores

Digits follow the order W F B C D J A P. Our source is `<skill>/SKILL.md` in the folder you gave.

| Ours | Score | Closest skill (source file) | Score |
|---|---|---|---|
| dev | 10120022 = **8** | https://github.com/addyosmani/agent-skills/blob/702dac3/skills/using-agent-skills/SKILL.md | 11110221 = **9** |
| ast-grep | 22221222 = **15** | https://github.com/ast-grep/agent-skill/blob/main/ast-grep/skills/ast-grep/SKILL.md | 11221222 = **13** |
| dev-architecture | 10101121 = **7** | https://github.com/mattpocock/skills/blob/688f28b/skills/engineering/codebase-design/SKILL.md | 11110222 = **10** |
| dev-backend | 10000201 = **4** | https://github.com/addyosmani/agent-skills/blob/702dac3/skills/api-and-interface-design/SKILL.md | 11221221 = **12** |
| dev-code-reviewer | 10220011 = **7** | https://github.com/mattpocock/skills/blob/688f28b/skills/engineering/code-review/SKILL.md | 12221221 = **13** |
| dev-data | 20001221 = **8** | https://github.com/wshobson/agents/blob/6bd8827/plugins/data-engineering/skills/data-quality-frameworks/SKILL.md | 11221221 = **12** |
| dev-debugging | 11120201 = **8** | https://github.com/mattpocock/skills/blob/688f28b/skills/engineering/diagnosing-bugs/SKILL.md | 12221222 = **14** |
| dev-devops | 11011201 = **7** | https://github.com/addyosmani/agent-skills/blob/702dac3/skills/ci-cd-and-automation/SKILL.md | 12120221 = **11** |
| dev-scaffolding | 11001221 = **8** | https://github.com/wshobson/agents/blob/6bd8827/plugins/python-development/skills/python-project-structure/SKILL.md | 12110221 = **10** |
| dev-security | 10001211 = **6** | https://github.com/openai/skills/blob/49f948f/skills/.curated/security-threat-model/SKILL.md | 22221222 = **15** |
| dev-testing | 11101211 = **8** | https://github.com/mattpocock/skills/blob/688f28b/skills/engineering/tdd/SKILL.md | 12212222 = **14** |
| dev-visualizer | 10121221 = **10** | https://github.com/cathrynlavery/diagram-design/blob/aadb033/skills/diagram-design/SKILL.md | 11221221 = **12** |
| interview | 12121022 = **11** | https://github.com/mattpocock/skills/blob/688f28b/skills/productivity/grilling/SKILL.md | 12212221 = **13** |
| kwrite | 12222122 = **14** | https://github.com/blader/humanizer/blob/772ddef/SKILL.md (English only) | 12221221 = **13** |
| loop | 10120021 = **7** | https://github.com/EveryInc/compound-engineering-plugin/blob/b48030f/skills/lfg/SKILL.md | 20221121 = **11** |
| lunasearch | 11210201 = **8** | https://github.com/obra/superpowers/blob/522986d/skills/dispatching-parallel-agents/SKILL.md | 11110221 = **9** |
| pabcd | 10110021 = **6** | https://github.com/obra/superpowers/blob/522986d/skills/writing-plans/SKILL.md | 12221221 = **13** |
| qa | 12121121 = **11** | https://github.com/anthropics/skills/blob/719bc4d/skills/webapp-testing/SKILL.md | 12220212 = **12** |
| recall | 12221222 = **14** | https://github.com/garrytan/gstack/blob/5e799b6/context-restore/SKILL.md | 11221122 = **12** |
| remote | 12221222 = **14** | None found | n/a |
| repo-map | 21121111 = **10** | https://github.com/github/awesome-copilot/blob/72b50b3/skills/acquire-codebase-knowledge/SKILL.md | 21221222 = **14** |
| search | 10110111 = **6** | https://github.com/mattpocock/skills/blob/688f28b/skills/engineering/research/SKILL.md | 12212221 = **13** |
| worktree-guardian | 12221022 = **12** | https://github.com/obra/superpowers/blob/522986d/skills/using-git-worktrees/SKILL.md | 12220221 = **12** |
| Aliases: dev-diagram-viewer, dev-frontend, dev-uiux-design, goalplan, orchestrate | 00000220 = **4** each | None needed | n/a |
| Alias: skill-hub | 00000200 = **2** | None needed | n/a |

Anthropic's skill loses its accuracy point for calling `networkidle` critical. Playwright marks it <citation refs="jC_mIUh6lSOiQQsrLtdGi">"DISCOURAGED"</citation> (https://playwright.dev/docs/api/class-page).

## Wrong facts to fix first

1. **Debugging advice is backwards.** `dev-debugging/references/root-cause-phases.md:28` lists "Add unique constraint + rescue" as the wrong patch for duplicate records. An atomic unique constraint is often the correct fix for that race, and addyosmani's API skill teaches exactly that.
2. **Luna settings are stale.**
   - `lunasearch/SKILL.md:16` hardcodes `gpt-5.6-luna`, but our own `pabcd/references/delegation.md:142` says `gpt-6-luna`. OpenAI's models page lists only the latter. I found no retirement notice for 5.6 Luna.
   - The skill also sets effort to `low`, while OpenAI says <citation refs="QHM46qSQvG5EUAnqBXKRv">to start Luna at High</citation> (https://developers.openai.com/codex/models).
3. **Terraform locking is deprecated.** `dev-devops/references/iac.md:47` recommends "S3+DynamoDB". HashiCorp says DynamoDB locking "is deprecated and will be removed" (https://developer.hashicorp.com/terraform/language/backend/s3).
4. **Backend versions are stale.**
   - `01-backend-setup.md:35` says "Node 24 (Active)". Node 24 entered maintenance on 2026-10-20, and Node 26 is the active LTS (https://github.com/nodejs/Release).
   - `llm-integration.md:145` still prefers `gpt-5.5`.
5. **CI examples are old.** Seven reference files use v4 or v5 GitHub actions. The v4 checkout and setup-node actions target Node 20, which <citation refs="TaKB87Fo4MrTRs-XjUxuY">GitHub removed from runners in September</citation> (https://blog.github.com/changelog/2026-09-23-node-20-is-no-longer-available-in-github-actions). They still run, forced onto Node 24.

## Best single fix per skill

The file is `SKILL.md` unless named.

| Skill | Quote | Change |
|---|---|---|
| dev | "## 3. Verification Before Completion (STRICT)" | Move to the top; it starts 7.2 KB in. Then merge the two routing tables. |
| ast-grep | "LSP and codegraph are deferred to a separate, isolated post-MVP extension" | Cut; this is project history. |
| dev-architecture | "Use browser verification only after candidate URLs exist." | Replace with a usable test, such as "delete the module: does complexity vanish or spread?" |
| dev-backend | "Read `api-design.md` + `anti-slop-backend.md` first" | Cut; the next line says `crud-api.md` alone suffices for ordinary work. |
| dev-code-reviewer | "Read [dev](../dev/SKILL.md) first for project-wide conventions." | Replace with `git diff --merge-base <base>`. The skill never says how to get the diff. |
| dev-data | "Use browser fetch/open/text/get-dom/snapshot only after" | Replace with the ingest checks from `references/01-ingestion-pipelines.md`. |
| dev-debugging | `references/root-cause-phases.md`: "Add unique constraint + rescue" | Correct the row. |
| dev-devops | `references/iac.md`: "DynamoDB or backend-native lock" | Change to S3 `use_lockfile`. |
| dev-scaffolding | "This skill activates by **change-surface**" | Replace with the default layout from `references/scaffold-layout.md`. |
| dev-security | "Do not begin with a checklist and assume it is sufficient." | Put the six threat-model steps from `references/01-threat-model.md` here. |
| dev-testing | "Balance: ~40% Backend/API, ~40% Frontend/E2E" | Cut; the ratio is arbitrary and competes with the good risk-first list below it. |
| dev-visualizer | "Every artifact: caller scope and requested outcome" | Fold these two always-required files into `SKILL.md`. |
| interview | "Interview settles unit residence (UNIT-RESIDENCE-01) but does not write decade docs" | Replace with "give a recommended answer to each question". |
| kwrite | "Register/tone consistency (S1)" | Define S1 and S2, or drop them. |
| loop | "LOOP-DOCS-FIRST-01 (DEFAULT): this entry is STRICT for HOTL." | Pick one level; the rule contradicts its own label. |
| lunasearch | "The user of this skill is already running on Luna" | Cut. Its own `references/swarm-and-report.md` assumes "a 5.5 main session". |
| pabcd | "C2+ reads [Plan output](references/plan-output.md)." | Put one compact plan template in `SKILL.md`. |
| qa | "follows the shared portable browser policy" | Replace with one runnable web check. |
| recall | "4. `cxc chat search "<keywords>" --days 0 --no-tools`" | Move above the query-rewriting steps. |
| remote | "`/api/connect/*` is the legacy single-channel shim" | Cut to "do not use `/api/connect/*`". |
| repo-map | "python3 plugins/codexclaw/skills/repo-map/scripts/repomap.py ." | Cut; the path works only inside our own repository. |
| search | "This skill is implicit-visible as metadata" | Cut, and put the query rules here instead of in two files required "before every query". |
| worktree-guardian | "## 5. AGENTS.md snippet (WG-AGENTS-01)" | Move to a reference; it repeats sections 2–4. |
| Five aliases | "Deprecated alias." | Remove. |
| skill-hub | `references/catalog.md`: "implicit set is {dev, search, interview, pabcd, recall, skill-hub, loop}" | Remove; skill-hub's own `agents/openai.yaml` says `false`. |

## Merge or remove

- **Remove all six aliases.** Update `inventory.json` and the skills README, which still list them. I did not check whether users still call the old names.
- **Merge `lunasearch` into `search`.** It is a model setting plus a fan-out recipe, and it duplicates the attachment rules.
- **Merge `loop` into `pabcd`.** Neither works without the other, and both repeat routing and class rules.
- **Merge `dev-scaffolding` into `dev-architecture`.** Layout and module boundaries are one decision.
- **Put `dev-data` on notice.** Its `SKILL.md` contains no data procedure. Remove it if the checks don't move in.
- **Keep separate:** `ast-grep`, `kwrite`, `recall`, `remote` and `worktree-guardian`. They hold tool-specific or local knowledge that a general model lacks.

That takes the library from 30 skills to 21. Fix the five factual errors first, then rewrite `dev-backend`, `dev-security`, `pabcd` and `search`, which have the widest gaps.
