# One subject, one film

In a blind comparison of nine requests the owner ranked pages made with `dev-design` below pages made without any
skill. This work rewrites what the skill says before the first build, from the owner's rankings and comments. New
pages get one subject that goes on from scene to scene, movement that is made and not a picture that gets larger,
and a first screen with one thing and few words. The next blind experiment is prepared with the result.

- Request: "스킬을 일단 내가 말한거랑 아까 정리안한거 반영해서 전부 수정부터". Kind: meet a spec
- Goal: the skill states every decision below in short principles. Not included: other skills, release, push, a kit,
  a recipe, composition cards, a branch by model name, starting the experiment
- Done when: `node plugins/codexclaw/scripts/test.mjs plugins/codexclaw/test/design-direction.test.mjs` exits 0 with
  tests that pin the decisions and fail on the text of d0dfee1f, the reading set has at most 13988 characters, `npm test`
  and `npm run gate` exit 0, and 12 experiment folders on three hosts hold the committed skill by file hash
- Stop when: the experiment is ready and nothing was started
- Ask the user if: a decision contradicts another decision, or to push
- Research: skipped. `git revert` undoes the change, no dependency or changing outside fact is involved, and the change
  follows the owner's own decisions after he judged 104 pages. That the old text lost is measured. Which sentence made it
  lose is not. Evidence: [the comparison](001_owner_comparison.md), [the other skill](002_other_skill.md)

## Decisions and where they go

| # | Owner decision | Place | Pinned by the test |
|---|---|---|---|
| 1 | Far fewer pictures. One thing carries on, nothing is only enlarged | `direction-process.md` principles, question 4 in `SKILL.md`, table in `scroll-interaction.md` | "one subject goes through the film" |
| 2 | Effects are made with whatever tool, 3D or other. No pages of only images | `direction-process.md` principles, `scroll-interaction.md`, `motion.md`, `asset-requirements.md` | "a change is made with any tool" |
| 3 | Effects are composed as in a film, scrolling plays it | `direction-process.md` principles | film test, reworded |
| 4 | The survey pulls pages toward the trade. Use its facts, then go to a very different feeling | `trade-survey.md`, step 2 | survey test |
| 5 | The opening is the start of something and no hero for its own sake | `opening.md` | "the first screen" |
| 6 | A made object is complete, or taken in by its surroundings | craft line of `SKILL.md`, `asset-requirements.md` | material tests |
| 7 | Hard rules stay fixed, directions stay open, no rule is passed by doing less | `SKILL.md`, unchanged and extended by "leave something out" | "no rule can be passed by doing less" |
| 8 | All versions stay and a person chooses. The evidence on agents' choices is mixed, so the text claims no more | step 4, its reason corrected | versions test |
| 9 | Short principles, one text for all models. No kit, recipe or cards | the reading set may not grow | size test, limit lowered |
| 10 | The typeface is considered with the same care as the design, an uncommon one with character, embedded and seen. Added by the owner while wp2 ran | `direction-process.md` step 3, new `typeface.md`, [evidence](012_typeface.md) | "the typeface is chosen for the idea" |

## Work phases

| Phase | Document | Result |
|---|---|---|
| wp1 | this file and the phase documents | the roadmap |
| wp2 | [010](010_skill_text.md), [reader](011_reader.md) | the text, the tests, the answers to a reader who did not write it |
| wp3 | [020](020_documents.md) | READMEs, structure, docs-site, changelog, full test and gate |
| wp4 | [030](030_experiment.md) | 12 folders built from the commit and verified on every host |

Each phase needs the one before it: documents describe the final text, and the folders are built from the final commit.

| Guard path | How the check triggers it | What proves it ran |
|---|---|---|
| Reading set over 13988 characters | sum of the four files in the test | the test fails when a paragraph is added |
| Working-screen set over 9283 characters | `SKILL.md`, survey and `app-screens.md` in the same test | it failed on the parent's draft with 9609 |
| New assertions that would pass anyway | run the new test against the skill at d0dfee1f in a scratch copy | the named tests fail there |
| Look words or effect names in the plan step | regular expressions of the test | positive examples inside the tests |
| `setup.py` with an existing key | run it before the old round is moved away | it stops with "exists" |
| Work in an experiment folder | list `out/` on every host before replacing | the lists are empty |

Design documents to update: `structure/INDEX.md`, `docs-site/src/content/docs/guides/skills.md`, three READMEs, `CHANGELOG.md`.
