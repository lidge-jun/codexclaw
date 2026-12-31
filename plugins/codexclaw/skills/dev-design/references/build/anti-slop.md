# Defects and worn-out devices (FE-AI-TELL-01, DEFAULT)

Open it with the captures of the whole scroll. Work through "Unfinished" in every round. Read the other two parts once: the defects are the
floor and do not age, the worn-out devices are a dated observation and do. For those two "none" is a valid result.

## Unfinished (FE-FINISH-01, DEFAULT)

Work through the captures of the whole scroll, not only the opening. A visitor calls a page careless for what they see,
and one careless place is enough. Write each finding as place, what one sees, repair. Look for:

- **The thing itself**: an edge that is rough, stepped or cut off, a surface without material, a shadow that belongs to no
  light, a joint that does not meet, a side that was never made, a part that floats, lettering on it that is false, too few pixels
  for double size.
- **Its place**: a cut-out that does not belong to its ground, a visible edge of the picture, light or sharpness that jumps
  from one state to the next, one rich part beside one empty part,
  several ways of drawing or rendering side by side without a reason.
- **Between two scenes**: an empty window, two scenes half visible, words over words or cut by an edge or a header, a layer that
  shines through the next scene, the subject jumping, vanishing or
  doubled, a fade in place of the change that the shot list promised, something
  taken away that leaves no gap.
- **Later scenes**: less care than in the opening, the same layout again with other words, an old state left standing.
- **The end**: the subject has no last state, the page just stops, the action stands alone in an empty area or
  does nothing when it is used.
- **Words and spacing**: a line that hangs, text against an edge, sizes that nearly match, gaps without a reason, controls
  in the look of the browser beside a designed page.
- **At 390 px**: the subject cut at random or shrunk to a stamp, words on top of it, a scene that only existed on the desktop.
- **In use**, for an app, which no capture shows: a field that opens another page, a composer left under an open search, a
  keyboard that will not leave, a list that jumps when search opens, sheets with different headers, the same question twice. The tests are
  in [interaction craft](interaction-craft.md).

Repair what is there before you add anything. If a thing cannot be brought to the level of the rest, make it in another way.
If that fails too, the report names it as unfinished. An empty list on the first round usually means that nobody looked at
double size.

## Defects, whatever the direction

- **Invented content**: customers, quotes, ratings, round proof figures ("10,000+", "99.9%"),
  default names (Acme, John Doe), the same avatar or date reused as if real, fake charts and product
  screens built from empty boxes (FE-CONTENT-REALISM-01, lint ids in
  [copy tells](../copy/copy-tells.md)).
- **State shown by color alone**, or a "LIVE" dot for a state that never changes.
- **Text about the page itself**: how the layout works, which widths it supports, what a section
  will show (FE-METACOPY-01).
- **Placeholders in a finished page**: empty image sources, placeholder services, dead `#` links.
- **Clipped menus and tooltips** inside an `overflow: hidden` parent (FE-CLIP-OVERFLOW-01).
- **Unreadable type**: under 12 px, body line height under 1.3, letters tighter than -0.03em in body
  text or -0.045em in display type, unless display letters are meant to touch and stay readable (FE-TYPO-FLOOR-01).
- **Easy to forget**: a 404 page, legal links, a way back, a favicon, `<title>` and description, a skip
  link, meaningful `alt` text, form errors that keep the input, hover and pressed states that do not
  move the layout.

## Worn-out devices

Observed 2026-12-26. Check again by 2027-06-30, then delete what no longer applies.

These combinations are what models produce by habit. A survey of the trade shows something else,
what is common in that trade. Visitors pass over both. **An entry is the combination. One part alone
means nothing**. Whether a WARN on it is harmless is for a reader who neither built nor coordinated the
page. When a whole combination appears, that reader asks what it does here. With a reason in the
direction that convinces the reader, it stays, and the report notes the reason. If nobody can name
one, keep what attracts and work the parts that came by habit over with the source of the
[direction](../direction/direction-process.md) (FE-SLOP-CONSENSUS-01). The list never decides
between versions.

Banning a look starts the next one, as the second row shows. So read this list together with the
record of your recent work: what your last pages share belongs here too (FE-REFLEX-TEST-01).

| Combination | Date | Source |
|---|---|---|
| Cream or warm off-white ground, serif headline with one word in italics, small spaced capitals above it, numbered sections | December 2026 | A [test of 36 quick pages](https://regards.design/blog/why-ai-websites-look-the-same), 32 of them on cream. None of [254 real homepages](https://lookjar.com/blog/website-looks-ai-generated) had cream, serif and italics together |
| Field of color or grey, very heavy grotesk headline from the same two typefaces, tilted card, row of large numbers | December 2026 | The same test, 24 pages made after the first row was banned |
| One stock icon set, glass surfaces, rounded cards with blurred shadows, small capitals above titles, one colored word in the headline | October 2026 | A count of 65 generated sites, quoted in the second article |
| Centered headline with a pill above and two buttons, glow or purple gradient behind, three equal cards of icon, heading and sentence | Until 2026 | Earlier editions of this list, not counted |
| White and grey page, one default accent, every section a card grid of the same height, logo strip, three testimonials (FE-ONENOTE-01) | Until 2026 | Earlier editions of this list, not counted |

Both articles come from sellers of design references who tested their own work.

The scripts name these parts: FE-EYEBROW-01 (label above a heading), FE-HEADLINE-ACCENT-01 and
FE-GRADIENT-TEXT-01 (one word set apart, gradient text), FE-ICON-TILE-01 (equal cards),
FE-SECTION-NUMBER-01, FE-HERO-GRADIENT-01 and FE-GRADIENT-02 (gradients), FE-SIDE-ACCENT-01 (a strip on
one side of a box). Seen by eye only: FE-BORDER-SHADOW-01 (border plus wide shadow), FE-HERO-METRIC-01
(three large numbers).

A familiar layout is not on this list. Judge the combination of idea, content and composition. For an opening, the column is
ruled out by [the first screen](../direction/opening.md).
