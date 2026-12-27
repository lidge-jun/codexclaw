# Proof of the scroll guide, and ten pages measured

Run by an Opus 5.6 tester on macbookpro2 in GOAT's own browser (headless Chrome 159) on 2026-12-27. Places come from
getBoundingClientRect, angle and width from the computed transform.

## The guide

| Case | Second version | After the repairs |
|---|---|---|
| Forward, back, ten jumps, link, 1440 x 900 | 0 px, 0 degrees, height between slots on an even path | same |
| Resize in the middle, also of the height alone | 0 px | same |
| A block that grows above the film, below it, a second late | 0 px | same |
| A block that grows inside the first section | 279 px off | 0 px, at the latest with the next scroll |
| 390 x 844 | pictures in the slots, no traveller, no sideways scrolling. Words of the held block ran behind it | repaired in the page, and the guide says so |
| Reduced motion, emulated by the browser. Script off | pictures in the slots, no animation | same |
| No ScrollTimeline | 0 px against the first case | same |
| Links beside, over and under the subject | real clicks work | same |
| Late picture, failed picture | the slots stay visible until it has loaded, and for good if it fails | same |
| Lazy picture in the hidden subject | never loads | loaded at once |
| Ended by the returned function. Page too short to scroll | nothing left. The slots stay | same |
| Small slots close to the edge of a framed section | 68 px off | 0 px |

The right column was measured twice: on the repaired copy, and on the final page of the skill (commit 73a11ddd) for the cases that had
failed, the scroll, the resize and the late pictures. The worst deviation was 0 px and 0 degrees.

The first version of the code failed with content that grew above the film. The reviewer had found that by reading.

Not tested: Safari, Firefox, a real phone, scrolling by touch.

## The sheet

The first scroll-sheet.mjs put the page into frames. GOAT's browser does not load a page in a frame (net::ERR_BLOCKED_BY_CLIENT). Nobody
tried to get around that. The tool now works with one tab and captures that the builder takes, which any host can do. That is
how the tester made the sheets of the ten pages. The tool then named three things wrong, and all three are repaired: a slow
turn, a step that is half held, and several subjects at once. The same tester then used the new
tool by its first lines alone: places agree with his own numbers. He found that this browser refuses `setTimeout(r, ms)` with a bare name and
that `stop` is a name of the browser, and both are changed. A covered element still counts as in view, and the tool says so.

## Ten pages at 1440 x 900, twelve positions

Middle x/y and size in percent of the window.

| Page | The subject | Middle | Size | Elements |
|---|---|---|---|---|
| 24f966 v1 | held, one composition | 50/50 | 100 x 100 | 1 |
| 24f966 v2 | travels, then a second drawing | 51/89 to 86/35, then 72/61 to 73/55 | 91 x 145 to 96 x 153, then 65 x 104 | 2 |
| 24f966 v3 | held, one composition | 67/54 | 64 x 90 | 1 |
| e84844 v1 | held, scrolls away at the end | 29/52 to 29/47 | 41 x 68 to 46 x 76 | 1 |
| e84844 v2 | travels and changes size | 55/47, 65/52, -5/55 | 78 x 96, 63 x 69, 148 x 175 | 1 |
| e84844 v3 | a new picture in each section | 69/54, then 28 across | 44 x 71, then 44 x 57 | 3 |
| a44483 v1 | a new picture in each section, held for a while | 50, 50, 58 across | widths 83 to 103 | 4 |
| a44483 v2 | the same | 54, 34, 34 across | widths 60 to 66 | 3 |
| a44483 v3 | the same | 50, 25, 27 across | widths 100, 42, 46 | 3 |
| 1a013c v1 | a new picture in each section, nothing held | 50 to 54 across | 100 x 100, tiles 21 x 33 | 5 |

So the parent's reading holds for the three Neon pages: the subject ends with its section. The owner's remark holds as well. Of
the nine pages made with a guide two move the subject to another place, 24f966 v2 and e84844 v2. The second of these came 2nd
in its request, the first came 6th, so movement alone does not decide.

What the sheets show besides: in e84844 v3 the opening is cut in two by the next section, two half umbrellas stand in the window,
and at the end words of the first scene shine through the dark one. In a44483 v1 words lie on the gloves. In 24f966 v3 a headline
runs under the header. "Unfinished" in anti-slop.md names these signs.

Captures: ~/.cache/codexclaw/bench/next-2612/evidence-measure/captures.
