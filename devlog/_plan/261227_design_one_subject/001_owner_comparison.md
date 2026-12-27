# The owner's comparison, 2026-12-26 and 27

The owner saw every page without its author and ranked what was usable. Points: 10, 7, 4, 2, 1, 0, -1, -2 for
places 1 to 8, and -3 for a page that was not ranked. Three other point tables gave the same order.

## Nine requests, opening and two scenes, 72 pages

Three models made three requests each. Per request there were three pages with `dev-design`, three with another
published design skill, one without a skill and one picture of a page from a commercial design product.

| Way | Mean | Mean of the page the agent chose | First | Not usable |
|---|---|---|---|---|
| Other design skill | 4.6 | 6.4 | 5 | 1 of 27 |
| Commercial product | 3.9 | | 1 | 0 of 9 |
| No skill | 0.3 | | 1 | 4 of 9 |
| `dev-design` at d7144f5d | -0.4 | 0.6 | 2 | 13 of 27 |

The skill lost with all three models. The day before, one model with an older version of the skill (afed18a2) had
been first in three of three requests, first screens only.

## Four requests, first screens, 32 pages

Two models, two pages per way and request.

| Way | Mean | Ranked | First |
|---|---|---|---|
| Rules for the first screen added | 3.3 | 5 of 8 | 2 |
| Other design skill | 0.9 | 4 of 8 | 0 |
| The same rules and a drawn composition card | 0.8 | 3 of 8 | 1 |
| `dev-design` at d7144f5d | -0.8 | 2 of 8 | 1 |

The gain of the rules came from one of the two models, and eight pages per way are few. Their effect is not proven. They
go into the skill as a trial that one revert takes out again. The cards showed no gain over the rules alone and are not
taken over. That is no evidence that cards do harm.

## How well agents chose

| Test | Pages the agent chose | Pages it did not choose |
|---|---|---|
| Four requests, ranked pages | 4 of 16 | 10 of 16 |
| Nine requests, other design skill, mean | 6.4 | 4.6 is the mean of all its pages |
| Nine requests, `dev-design`, mean | 0.6 | -0.4 is the mean of all its pages |

By pairs in the four requests: in 8 only the page that was not chosen was ranked, in 2 only the chosen one, in 2 both, in
4 neither. The two tests point in different directions. This supports showing every version to the person. It does not
show that agents choose worse than chance.

## What the owner said

- Our pages have far too many pictures, nothing goes on from scene to scene, and everything feels like a picture
  that is being enlarged. There is too little real 3D work.
- Pages without any skill were good at this. No kit and no recipe: make web effects with whatever tool, 3D or other,
  and avoid pages that are only images.
- Compose the effects of a site the way a film is composed. On the web scrolling plays it.
- The survey of similar sites pulls the page toward them. Use it, and then go to a very different feeling.
- Our openings are heroes for themselves. The better ones feel like the start of something.
- A made object is worked out to the last detail or taken in by the colors around it.
- If the agent is weak, its choice between versions is weak too. This is the owner's view, and the numbers above are
  mixed.

## What the pages show

- Median number of embedded pictures with the strongest model: 28 with `dev-design`, 16 with the other skill, 11
  without a skill. Rendered frames count one by one, so this is a rough measure.
- Within one request our best page kept one mug through all scenes. The two below it changed to another world or to a
  long list of small things.
- First screens that failed had a column of label, headline, paragraph and two buttons beside a picture, tables and
  tool panels, or text over text. The check script reported no failure on them.
- The scroll reference offered "a picture becomes the next ground" with `scale` as its first row and named only CSS.
- Builders of one task worked mostly without seeing their pages, because the preview server had died.

## Limits

One person ranked. Models and requests were not crossed. The last three requests were stopped early, and one page was
ranked before its last repairs. The raw rankings stay outside the repository.
