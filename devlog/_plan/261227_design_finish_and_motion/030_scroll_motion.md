# Phase 5: a guide for scroll motion and a way to see it

Last conclusion (phase 3, commit 43477230): finishing is a step for the whole scroll, every shot is composed anew, and
scroll-sheet.mjs shows the whole scroll with the place of the subject. The path script of the first plan is part of it.

NEW `references/build/scroll-motion.md`. `direction-process.md` names it beside `scroll-interaction.md` ("Only with the shots
written, read"), `references/index.md` gets it in the row "Motion, scroll", and `scroll-interaction.md` points to it in the rows
for holding and travelling. Its own code for holding stays.

## Changed against the first plan

| Before | Now | Why |
|---|---|---|
| Slots are empty boxes, and one still replaces them without script | Every slot holds a finished picture of the subject in the state of its shot. The travelling element takes over from the pictures | The owner's answer: every scene is finished by itself. It also gives phone, reduced motion and no script one complete page |
| On phones a band at the top holds the subject for the whole page | The pictures in the slots, composed for the phone. A hold only inside a shot that needs it | The band is one composition for the whole page, which is what made the CNC pages look careless |
| `scripts/subject-path.js` | `scripts/scroll-sheet.mjs`, done in phase 3 | One tool for picture and path |

## The path

For slot i let c(i) be the scroll position at which the middle of the slot is in the middle of the window, kept between 0 and
the end. From c(i) to c(i+1) the middle of the subject runs down the page evenly, so its height in the window does not change.
Side, size and angle change in a stretch of length w = min(H/2, c(i+1) - c(i)) that starts at
clamp(border - H/2 - w/2, c(i), c(i+1) - w). Of slots with the same position the last one counts. Two animations play this, one
for the height and one for the rest, on a `ScrollTimeline` where it exists, else paused and set by one scroll listener. They are
made again when the window, the film or the media query changes. Nothing is remembered.

Checked by arithmetic on the reviewer's cases: 900/300/900/900 gives stretches 150-600, 600-1050, 1425-1875. A last section of
300 gives 1800-2100 at a page end of 2100.

## Proof

The page `plugins/codexclaw/test/design-fixtures/scroll-motion.html` has no look and carries the code of the guide. A component
test compares both texts and runs the arithmetic. In GOAT's browser on macbookpro2, by the owner's leave: forward, backward,
jump, link, resize, late content, 390 x 844, reduced motion, script off, no ScrollTimeline. Results in 031_proof.md, with the
measurement of the ten pages (e84844, a44483, 24f966 and 1a013c).

Acceptance: criteria c-6, c-7.
