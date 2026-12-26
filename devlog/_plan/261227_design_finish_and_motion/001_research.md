# What the pages, the threads and the web say

## Why the typeface text did nothing

| Thread | What happened |
|---|---|
| Neon, page a44483 | The coordinator opened `typeface.md` with four other files. Three minutes later it asked the Fontsource list for 18 names it had written down from memory and took from those. No comparison was made |
| Astra, page e84844 v2 | The builder opened `typeface.md` in one dump of 40 KB. One minute later it fetched Manrope, with no other candidate. The finished page declares that font and never uses it. The headline runs in the system font |
| Astra, coordinator | Its brief to the builder of v2 said "Use inline SVG and CSS-generated rain, no external assets" and named the files to read without the typeface file |

So the file was read. What was missing is a step that leaves a picture, candidates that come from a catalogue, and a
hand-over that neither limits the means nor leaves out a file. The first-hand source of the bare pages is the
coordinator's brief. That our words "drawing in code" invited it is possible and not shown.

v1 and v3 of e84844 have 28 and 23 simple SVG shapes as the finished check counts them, no picture, no canvas and the system font. The checker said nothing.

## Lanes

| Lane | Handle | Answer |
|---|---|---|
| How live pages hold or move one object | explorer 01a2b33f-3eaf-7c40-a3e4-aab48e2dfe59 | From source only, because the browser was stopped. A sticky stage in a tall wrapper recurs on three of five pages. One page moves an object through sections, in one fixed canvas |
| What breaks, and the robust construction | explorer 01a2b33f-3ecc-7091-a599-3133269cf992 | One sticky stage in a tall wrapper, an inner child moves. Places from measured slots with script, or as fractions of the stage with CSS |

## Sources

| ID | Source | Opened | Supports |
|---|---|---|---|
| S1 | https://www.apple.com/airpods-pro/ | opened 2026-12-27, source only | held for about 1350 px in a sticky stage |
| S2 | https://rivian.com/r1s | opened 2026-12-27, source only | sticky stage, turned off on small or touch screens |
| S3 | https://www.ledger.com/ | opened 2026-12-27, source only | a held column that swaps three pictures. On phones each step has its own |
| S4 | https://pudding.cool/2017/05/song-repetition/ | opened 2026-12-27, source only | a pinned chart that comes to rest at the end of its section |
| S5 | https://oryzo.ai/ | opened 2026-12-27, source only | one object in one fixed canvas through all scenes, about 1.1 MB of script |
| S6 | https://drafts.csswg.org/css-position-3/ | opened 2026-12-27 | sticky stays inside its containing block |
| S7 | https://drafts.csswg.org/css-overflow-3/ | opened 2026-12-27 | hidden and auto capture sticky, clip does not |
| S8 | https://drafts.csswg.org/css-values-4/ | opened 2026-12-27 | svh is stable, dvh changes while scrolling |
| S9 | https://source.firefox.dev/docs/performance/scroll-linked_effects.html | opened 2026-12-27 | motion by scroll events trails the scroll |
| S10 | https://unpkg.com/@mdn/browser-compat-data/data.json | opened 2026-12-27 | view-timeline and timeline-scope in all three engines since 2026-10-27 |
| S11 | https://gsap.com/community/standard-license/ | opened 2026-12-27 | free for commercial use, one exception for tools that compete with Webflow |

## Alternatives

- One sticky stage in a section taller than the window. Chosen for a subject that is held in one section, and on phones. The
  browser holds it, it ends without script.
- One element whose path runs through measured slots. Chosen for a subject that goes through several sections. Two audits of
  the arithmetic led to it. No source shows this exact form, so the browser proof decides.
- `position: fixed` for the subject. It needs script to end, and a transformed ancestor breaks it.
- CSS anchor positioning between slots. Follows only one anchor while scrolling.
- A held frame per section, as on our pages. It holds, and the object ends with its section.

## Decisions changed

| Decision | Before | After | Caused by |
|---|---|---|---|
| Typeface step | read a file, compare | one sheet with real candidates from a catalogue, made by a script | the two threads |
| Hand-over to builders | list of things to pass on | also: no limit on the means, and the coordinator looks at each result | the Astra brief |
| Scroll guide | one row and a fragment per scene | a guide of its own for one subject through all sections | S1 to S10 |

## Counter-evidence

- Only one of five pages found moves an object between sections. It is rare, costly and possible. So the guide prescribes
  no movement, and the list may say that the subject stays in one place.
- Scripted movement trails the scroll. The guide gives the whole path to the browser as keyframes, and script follows the scroll only
  where `ScrollTimeline` is missing.

Not found: iOS reports on fixed gaps, Safari sticky jitter, measured paths of these pages. The parent expected the check to
stay quiet on the font of v2. It cannot, because that font is unused.
