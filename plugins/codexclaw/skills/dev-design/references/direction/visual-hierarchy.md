# Visual Hierarchy

The arrangement of visual elements by importance so the viewer's eye follows a deliberate path: most important → supporting → peripheral. Hierarchy is created through six levers: **size, weight, color, spacing, position, density**.

This is craft: the numbers and tables below are starting values for checking a finished page, and
they hold unless the direction gives a reason.

## 1. Size Scale

Starting values for quiet pages. The direction may set a headline far larger.

```
Level 1 (hero headline):   clamp(2.25rem, 4vw + 1rem, 4rem)
Level 2 (section heading):  clamp(1.5rem, 2.5vw + 0.75rem, 2.5rem)
Level 3 (subsection):       clamp(1.125rem, 1.5vw + 0.5rem, 1.5rem)
Level 4 (body):             1rem (16px base)
Level 5 (caption/meta):     0.875rem
Level 6 (legal/fine print): 0.75rem
```

- Adjacent levels must differ by at least 1.25x ratio (L1:L2 ≥ 1.5x, L2:L3 ≥ 1.25x)
- On a quiet page about 4 levels in one view are enough
- On a persuading page the main event is plainly the largest or strongest thing, whether it is a headline, a picture or a figure

## 2. Weight Contrast

| Role | Weight | Use |
|------|--------|-----|
| Primary heading | 700-800 | Hero, section titles |
| Secondary heading | 600 | Subsection, card titles |
| Body emphasis | 500-600 | Key phrases, inline bold |
| Body text | 400 | Default reading text |
| De-emphasized | 300-400 | Captions, timestamps, metadata |

- Primary vs body weight difference ≥ 200 (e.g., 700 vs 400)
- Never use weight alone to create hierarchy — pair with size
- Display-scale exception: at display sizes, size contrast may replace weight
  contrast; a 300-400 light headline is legal when >= 3x body size. The 700-800 primary-heading row applies to
  in-content headings, not display heroes.
- Monospace/code blocks: weight 400-500 max

## 3. Color Emphasis

```
Level 1 (primary):    var(--color-text-primary)    — full contrast, used sparingly
Level 2 (secondary):  var(--color-text-secondary)  — 70-80% of primary contrast
Level 3 (tertiary):   var(--color-text-tertiary)   — 50-60% of primary contrast
Level 4 (disabled):   var(--color-text-disabled)    — 35-40% of primary contrast
Accent:               var(--color-accent)           — focus, links in prose and the data that carries the claim
```

- Working screens: accent on 1-2 elements per viewport, controls neutral (FE-COLOR-RESTRAINT-01)
- Persuading pages: the scheme is open, and the action is found at once against its area (FE-COLOR-MATERIAL-01)

## 4. Spacing as Hierarchy

```
Section gap (between major sections):  clamp(4rem, 8vw, 8rem)
Subsection gap:                         clamp(2rem, 4vw, 4rem)
Element group gap:                      1.5rem - 2rem
Element gap (within a group):           0.5rem - 1rem
Tight (label-to-input, icon-to-text):   0.25rem - 0.5rem
```

- More whitespace around an element = more important (isolation draws the eye)
- Gap between sections > gap within sections > gap between elements (nesting principle)

## 5. Position Priority

| Position | Priority | Use |
|----------|----------|-----|
| First screen, at the start of the reading line | Highest | Headline, then the primary action |
| First screen, top edge | High | Brand mark, navigation |
| Below fold, first scroll | Medium | Social proof, key features |
| Mid-page | Standard | Detailed features, comparison |
| Footer area | Low | Legal, secondary nav, contact |

- The primary action is on the first screen, after the headline
- Repeat CTA after every 2-3 sections on long pages
- F-pattern for text-heavy pages, Z-pattern for marketing/landing
- Mobile: stack in strict priority order (most important = topmost)

## 6. Density Contrast

| Section Type | Density | Purpose |
|-------------|---------|---------|
| First screen | Headline, one supporting line, one action, one picture | The offer |
| Social proof | Medium (logos + quote) | Build trust without overwhelming |
| Features | Dense (grid/cards) | Information delivery |
| Pricing | Complete, easy to compare | Decision |
| Testimonial | Sparse (1 quote + photo) | Emotional pause, breathing room |

- Contrast of density between neighbors is a tool. Decide where it is used

## 7. Pre-commit Checklist

- [ ] Exactly 1 element per viewport is the obvious focal point
- [ ] Size ratio between heading levels ≥ 1.25x
- [ ] Weight difference between heading and body ≥ 200
- [ ] Working screen: accent on ≤ 2 elements
- [ ] Section gaps > internal gaps > element gaps (nesting principle)
- [ ] First screen holds the offer and one action
- [ ] Strong and quiet sections are a decision
- [ ] F or Z reading pattern identifiable by squinting
- [ ] Color hierarchy has ≥ 3 distinct levels

## 8. Cross-references

- Responsive transforms: `dev-design/references/build/layout-discipline.md`
- Color tokens: `color-system.md`
