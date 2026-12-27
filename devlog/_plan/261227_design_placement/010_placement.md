# Phase 2: placement in the plan, the comparison before polish, the warnings

An independent reader audited the first draft of this document (explorer 01a2b492-58dd-7f40-b8f3-a37f6b927ad3, PASS with 15 findings).
What changed by it is marked (audit). The sentences and the script were drafted during the roadmap cycle, earlier than the order of the
loop wants. They were checked, tested and committed in the cycle of this phase.

## MODIFY references/direction/direction-process.md

- Step 2, list "For each": **the placement of the opening**, by `opening.md`: where the title stands, how large it is, how it meets the subject,
  and where sentence and action stand, apart from the title where that helps.
- Step 2, end: **All three are placed boldly.** The placements are written side by side before any builder starts. No two are alike, also
  mirrored, and none is the column. Never do all three share the scale of the subject, a light or dark ground, or the medium (audit: light or
  dark has two values, so three cannot all differ). Bold still means readable, the offer understood and the action found at once, at 1440 and 390 px.
- Step 3, first: **First only the three bare openings**, words and subject in place, nothing refined. Every builder stops there and returns its page (audit: before, each builder finished
  alone and there was never an unpolished stage). The captures stand side by side at 360 px, and a column, an alike
  pair or three that share scale, ground or medium are arranged anew and compared again. A hit of the script is a WARN.
- Step 3, hand-over: also step 5 of the main file (audit), and the builder may make its placement bolder and never returns to the column.
  "Decide where the words go" is gone, because it opened the decision again (audit).
- Step 4: the comparison of step 3 is repeated (audit: polish can bring it back).

## MODIFY references/direction/opening.md

Only the brief can ask for the column. **Never the column**: title at the left, sentence and action stacked under it, whatever stands at the right or
behind. On a phone they may stack (audit: stacking is normal there).

## MODIFY SKILL.md, step 5, and every place that offered an excuse

> Fix every FAIL and WARN. Only such an agent or the person may clear a WARN, at double size where it is
> visual. Otherwise rebuild it by other means or report it.

Such an agent is the one of step 4, who neither built nor coordinated the page.

`anti-slop.md`, `asset-requirements.md`, `typeface.md` and `scripts/README.md` say the same (audit). `finish-lint.mjs` no longer drops its WARN
for a comment with a reason. It prints the reason for the reader (audit).

## NEW scripts/placements.mjs

    node placements.mjs --probe                   prints a function to run in each opening
    node placements.mjs places.json               a JSON list with its results, one per version

`COLUMN` and `ALIKE` lines by the rules of 001. Exit 1 with a hit, 3 for wrong input or a part that was not found (audit: 0 would read as
clean), 0 otherwise with the sentence that silence proves nothing. It suggests no arrangement.

## What went out to make room

13988 characters were in use, 13984 are now, and 9277 for a working screen. Gone: sentences that another file of the reading set also says (only
still pictures, different from the surveyed sites, letters alone, fresh eyes on each page, what the opening holds), "a thin third version is worse
than a missing one", "letters may be drawn or altered", "a silent fallback is unfinished", "the idea chooses the medium" (it excused a shared
medium), the habits that `check.mjs` reports by itself (one accented word, 01 / 03, frames), one or two groups of words, and one strong
contrast. The scroll guide and the type sheet are unchanged. The finishing step only says more exactly who the fresh reader is.

## A reader who tried to get around the text

Explorer 01a2b49c-e661-7322-a1f0-4dae1e11a136 found twelve gaps, FAIL. Closed: an opening arranged anew was never compared again, a hit of the
script was no WARN and could be waved through, "not the same in all three" had two readings, "bare" could mean grey boxes or a finished
page, a builder could brief its own reader, an agent without subagents had no order to follow, an empty right side was no "picture", the last
look did not repeat the comparison, and "finish each page" had been cut by mistake. Not taken: "no design system can ask for the column". An
existing design system is the client's own rule and stands above this skill. Kept against the advice: the builder may make its
placement bolder, because the owner asked for it.

## Tests

- `design-direction.test.mjs`: three new tests, and the pinned sentences that were cut or reworded
- `design-finish.test.mjs`: a reason for a system headline is shown and clears nothing
- NEW `placements.test.mjs` with `design-fixtures/opening-places.json`, the 54 recorded openings without their words
- Run against 3c4f62a1 in a scratch copy, they have to fail

Acceptance: criteria c-1, c-2, c-3.
