# Bold placement, fixed for all three versions before anyone builds

The owner ranked 72 pages. Mean rank of 8, lower is better: taste 3.85, no skill 5.22, ours 5.30. He says that our titles all
crowd to the left, that bold arrangement has to be ordered for all three versions, and that when ours fails all three fail at
once. 15 of our 27 openings are one arrangement: title at the left, sentence and button stacked under it, picture at the right
or behind. With taste it is 3 of 27. This unit calls it the column.

- Request: the parent thread with the owner's words. Kind: meet a spec. Third and last round, from 3c4f62a1
- Goal: whoever plans the three films fixes the placement of each opening, a step before polish compares the three, the three
  differ in more than the story, and a warning is not excused by who made the page. Not included: other skills, push, release,
  a large comparison, composition cards, templates, a family list, a branch by model
- Done when: new tests fail on 3c4f62a1 and pass now, `npm test` and `npm run gate` exit 0, the reading set has at most 13988
  characters (13988 now, so every addition replaces something) and the working screen at most 9283 (9246 now), both trials are
  reported as they turned out, and the export equals the final commit
- Stop when: a trial still shows the column or two alike arrangements after one change of the text and a second trial. That is
  then the result and gets reported
- Ask the user if: two decisions of the owner contradict each other
- Research: [001](001_research.md)

What the numbers do not show: that placement alone decides the rank. The three columns of taste ranked 1, 1 and 3. Two of our boldly
arranged requests (Jane Doe, apples) lost all the same. Bold placement is the owner's order and is carried out as one.

| Phase | Document | Result |
|---|---|---|
| wp1 | this file | roadmap |
| wp2 | [010](010_placement.md) | text, measuring script, tests |
| wp3 | [020](020_trials.md) | two models, three first screens each |
| wp4 | [030](030_documents_export.md) | documents, full test, export |

| Guard path | How it is triggered | What proves it ran |
|---|---|---|
| Column reported | recorded places of the 54 openings | 17 pages named, 16 of them columns by eye, the one false hit by name |
| Alike pair reported | the same records | 10 pairs in 4 runs, two of them mirrored |
| Nothing found | three openings placed apart | the line says that this proves nothing |
| Title not found | a record without a title | the page is named as not measured, exit 3 |

Design documents to update: three READMEs, `structure/INDEX.md`, the skill guide of docs-site, `scripts/README.md`, `CHANGELOG.md`.
