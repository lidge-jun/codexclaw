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
linked from a URL, `@import`), an unread script file, a script that loads or renames fonts, a selector with `:is()` or
`:where()` that could hit the headline or something around it. A headline that is visually hidden beside drawn letters is not judged.

Counted as drawing: SVG shapes outside links, buttons, lists and navigation, in an SVG that is larger than an icon, is no
chart or logo by name and has fewer than one label per four shapes. Warned at up to 60 shapes with up to 3000 characters of
path data. On the real pages without a picture the drawings had 23, 26 and 28 shapes with 658 to 1155 characters. That is a
small sample, so the finding stays a WARN and asks whether the shapes stand for a real thing. Shapes made in CSS are not counted.

The fixtures stand in `plugins/codexclaw/test/design-finish.test.mjs`, small and with a neutral subject.

Proof: copies of the three umbrella pages. v1 and v3 give the font and the thin page. v2 gives the font and is quiet about
the thin page, because its embedded face is used nowhere. The brief expected silence on both. The parent was told.
All pages of the two running folders are run, read only, and every finding is looked at. On 2026-12-27 that were 57 pages:
5 with findings, all true in the source, 2 with an open typeface, 50 quiet. Before the last change 8 pages were open,
because a scope class around the headline was taken for the target of a rule.

Definitions: FE-TYPEFACE-01 and -02 in `typeface.md`, FE-ASSET-SKETCH-01 in `asset-requirements.md`, "Material".

Acceptance: criterion c-2. The parent confirmed on 2026-12-27 how to read it: v1 and v3 on both points, v2 on the font only.
