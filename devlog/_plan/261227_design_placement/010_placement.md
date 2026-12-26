# Phase 2: placement in the plan, the comparison before polish, the warnings

## MODIFY references/direction/direction-process.md

Step 2, in the list "For each", the line on the opening becomes:

> - **the placement of the opening**, by `references/direction/opening.md` and fixed now, at 1440 and 390 px: where the title stands,
>   how large it is, how it meets the subject, and where sentence and action stand, apart from the title where that helps

Step 2, end. "Compare stories and compositions before you build" becomes:

> **All three are placed boldly and far apart.** Before any builder starts, write the three side by side. They differ in placement,
> scale of the subject, light or dark ground and medium, so that they do not fail together. None is the column, unless the brief asks
> for it. Bold still means readable, the offer understood and the action found at once. If two are placed alike, or the same thing
> changes in the same way, two are one.

Step 3, hand-over, after "nothing about the other films":

> The builder may make its placement bolder and never returns to the column.

Step 3, new step before the finishing:

> **Stop when the three openings stand, before anyone polishes.** Put their captures side by side, each 360 px wide, and compare
> placements. `scripts/placements.mjs` helps: a hit counts, its silence proves nothing. Is one the column, or are two arranged alike,
> also mirrored? Then arrange it anew now.

Step 4 keeps the comparison of whole sheets. Its sentence on two that open alike is shortened, because the step above covers it.

## MODIFY references/direction/opening.md

The first habit becomes a paragraph of its own, and the first line excepts it:

> A reason from the brief or the idea overrules each line, except the column: only the brief can ask for that.
>
> **Never the column**: title at the left, sentence and action stacked under it, picture at the right or behind.

"Look at it small" keeps one question, whether there is a shape one would know again. The rest moved to step 3.

## MODIFY SKILL.md, step 5

> Fix every FAIL and every WARN. Whoever built or coordinated the page excuses none: either a reader who did not build it is
> convinced at double size, or it is built again by other means.

`scripts/README.md` and the paragraph on FE-ASSET-SKETCH-01 in `asset-requirements.md` say the same. The message of the check names it too.

## NEW scripts/placements.mjs

    node placements.mjs --probe                   prints a function to run in each opening
    node placements.mjs places.json               a JSON list with its results, one per version

It prints the place of title, sentence and action per version, then `COLUMN` and `ALIKE` lines. Exit 1 with a hit, 0 without one, 3 for wrong
input. Without a hit it says that this proves nothing. The rules are the two of 001. It suggests no arrangement.

## Tests

- `design-direction.test.mjs`: the sentences above, and that the earlier excuse is gone
- NEW `placements.test.mjs` with `design-fixtures/opening-places.json`, the 54 recorded openings without their words: 15 hits, all
  columns by eye, 9 pairs, the three misses by name, a page without title, wrong input
- Each new assertion is run against the text of 3c4f62a1 and has to fail there

Acceptance: criteria c-1, c-2, c-3. The reading set is counted after every change.
