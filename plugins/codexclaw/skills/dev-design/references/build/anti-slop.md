# Defects and worn-out devices (FE-AI-TELL-01, DEFAULT)

Read once, against the finished captures. The first part is the floor and does not age. The second is
a dated observation and does. A finding of "none" is a valid result.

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
  text or -0.045em in display type (FE-TYPO-FLOOR-01).
- **Easy to forget**: a 404 page, legal links, a way back, a favicon, `<title>` and description, a skip
  link, meaningful `alt` text, form errors that keep the input, hover and pressed states that do not
  move the layout.

## Worn-out devices

Observed 2026-12-26. Check again by 2027-06-30, then delete what no longer applies.

Reason for the list: so many generated and template pages carry these devices that visitors pass over
them and a page built from them says nothing of its own. None is an error. Ask of each one what it
does here. If the direction has a reason, keep it and note the reason. If nobody can name one, it came
by default: remove it or let the content decide. Three or more without a reason in the structure of a
page mean it was filled in without a source: go back to
[finding a direction](../direction/direction-process.md) (FE-SLOP-CONSENSUS-01).

| Device | What it often stands in for |
|---|---|
| Small label, pill or badge above a heading (FE-EYEBROW-01) | A heading that does not say enough |
| One headline word in another color, slant or typeface (FE-HEADLINE-ACCENT-01), gradient-filled text (FE-GRADIENT-TEXT-01) | A headline without a point |
| Equal cards of icon, heading and one sentence (FE-ICON-TILE-01), cards in cards, every section as a card grid | Showing the thing itself |
| Every text block centered, every section the same height and form | A decision about axis and rhythm |
| Section numbers without a real order (FE-SECTION-NUMBER-01) | Structure |
| Glow, orb, blurred blob, grid texture, many-colored gradient behind the headline (FE-HERO-GRADIENT-01), gradient cards and buttons (FE-GRADIENT-02) | A picture, a material or a color with a reason |
| A colored strip on one side of a box (FE-SIDE-ACCENT-01), a border plus a wide soft shadow (FE-BORDER-SHADOW-01) | Hierarchy or a named state |
| Large number and small label, three times (FE-HERO-METRIC-01) | One sourced number where it answers a question |
| Emoji as interface icons, sparkles for AI, monospace as a technical costume | A clear name for the action |
| The same easing, hover, radius and shadow everywhere, zoom on every image | Roles |
| Logo strip, three testimonials, four-column footer | Material the product does not have |
| A white and grey page with one default accent (FE-ONENOTE-01), purple to blue, cream paper with a high-contrast serif and terracotta, near-black with one acid accent, newspaper rules | A color scheme with a reason (FE-REFLEX-TEST-01) |

A familiar layout is not on this list. Judge the combination of idea, content and composition.
