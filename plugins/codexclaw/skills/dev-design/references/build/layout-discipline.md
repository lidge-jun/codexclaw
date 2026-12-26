# Section layouts

Checks for a structure that already exists. The design record decides the structure.

## Hero basics

- The main message and the primary action are visible at 1440 and 390 px without scrolling.
- Plan type and image sizes together so neither crushes the other.
- A logo wall, trust strip or pricing teaser gets its own section below (FE-HERO-01 in [anti-slop](anti-slop.md)).

## Hero composition

**Alignment (FE-HERO-ALIGN-01, DEFAULT).** The chosen direction decides alignment and proportions.
Check the render: a left-aligned headline must not sit beside an empty half. Something in the other
half, behind the text or directly below has to carry weight.

**Split heroes (FE-HERO-SPLIT-01, DEFAULT).** A split hero is fine. The defect is a boxed, generic
screenshot or device frame that shows nothing real. Show a real product state, an authored graphic
or a photograph.

Apps, dashboards and tools do not open with a hero.

## Labels above headings (FE-EYEBROW-01)

None by default. Keep one only when it says something the heading does not.

## Section Layout Repetition Ban
Do not repeat one section layout without a reason in the content.

## Zigzag Alternation Cap
- Max 2 consecutive left-image/right-text alternating sections
- 3rd consecutive = fail. Break with full-width, vertical-stack, bento, or different family

## Section headers

Heading, then body at up to 65ch. A large left heading with a small paragraph parked at the right is a habit, so it needs a reason.

## Bento Rules
- Cell count: EXACTLY as many cells as content items. No empty cells.
- Rhythm: no one-sided repetition (6 left-image/right-text rows)

### Bento Composition (FE-BENTO-01, DEFAULT)

A bento is one composed object, not a pile of cards. Catch these failures before styling:

- **Ragged rows**: cells in the same visual row ending at different heights with dead air below the short ones. Compose on an explicit grid (`grid-template-rows` / `grid-row: span n`) so every row edge lands on a shared line. If a cell can't fill its slot, its span is wrong or its content is thin.
- **Uniform-span monotony**: 6+ cells all 1x1 is a card grid wearing a bento costume. A real bento has 1 dominant cell (2x2 or 2x1) and clear size hierarchy: big = most important, not "whatever fit".
- **Span-content mismatch**: cell size must track content weight. A 2x2 cell holding one metric, or a 1x1 cell with a cramped 4-row table, both fail. Resize the cell or recut the content.
- **Orphan tail row**: last row with 1 cell + void. Re-span the tail cell to full width or merge its content upward.
- **Sealed-box syndrome**: every cell = same radius + same border + same padding + same background. Vary surface treatment: let 1-2 cells go borderless, let an image bleed to cell edges, let one cell be a flat stat with no chrome.
- **Density whiplash**: one cell packed with a data table next to a cell holding 3 words. Balance per-cell content weight before styling.
- **Gap drift**: one `gap` value for the whole bento, followed by random local margins, breaks the object illusion.

**Pre-ship check**: screenshot the bento, squint. If it reads as one interlocking slab, pass. If it reads as boxes floating near each other, recompose spans before touching colors.

Boards inside an app follow FE-BENTO-APP-01 in [app screens](app-screens.md).

## Section Content Limits
- Long lists (>5 items): use cards/tabs/accordion/scroll-snap/carousel, not default <ul>
- Carousel is for browsing long homogeneous lists (product catalog, image gallery), NOT a default response to "복잡한" or "complex" briefs. If the design record does not specify list-browsing UX, do not add carousels.
- Spec sheets: 2-col card grid, scroll-snap pills, grouped chunks, or featured-vs-rest
- Quotes: max 3 lines, attribution = name + role [+ company]

## Page Containment (MANDATORY)
See `responsive-viewport.md` for the canonical containment rule (`max-w-[1400px] mx-auto`) and full explanation. Full-bleed sections break out with `w-screen` or negative margins; content inside stays contained.

## Responsive Transforms by Section Type (MANDATORY)

Every section type MUST declare its behavior at each viewport tier. "Tailwind handles it" is not a responsive strategy.

### Hero
- **Desktop (≥1024px)**: the structure in the design record.
- **Tablet (768-1023px)**: The same structure, adjusted until nothing is crushed or clipped.
- **Mobile (<768px)**: The 390 px layout in the design record. Main message and action visible without scrolling, no clipped or overflowing text.

### Split Text-Image (60/40, 50/50)
- **Desktop**: Side-by-side columns.
- **Tablet**: Side-by-side if container ≥900px with tighter gap; stack if container <900px (use `@container`, not viewport).
- **Mobile**: Always stack. Image first (product/visual), text first (story/narrative). Never side-by-side.

### Multi-Column Cards/Features (3+ columns)
- **Desktop**: `grid-cols-3` or `grid-cols-4`.
- **Tablet**: `grid-cols-2`.
- **Mobile**: `grid-cols-1`. Limit visible to 3-4 cards; rest behind "Show more" or horizontal scroll-snap.

### Full-Width Quote
- **Desktop**: Large text, generous padding.
- **Tablet**: Same layout, one font-scale step down.
- **Mobile**: `text-xl` max. `px-6`. Attribution inline below quote.

### Bento Grid
- **Desktop**: Multi-cell asymmetric layout.
- **Tablet**: Reduce to 2-column grid.
- **Mobile**: Single column. Each cell full-width.

### Zigzag (Alternating Left/Right)
- **Desktop**: Left/right alternation.
- **Tablet**: Same if container ≥900px, else stack (use `@container`).
- **Mobile**: Always stack. Consistent order (no alternation). Pick image-then-text or text-then-image and keep it.

### CTA Section
- **Desktop**: the structure in the design record.
- **Tablet**: Same, tighter padding.
- **Mobile**: Full-width button. Remove decorative elements. Consider sticky bottom bar (see `mobile-ux.md`).

### Logo Wall
- **Desktop**: Horizontal row or multi-row grid.
- **Tablet**: Wrap to 2 rows if needed.
- **Mobile**: Compact grid or wrapped rows. No orphan cells.

### Pricing/Spec Grid
- **Desktop**: 2-3 column card layout.
- **Tablet**: 2 columns.
- **Mobile**: 1 column. Featured plan first. Comparison table → accordion.
