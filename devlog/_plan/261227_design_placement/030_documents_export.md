# Phase 4: documents, full test, export

- READMEs in three languages, `structure/INDEX.md`, the skills page of docs-site: placement fixed in the plan, the comparison before
  polish, the script. `CHANGELOG.md`, Unreleased. `inventory.json` by its script.
- `npm test` and `npm run gate` with exit codes. Sign-off on every commit.
- `git archive` of the final commit into `~/.cache/codexclaw/bench/next3-2612/guide-ours` and `dev-ours`, `skill-sha.txt` beside them, compared
  with the blobs of the commit both ways.

Acceptance: criteria c-4 and c-6.

## Done

| What | Result |
|---|---|
| Documents | READMEs in three languages, CHANGELOG, structure/INDEX.md and the skills page of docs-site, in 7bbf0a9c |
| Reading before the first build | 13984 characters, 13988 before. Working screen 9277, 9246 before |
| Full test with the skill text of fb0ef23e and these documents | 3065 tests, 3054 passed, 0 failed, 11 skipped |
| New and changed tests against 3c4f62a1 | fail there. The changed files design-direction and design-finish with 10 and 1 failures, placements because the script is missing. Run before the last changes of wording |
| Browser tests of ui-lint --render | not run, they start an installed Chrome and need CXC_RENDER_TESTS=1 |

The export is made from the last commit of this folder. Its hash stands in skill-sha.txt beside it.
