# What the pages, taste and the web say

## The 54 openings, measured

All 27 openings of ours and 27 of taste were opened at 1440 x 900 in GOAT's browser on 2026-12-27. A function in the page
returned the boxes of title, sentence and action. It counts only text that is really on top at its place, because the earlier
measurement took titles of later scenes on pages with fixed scenes. 51 of 54 pages gave a title. The three others are
2f5123 v2, 3dda13 v3 and 12dd24 v2, where the letters are drawn or covered.

Compared with the classification by eye in `full2-2612/private/findings.md`:

| Rule | Hits | Correct | Missed |
|---|---|---|---|
| Column: title starts in the left 15 % and ends before 60 %, sentence and action start within 5 % of it, each closely below | 15 | 15 | 3 of 18: bfcf82 v3 (no sentence), 584166 v2 (sentence beside the title), e79d21 v1 (title too wide) |
| Alike: middles of title, sentence and action each at most 12 % of the window apart | 9 pairs in 5 runs | 9 | not counted by eye beforehand, so unknown |

The limits were chosen on the same 54 pages, so they fit these pages better than new ones. A hit is worth trusting. No hit proves
nothing, and the eye decides.

## How taste separates its versions

`scripts/style.mjs` draws layouts without repeats. For four layouts with a full picture it adds one of eight places for title and
action. The place of the sentence is never printed. In a lane's test one run for three gave three different shapes 60 times of
60, and three separate runs did so 9 times of 20. What separates them is one planner that sees all three.

## Lanes

| Lane | Handle | Answer |
|---|---|---|
| What taste draws and what a builder receives | explorer 01a2b48a-2721-7b30-9907-11ea54856dd9 | Assign three complete arrangements in words, then compare the built openings with them. A draw helps only if one planner draws for all three |
| Counter-evidence against ordered placement | explorer 01a2b48a-2855-7470-801b-31d0e814efcf | Nothing found against bold placement. Fixed templates can make results more alike. Reading order, contrast over pictures and 320 px are the risks |

## Sources

| ID | Source | Opened | Supports |
|---|---|---|---|
| S1 | https://github.com/Leonxlnx/taste-skill | opened 2026-12-27 | MIT license, the draw without repeats |
| S2 | https://www.w3.org/WAI/WCAG22/Understanding/meaningful-sequence.html | opened 2026-12-27 | the order in the document keeps its meaning when words stand apart |
| S3 | https://www.w3.org/WAI/WCAG22/Understanding/focus-order.html | opened 2026-12-27 | an action far from the title is allowed if the order stays logical |
| S4 | https://www.w3.org/WAI/WCAG22/Understanding/reflow.html | opened 2026-12-27 | stacking on a phone is allowed |
| S5 | https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html | opened 2026-12-27 | contrast of a title over a picture |

The lanes also named papers on sameness of generated text. They were read as search summaries only, so nothing here rests on them.

## Alternatives

- The planner assigns three placements in words and compares them. Chosen. It needs no list, and the planner is the only one who
  sees all three.
- A draw of positions. Not chosen. A useful draw needs a list of places, which is close to the cards the owner dropped, and the
  lane's test shows that the single planner does the separating. It comes back if the trials fail.
- The text alone, as in `opening.md` since the second round. It already names the column as a habit, and 15 of 27 came out as one.

## Decisions changed

| Decision | Before | After | Caused by |
|---|---|---|---|
| Who places the words | each builder | the planner, for all three at once | the 54 openings, S1 |
| The column | a habit, allowed for a reason | only if the brief asks | the owner |
| A measuring aid | not trusted | a script whose hits count and whose silence does not | the table above |

## Counter-evidence

- One lane advised to allow a conventional opening and two similar ones where the content suits it. The owner decided otherwise.
  Its conditions for reading, contrast and phones are kept, and `SKILL.md` already demands them.
