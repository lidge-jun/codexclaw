# Phase 5: a guide for scroll motion and a way to see it

NEW `references/build/scroll-motion.md`, opened with the shots written. A row in `references/index.md` links it, and
`scroll-interaction.md` points to it. That file keeps base state, guards and support, and its table keeps rows of similar length.

## Two constructions

**Held: the browser holds it.** A section taller than the window with a sticky child of `100svh`. The words are one common child
beside or above it. No script. It ends with the section.

**Travels: slots.** The subject is one element in a wrapper around several sections. Each section has a slot, an empty box in
its own layout, where the subject belongs. For slot i let c(i) be the scroll position at which the middle of the slot is in the
middle of the window, kept between 0 and the end. From c(i) to c(i+1) the middle of the subject runs down the page evenly from
slot to slot. So between slots its height in the window does not change: it is held, and words pass beside it. Only its side, size
and angle change, in a short stretch of length w around the border of the two sections: half a window, and never more than the
distance between the two positions. It starts at clamp(border - H/2 - w/2, c(i), c(i+1) - w), so it never begins before the
subject has reached its slot and is always over at the next one, also in sections shorter than the window and at the page end. From the first and to the last slot, which may stand off the middle, it glides to and from
that height. After the last slot it scrolls away with the page. Of slots with the same scroll position the last one counts, and the guide
says to give each slot a section of its own height. The subject crosses to the other side while the border passes, so the guide
asks for free space there, as high as the subject. One list of keyframes
describes the path. A `ScrollTimeline` plays it where it exists, a paused animation set by one scroll listener elsewhere, which
trails the scroll a little and may tremble. The list is made again when the width or the height of the
window, the fonts or the pictures change. On phones the path is not used, so an address bar that slides away costs nothing. Nothing is remembered,
so a jump, a reload and scrolling back give the same place.

| State | Layout |
|---|---|
| Wide | the slots leave a free side for the subject, and the words use the other |
| Phone | no side is free, so the subject is held in a band at the top of the window with its own ground, and words pass below it. That is the first construction, without script and without trouble from the address bar |
| Reduced motion, no script | the subject stands in the first slot or at the top of the held section and scrolls with the page. Later slots close, or hold a still when the words need that state |
| Links under the subject | `pointer-events: none` on the subject. The wrapper is `isolation: isolate`, words before and behind it by `z-index` |

The guide also says: turning and changing by the same number, rhythm, and when GSAP is worth it (several scenes that depend on
each other, snapping). The CSS way with `timeline-scope` is not taught, because the older file advises against it with a reason.

## A way to see it

NEW `scripts/subject-path.js`, a function for the console of the host's browser, with a selector for the subject. It takes two
positions per section, at least ten and at most 24, jumps without smooth scrolling and waits two frames. It prints the middle
and the size as shares of the window, the angle, which element it was, and held, travels, scrolls with the page or out of
sight. A scene drawn in a canvas may write its box to `data-box`. Without that the canvas is reported as a whole, with a note.

## Proof

Test page `plugins/codexclaw/test/design-fixtures/scroll-motion.html`, with both constructions and no look. The arithmetic of
keyframes and of the path script runs in the component test without a browser. In GOAT's browser at 1440 x 900 and 390 x 844:
forward, backward, after a jump, after a resize, reduced motion, script off. Until that ran, the guide carries no claim that
it was tested, and nothing is exported.

Then the six pages of e84844 and a44483 are measured and recorded here.

Acceptance: criteria c-6, c-7.
