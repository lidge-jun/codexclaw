# Signs of generated design (FE-AI-TELL-01, DEFAULT)

Read once, against the finished captures. This is a list of defects, not a style. The brief can ask
for any single one. Three or more that nobody asked for, in structure (what sits where, repeated
section shapes, nested cards), mean the page was filled in without a scene: go back to
[finding a direction](../direction/direction-process.md) (FE-SLOP-CONSENSUS-01). Fix the rest
directly. A finding of "none" is a valid result.

## Always wrong

- **Invented content**: customers, quotes, ratings, round proof figures ("10,000+", "99.9%"),
  default names (Acme, John Doe), the same avatar or date reused as if real
  (FE-CONTENT-REALISM-01, lint ids in [copy tells](../copy/copy-tells.md)).
- **Emoji as interface icons** in buttons, headings, cards or lists. Text the user typed is exempt.
- **A strip on one side of a box** for emphasis, selection or category, in any implementation:
  border, inset shadow, pseudo-element or child (FE-SIDE-ACCENT-01). Use a neutral surface step or a
  full 1 px outline plus a glyph, label or weight. Dividers, table lines, the underline of a
  selected tab, focus rings and a labeled data gutter are not accents.
- **Gradient-filled text** (FE-GRADIENT-TEXT-01).
- **Text about the page itself**: how the layout works, which widths it supports, what a section
  will show (FE-METACOPY-01).
- **Placeholders in a finished page**: empty image sources, placeholder services, dead `#` links.
- **Clipped menus and tooltips** inside an `overflow: hidden` parent (FE-CLIP-OVERFLOW-01).
- **Unreadable type**: under 12 px, body line height under 1.3, letters tighter than -0.03em in body
  text or -0.045em in display type (FE-TYPO-FLOOR-01).

## Signs, strongest first

| Sign | Do instead |
|---|---|
| Spaced all-caps label above headings (FE-EYEBROW-01) | Delete it. Keep a label only when it says something the heading does not, in sentence case |
| Pill or badge above the headline | Delete it, or put real news in the text |
| One headline word in another color, gradient, italic or serif (FE-HEADLINE-ACCENT-01) | Let size, weight and the line break carry it |
| Three equal cards of icon, heading and one sentence (FE-ICON-TILE-01) | Show the features in the product, or as text with different weights |
| Section numbers such as 01, 02, 03 without a real order (FE-SECTION-NUMBER-01) | Delete them |
| Colored glow, orb, blurred blob or grid texture behind content | The real product, a photograph or a flat surface |
| Purple, blue or many-colored gradient behind the headline (FE-HERO-GRADIENT-01), gradient cards and buttons (FE-GRADIENT-02) | One flat surface step, or one gradient that shows light, depth or data |
| Cards inside cards, sections drawn as floating cards | Bands with an inner width, hairlines, one container level |
| Border and wide soft shadow on the same box (FE-BORDER-SHADOW-01) | One of the two |
| Large number, small label, three times, in the hero (FE-HERO-METRIC-01) | A sourced number in a sentence, where it answers a question |
| Decorative status dots, pulsing "LIVE", sparkle for AI | A dot only for a state that changes, with text. Name the action |
| Fake charts, fake window frames, product screens built from empty boxes | A real state, real data or no picture |
| Monospace as a technical costume | Mono for code, commands and aligned figures |
| The same easing, 150 ms hover, radius and shadow everywhere, zoom on every image | Decide each by role, or remove it |
| Logo strip, three testimonials, four-column footer because pages have them | Only what the material supports |
| Everything in one hue, or a white and grey page with one default accent (FE-ONENOTE-01) | Let the photograph, the material or the place bring color, over whole areas |
| A price table, calculator or tool demo as the first screen of a page that sells something else | The offer, one action and a picture. The rest moves below |
| Every section the same height, form and strength | A strong section, then a quiet one |
| Every heading and paragraph centered | Start text at the left. Center where the composition gives a reason |

## The second default

Models told to avoid purple converge again: cream paper with a high-contrast serif and terracotta,
near-black with one acid accent and mono, newspaper rules on a product that is not a publication,
emerald instead of purple, plain black and white. Each is fine when the subject asks for it. Ask what
in the material or the place led to it. Without an answer it was not a decision (FE-REFLEX-TEST-01).
A familiar layout is no sign of anything: a large headline, a large picture and one clear action work.

## Easy to forget

A 404 page, legal links, a way back, a favicon, `<title>` and description, a skip link, meaningful
`alt` text, form errors that keep the input, hover and pressed states that do not move the layout.
