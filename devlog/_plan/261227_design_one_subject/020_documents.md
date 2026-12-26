# Phase 3: documents, full test and gate

| File | Change |
|---|---|
| `README.md`, `README.ko.md`, `README.zh.md`, "Design process" | One subject goes through the whole page, which is planned as a film that scrolling plays. Survey for facts only. Three finished openings, each with its next scene. The person chooses and every version stays. An agent that did not build it looks for defects. "Two to four rounds" goes, because the skill ends when no defect of the floor is left and shows the person what remains after four rounds. "Lint runs last" and "small fixes skip this" stay |
| `structure/INDEX.md`, row `cxc-dev-design` | finding a direction, planning the page as a film, choosing a typeface. The trial of the first screen is not named, so that its revert leaves nothing behind |
| `docs-site/src/content/docs/guides/skills.md`, row `cxc-dev-design` | the same |
| `CHANGELOG.md`, Unreleased | one entry under "Skills" |
| `plugins/codexclaw/inventory.json` and the badges | only if `npm run gate` says that they are out of step |

Checks: `npm run gate`, `npm test`, `git diff --check`, sign-off on every commit. The tests badge stays, it changes with a
release.

Acceptance: criterion c-3.
