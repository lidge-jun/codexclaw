# Phase 2: the check notices fonts and thin pages

NEW `scripts/finish-lint.mjs`, called by `check.mjs` for complete HTML pages without `--app`. Works on the source, starts no
browser. MODIFY `page-model.mjs`: each element also gets the full font list and the size in px at 1440, from `font-family`, the
`font` shorthand, variables and inheritance, in cascade order. The old field `family` stays as it is. MODIFY `check.mjs`,
`scripts/README.md`.

**Gate.** Only a page with an H1 of 56 px or more at 1440 is judged. That is a headline that is meant to carry a screen. Text
pages and tools with a system font stay quiet, so no option is needed that a builder could leave out.

| Id | Level | Finds |
|---|---|---|
| FE-TYPEFACE-01 | FAIL | The headline names a face that the page never provides, so the visitor sees a fallback |
| FE-TYPEFACE-01 | WARN | The headline runs in a system or generic face without `system-font: <reason>` in a comment |
| FE-TYPEFACE-02 | WARN | An embedded face that no element with text uses |
| FE-ASSET-SKETCH-01 | WARN | No picture, canvas, video or model, and the only drawing is a few simple SVG shapes |

Unknown means quiet, and a `NOT_RUN` line says so without changing the exit code: an unread stylesheet (remote, root-relative,
linked from a URL, `@import`), an unread script file, a script that loads or renames fonts, a selector with `:is()` or `:where()` that sets the font of a heading, a headline without a
known family, a headline that is visually hidden beside drawn letters.

Counted as drawing: SVG shapes outside links, buttons, lists and navigation, in an SVG without `<text>` that is no chart by
name and larger than an icon. CSS shapes are not counted and the limits say so. The threshold is set from the 46 real pages
and the fixtures, and stands here with the counts.

Fixtures live in `plugins/codexclaw/test/design-fixtures/`, outside the shipped skill, small, with a neutral subject: thin with a
system font, thin with a used face, unused face beside a canvas, letters alone with a used face, declared system font, missing
face, root-relative stylesheet, `@import`, font renamed by script, small headline.

Proof: copies of the three umbrella pages. v1 and v3 give the font and the thin page. v2 gives the font and is quiet about
the thin page, because its embedded face is used nowhere. The brief expected silence on both. The parent was told.
All 46 pages are run once, read only. Every finding is looked at.

Definitions: FE-TYPEFACE-01 and -02 in `typeface.md`, FE-ASSET-SKETCH-01 in `asset-requirements.md`, "Material".

Acceptance: criterion c-2, with that correction.
