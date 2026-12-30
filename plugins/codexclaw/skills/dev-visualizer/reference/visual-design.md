# Visual design for explanatory documents

Choose composition and visual language before authoring. Preserve requested format, supplied template, brand, and content coverage. Pair with [svg-and-interaction.md](svg-and-interaction.md) for geometry and behavior.

## Reading task & representation

Name audience, question, and size first; distinguish single-read documents from repeated references. Lead the first viewport with the conclusion, decisive comparison, or mechanism; keep assumptions and source dates beside claims. Never infer a slide deck, theme picker, or app from "visual."

| Reader needs to… | Start with… | Preserve… |
|---|---|---|
| Compare exact values | Semantic table or aligned dot plot | Units, common scale, full labels |
| Understand change over time | Line chart with dated observations | Missing intervals, forecast boundary |
| Understand a mechanism | Annotated flow or sequence | Direction, action verbs, branch conditions |
| Find responsibility | Lanes or grouped hierarchy | Ownership, cross-boundary handoffs |
| Explore sensitivity | Input, computed output, comparison | Formula, range, baseline |
| Read an argument | Prose + supporting figures | Qualifications, evidence, counterexamples |

Write each figure's one-sentence takeaway caption before drawing it; revise the encoding if labels do all the work. Pair dense systems with overview + detail sections; never enforce a per-section diagram quota.

## Composition discipline

- Group by reader question; rank by size/contrast so the main result outranks supporting proof.
- Use proximity and alignment before borders/containers; cards fit actionable items, aligned rows fit comparisons.
- Align axes across adjacent comparisons; preserve stack order on mobile; separate evidence from interpretation via captions/labels, not unexplained color.
- Paginate or split long tables cleanly—never drop rows.

### REPORT-DESIGN-01 A report is set like a publication, not a dashboard (STRICT for delivered reports)

Avoid machine-made dashboard reflexes in printed/PDF reports:

| Reflex part | Reads as | Use instead |
|---|---|---|
| Big-number stat-card row | SaaS landing page | Compact key-figures table (`지표 · 기준 · 현재 · 변화`) or inline number |
| Tinted rounded callout / left-accent bar | Chatbot answer | Indented paragraph with run-in bold lead, no box/side stripe |
| Numbered circles, icon bullets, badge chips | Slide template | Plain numbered list or prose |
| Default box-and-arrow SVG | Diagram of nothing | Directly labeled data chart (bar/line/dot), or no figure |
| Tracked uppercase eyebrow, decorative bar, gradient | Startup deck | Small issuer name + `0.6pt` rule |
| Identical section rhythm everywhere | Generator | Vary rhythm: prose-only sections + one argument-carrying exhibit per page |
| System default sans everywhere | No identity | Chosen heading serif (`Noto Serif KR` / `KoPubWorld Batang`) + body sans (`Pretendard` / `Noto Sans KR`) |

Keep: `0.3–0.8pt` hairlines, whitespace, type hierarchy, one accent (claim-carrying series + ask only), top/bottom-rule tables without fills, ~36 Korean-char text measure with full-width exhibits (`assets/paged-report.html`). Supplied brand tokens replace defaults.

## Optional art directions (pick only when brief is open)

| Direction | Palette (surface / ink / accent) | Type & layout | Best for |
|---|---|---|---|
| **Technical review sheet** | `#f4f7fa` / `#152b3a` / `#176b83` | Clean sans + mono for paths/IDs; compact answer above mechanism figure + aligned rows + lane hairlines | Architecture & change reviews |
| **Editorial argument** | `#fffdf9` / `#242320` / `#315c9b` | Serif display + sans body; asymmetric opener, narrow prose column, full-width comparisons, attributed pull quotes only | Policy / strategy arguments |
| **Operational reference** | `#151c21` / `#edf2f5` / `#e9b85c` (+ paper-safe print colors) | Compact sans, aligned numeric columns, status summary above indexed sections, shape+text states | Repeated expert lookup |
| **Teaching notebook** | `#f8faf4` / `#243329` / `#35634d` | Generous leading, baseline beside single-variable experiment, direct annotations, visible reset, static print twin | Guided causal models |

## Type and CJK hierarchy

Set type by role (`rem` for coherent scaling; ~16–18px screen body, 1.5–1.75 leading; 60–70ch Latin, ~36em Korean). Never apply Latin uppercase/wide-tracking to Korean/Japanese headings.

```css
.reading { max-inline-size: 65ch; line-height: 1.65; }
.reading:lang(ko) { max-inline-size: 36em; word-break: keep-all; }
.reading p, .reading code, .reading a { overflow-wrap: anywhere; }
.reading h1, .reading h2 { text-wrap: balance; }
.numeric { font-variant-numeric: tabular-nums; }
```

Always set `lang`. Do not apply Korean `keep-all` to Chinese/Japanese. Fix stranded endings (`합니다.`) via measure/phrasing—never viewport hard breaks or ellipsized evidence. Check both loaded and fallback font metrics.

## Truthful charts and print legibility

### REPORT-VIZ-01 Print legibility floor for figures (STRICT for PDF delivery)

Size SVG text by **printed** size, not viewBox units. At 174mm column / `viewBox` width 720, 1 SVG unit ≈ `0.69pt` → labels need `font-size >= 13` (~9pt) and body text `>= 15`. Keep printed SVG text `>= 8.5pt` at `>= 4.5:1` contrast (light gray `#8894a0` fails print). Remove figures that restate an adjacent table. Verify on rendered page images.

- State source, period, units, denominator, aggregation/filter; label illustrative/modeled/forecast data explicitly.
- Zero baseline for magnitude bars; disclose any truncated or log axis; no 3D distortion; encode area by area (not radius).
- Separate missing values from zero; never connect missing points or extrapolate silently; show uncertainty when present.
- Compute totals from unrounded values; pair color with labels/shapes and provide an accessible exact-value table.

## Review & provenance

Inspect first viewport, longest labels, and dense comparisons at 320, 360, 736, and 1280 CSS px plus target export size (zoom, contrast, reading order).
Synthesized 2026-09-08 from [visual-explainer](https://github.com/nicobailon/visual-explainer/blob/7163c3e10660912e0b89e1af465db9f387282b88/plugins/visual-explainer/SKILL.md#L32-L109) and [taste-skill](https://github.com/Leonxlnx/taste-skill/blob/ccbc15639c97057cbfcf32ecebc38ef716e4bb37/skills/taste-skill/SKILL.md#L13-L75); recipes newly authored.
