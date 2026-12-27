# Phase 4: documents, full test, export

- READMEs: the typeface is chosen from a picture of real candidates, the subject has a place in every shot, thin versions go
  back. `structure/INDEX.md` and docs-site name the type sheet and the finishing step. `CHANGELOG.md`, Unreleased.
- `npm test`, `npm run gate`, sign-off on every commit.
- `git archive` of the final commit into `~/.cache/codexclaw/bench/next-2612/guide-ours` and `dev-ours`, `skill-sha.txt`, compared with
  the blobs of the commit both ways.

Acceptance: criterion c-5.

## Done

| What | Result |
|---|---|
| Documents | READMEs in three languages, CHANGELOG, structure/INDEX.md and the skills page of docs-site, in 73a11ddd |
| Reading before the first build | 13988 characters, 13968 at 9c44f7f5. Working screen 9246, 9235 before |
| Full test on 8fa095e2 | 3057 tests, 3046 passed, 0 failed, 11 skipped. Gate exit 0 |
| New assertions on the text of 9c44f7f5 | fail, in 14 tests of design-direction and in the three new test files |
| Browser tests of ui-lint --render | not run, they start an installed Chrome and need CXC_RENDER_TESTS=1 |

The export is made from the last commit of this folder. Its hash stands in skill-sha.txt beside it.
