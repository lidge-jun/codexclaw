# Finished versions, a chosen typeface, a subject that is held or travels

The owner ranked the first pages of the new comparison and said: "If it only gets the typeface right and stops doing
things carelessly, it is nearly perfect." He added that an object on our pages is almost never held in place or moved to
another place while one scrolls. This unit changes three things in `dev-design` and leaves the rest as it is: versions
are finished, the typeface is chosen from a picture of real candidates, and the subject has a place in every shot with a
guide that tells how to hold and move it. The check script and a small measuring script make all three visible.

- Request: two messages of the parent thread with the owner's words. Kind: meet a spec
- Goal: the changes below. Not included: other skills, push, release, the running comparison, a list of families, a kit,
  a recipe, a quota of held or moving scenes
- Done when: the tests that pin the changes fail on 9c44f7f5 and pass now, `npm test` and `npm run gate` exit 0, the
  reading set has at most 13988 characters (13968 now), and the trials are reported as they turned out
- Stop when: everything that needs no browser is done and the emergency stop on this machine is still set. Text, check,
  arithmetic and their tests go on meanwhile. Commits are fine, the export waits for the browser proof. Other outcomes: a model
  does not manage it with the text, which is a result and gets reported
- Ask the user if: the emergency stop may be released, or where else the browser may run
- Research: [001](001_research.md). Recorded in: this folder

The owner's answer to the CNC pages came during the work: every ranked page is made carelessly, over its whole length. So finishing the
whole scroll became a step of its own, every shot is composed anew, and a sentence that let one picture serve three scenes went.
The screen of this Mac stayed under its stop. The browser work ran on macbookpro2.

| Phase | Document | Result |
|---|---|---|
| wp1 | this file | roadmap |
| wp2 | [010](010_check.md) | the check notices fonts and thin pages |
| wp5 | [030](030_scroll_motion.md) | the guide for scroll motion and the path script |
| wp3 | [020](020_text.md) | skill text, type sheet, tests, a reader who tries to cheat |
| wp6 | [040](040_trials.md) | two models build three scenes each |
| wp4 | [050](050_documents_export.md) | documents, full test, export |

wp3 ran before wp5. The text names the guide since the guide exists. wp4 runs last. The numbers follow the order in which the owner's
messages came.

| Guard path | How the check triggers it | What proves it ran |
|---|---|---|
| Headline without a loaded font | fixture made from the umbrella pages | WARN or FAIL with the id, and none on a page with a used font |
| Declared reason for a system font | the same fixture with the comment | the finding is gone |
| Thin page | fixture with few shapes, one with letters alone, one with a canvas | WARN on the first only |
| Fonts that cannot be known | root-relative sheet, import, font renamed by script | no finding, a NOT_RUN line |
| Guide without script, with reduced motion, after resize | test page in GOAT's browser | recorded path in each state |

Design documents to update: three READMEs, `structure/INDEX.md`, the skill guide of docs-site, `scripts/README.md`, `CHANGELOG.md`.
