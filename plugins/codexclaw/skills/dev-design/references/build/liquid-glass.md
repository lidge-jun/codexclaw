# Liquid Glass & Translucent Materials

Implementation rules for translucent chrome ("Liquid Glass"), glassmorphism, and blur-free pill surfaces. Top-bar slots and scroll choreography live in `references/build/top-bar.md`.

## Layer Discipline (FE-LIQUID-LAYER-01, DEFAULT)

- Glass belongs to floating **controls and navigation** (sticky headers, tab bars, sidebars, floating toolbars, command palettes, media overlays) where content scrolls beneath.
- **Never in the content layer:** cards, app backgrounds, articles, and forms use solid or standard opaque surfaces. Transient interactive controls (mid-drag slider/toggle) are the only exception.
- **One glass class per viewport region:** never stack glass on glass—merge, solidify, or demote one layer. Text chrome defaults to near-opaque pill material; high transparency is a media-overlay exception.

## Named Material States (FE-LIQUID-STATE-01, DEFAULT)

| State | Legal Use | Material Contract |
|---|---|---|
| `pill-at-top` | Text-bearing top bar ONLY over an authored calm hero zone | ~70–80% opacity pill; no busy imagery, hard contrast, or scrolling content under text |
| `pill-scrolled` | Default text-bearing chrome once content scrolls beneath | Near-opaque 85–95% surface + `blur(12–16px)` when affordable (or blur-free near-opaque) |
| `media-overlay` | Photo/video controls where media stays the subject | ~55% canvas tint + blur; avoid dense text |
| `clear` | Sparse large controls over rich media only | Tint/border only, no blur; never for text-heavy nav, menus, or forms |

- Transition `pill-at-top` → `pill-scrolled` by animating `background-color`/`opacity` only—never morph size, radius, padding, or layout on a blurred bar.
- **Bar-spawned surfaces** (dropdowns, menus, popovers, comboboxes, date pickers) are unconditionally near-opaque, blur-free **solid** (`chrome-surface-solid`), preventing glass-on-glass stacking and protecting the `<= 2` blurred-surface budget.

## Pill Nesting (FE-PILL-NEST-01, DEFAULT)

Inside a pill container (`border-radius >= 24px` / `9999px`), children must NOT render their own capsule border/outline at rest (no `( () () () )` nested rings). Solid fills, shadow-only children, container's single hairline border, and hover/active/`aria-current` tints remain legal.

## CSS Recipes (STYLE_SAMPLE)

```css
.liquid-pill-at-top {
  background: rgb(255 255 255 / 0.76); border: 1px solid rgb(255 255 255 / 0.26);
  border-radius: 9999px; box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.16), 0 8px 28px rgb(0 0 0 / 0.10);
}
.liquid-pill-scrolled {
  background: rgb(255 255 255 / 0.90);
  backdrop-filter: blur(14px) saturate(1.25); -webkit-backdrop-filter: blur(14px) saturate(1.25);
  border: 1px solid rgb(255 255 255 / 0.24); border-radius: 9999px;
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.14), 0 10px 32px rgb(0 0 0 / 0.12);
}
.liquid-media-overlay {
  background: color-mix(in oklab, canvas 55%, transparent);
  backdrop-filter: blur(16px) saturate(1.4); -webkit-backdrop-filter: blur(16px) saturate(1.4);
  border: 1px solid rgb(255 255 255 / 0.18); box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.12), 0 8px 32px rgb(0 0 0 / 0.12);
}
.liquid-clear { background: rgb(255 255 255 / 0.10); border: 1px solid rgb(255 255 255 / 0.25); }
.chrome-surface-solid {
  background: rgb(255 255 255 / 0.96); border: 1px solid rgb(0 0 0 / 0.08);
  border-radius: 18px; box-shadow: 0 18px 48px rgb(0 0 0 / 0.16);
}
.pill-chip { background: rgb(255 255 255 / 0.92); border-radius: 9999px; box-shadow: 0 2px 12px rgb(0 0 0 / 0.08); }
```

**Blur-free alternative:** near-opaque white pills/rounded cards over soft photography or pastel grounds achieve the translucent feel with zero `backdrop-filter` cost (prefer for chip-heavy views or mid/low-end mobile). Keep a coherent radius scale (e.g. `8px` inputs / `12px` cards / `16–20px` containers / `9999px` pills)—never mix a pill CTA with a 4px input in one cluster.

## Performance Gate (FE-LIQUID-PERF-01, DEFAULT)

- Keep blurred surfaces small (bars/chips, never full-page/hero panels) with modest blur (`12–16px`, max `20px`).
- Never place `backdrop-filter` inside scrolling containers or animate layout/size/radius on blurred surfaces.
- Aim for `<= 2` simultaneously visible blurred surfaces per viewport; profile on mid-range mobile and drop blur to near-opaque solid first if scrolling stutters.

## Accessibility Gate (FE-LIQUID-A11Y-01, STRICT)

Overrides all named states:
- Collapse translucency to solid/near-opaque under `@media (prefers-reduced-transparency: reduce)` and raise opacity under `@media (prefers-contrast: more)`.
- Provide `@supports not (backdrop-filter: blur(1px))` solid/near-opaque fallback.
- **Worst-case contrast:** prove WCAG AA against the **busiest** background that can scroll beneath the translucent chrome via rendered screenshot—not against the tint token. Blur is never a contrast tool.
