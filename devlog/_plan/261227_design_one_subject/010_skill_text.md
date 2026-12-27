# Phase 2: the skill text and its tests

Paths are relative to `plugins/codexclaw/skills/dev-design/`. The parent's draft was read against the decisions. These
points were weak and change:

| Weak point in the draft | Change |
|---|---|
| A page in which nothing changes was as good as any other | It needs a reason from the brief, the idea or the person |
| "Far from how they feel" stood in the visitor's sentence and bound no film | Step 2 says it of each film, also when the idea is familiar |
| The reading set had 15834 characters, the working-screen set 9609 of 9283 | See "Lengths" |
| `opening.md` allowed its habits only when the brief asks, which closes directions | A reason from the brief or the idea is enough |
| 3D was named and nothing told a builder how to tie it to the scroll | "Live 3D" in `motion.md`, beside the frame sequence |
| `asset-requirements.md` asked for a "generated hero image" on every landing page and listed picture heroes of Korean services | The subject may be a model, a film or a drawing. The Korean list goes, because it hands out the look of the trade |
| `visual-hierarchy.md` gave every opening "one picture" | "one main event" |
| `asset-requirements.md` set six frames for a landing page and eight for a website, one per section, and showed a hero picture as its recipe | The table and "one image per section" go. As few pictures as the shots need, and the same subject in a new state instead of the next picture |
| `motion.md` told builders to pick the first tool that does the job, from CSS up to a new library | That order is for interface motion. A shot takes the tool that makes its change best |
| `performance-budget.md` and `preflight-full.md` cap JavaScript at 150 KB and exempt only media | A 3D library for a shot counts as media, under the same conditions: the still first, loaded near the viewport |
| Step 4 said that agents "pull toward the ordinary". The evidence is mixed | An agent's ranking is not shown to match the person's |

## Lengths

| File | d0dfee1f | Draft | Target |
|---|---|---|---|
| `SKILL.md` | 5565 | 5843 | 5560 |
| `trade-survey.md` | 1070 | 1167 | 1120 |
| `direction-process.md` | 7353 | 6686 | 5550 |
| `opening.md` | none | 2138 | 1750 |
| Together, at most 13988 | 13988 | 15834 | 13980 |

What goes from `direction-process.md`: the second half of the film paragraph, sentences that the main file or the survey
already says, the medium list, the explanation of record and critic. In `SKILL.md`: longer wordings, no rule.

## MODIFY references/direction/direction-process.md

Principles before the steps, in three paragraphs: composed as a film before the opening is built, one thing goes
through it, the change is made with any tool. Seven steps become five: the record and
the critic join step 5. The headline rule stays in step 3, so that it survives if the opening file goes. Step 5 gains
"Repair the weakest shot first".

## NEW references/direction/opening.md

One thing carries it. What it says, in few words. The screen every agent draws. Look at it small. From the
variant that did best in the four requests. Its measured gain came from one model and eight pages. It is a trial and
gets its own commit: the file, the link in `SKILL.md`, one line in step 2 of the direction file, the index row and its
test. One `git revert` takes it out, and no rule that has to last stands only there. No line of the skill calls the
effect proven.

## MODIFY SKILL.md, references/direction/trade-survey.md, references/index.md

- `SKILL.md`: link to the opening file, "or to leave something out", made objects in the craft line, no text over other
  text, question 4 on what goes on through the page.
- `trade-survey.md`: what you have just seen pulls your page toward it, so note the feeling these sites share and close them.
- `index.md`: the opening file, and the method called revised and untested.

## MODIFY references/build/scroll-interaction.md, motion.md, asset-requirements.md, references/direction/visual-hierarchy.md

- Scroll table: the row that offered to enlarge a picture goes, a row for a thing that turns, opens or is entered comes.
- `motion.md`: "Live 3D" with one progress number, a still from the same scene, and when to render instead.
- The other two as in the table above.

## MODIFY plugins/codexclaw/test/design-direction.test.mjs

- The reading set counts `opening.md` and its limit goes down from 14000 to 13988.
- New or changed assertions for decisions 1, 2, 4, 5, 6 and 7. A sentence that only moved is pinned in its new file.
- Seven tests fail on the draft. The floor, truth, versions, attraction, headline, audience and record keep their
  assertions, at most with the shorter wording. Steps 6 and 7 are read in step 5. "A still shot on equal terms" becomes
  "a still shot is a shot, a page without change needs a reason". The shot table loses its version and hands-on columns.
- Proof: the new test file with the skill of d0dfee1f in a scratch copy. The failure has to come from the named assertion,
  so the copy gets a stub of `opening.md`.

## The fresh reader

A subagent that saw none of this reads only the skill, as the builder of a new page. It reports contradictions,
loopholes and places that push toward still pictures or one look. Each finding is fixed or answered in `011_reader.md`.

Acceptance: criteria c-1, c-2 and c-4.

## What changed while building

- Decision 10 came in. The typeface has a paragraph in step 3 and its own file, opened when needed.
- The colors "cream with a thin serif" and "near-black with one accent" left the opening file. `anti-slop.md` keeps them
  with a date, and a list of looks before the build works against open directions.
- Lengths at the end: `SKILL.md` 5589, survey 1047, direction 6005, opening 1327, together 13968 of 13988. The
  working-screen set has 9235 of 9283.
- "What comes first, the usual screen" stays a legal third film only through "at least two of the three", and "familiar is
  no reason to reject" moved into the choice when no person answers.
- The trial of the first screen is the last commit on the skill, so that one revert is enough.
- Slip in the process: the step from audit to build was recorded late. Most of the text was written while the loop still
  showed the audit phase. The audit itself had passed without blockers before the first edit.
- The trial also has one line in `CHANGELOG.md` under Unreleased. A revert after today has to take that line out by hand.
