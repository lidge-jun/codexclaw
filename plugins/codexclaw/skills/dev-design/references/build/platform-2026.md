# Platform 2026: native features that replace JavaScript

Read before adding a library or script for positioning, a select, a growing textarea, or enter and exit
animation. Scroll features are in [scroll interaction](scroll-interaction.md).

## Prefer the platform (FE-PLATFORM-2026-01, DEFAULT)

Use the native feature with the guard below. Add a library only when a listed gap blocks the brief. A feature
that some engine lacks must never be the only way to use a required control.

Baseline means that current Chrome, Edge, Firefox and Safari all support it. Recent dates still leave out
older devices, so compare them with the project's browser list. Data: web-features 3.51.0, 2026-12-17. For a
current status, check the feature on MDN.

| Feature | Status | Guard or gap |
|---|---|---|
| `popover`, `popovertarget` | Baseline 2025-01 | None |
| `command`, `commandfor` on buttons | Baseline 2025-12 | None |
| Anchor positioning | Baseline 2026-12. The properties in the recipe work from Chrome 125, Safari 26 and Firefox 147 | `@supports (position-anchor: --a)`. Outside it the menu still opens, unanchored |
| `@starting-style`, `transition-behavior: allow-discrete` | Baseline 2024-08 | Firefox does not delay `display`, and only Chromium has `overlay`. Exits can be cut short there |
| `<dialog closedby="any">` | Baseline 2026-12 (Safari 27.3) | Keep a visible close button. Esc works anyway with `showModal()` |
| `field-sizing: content` | Baseline 2026-06 | Elsewhere the field keeps its size. Set minimum and maximum height |
| `text-box: trim-both cap alphabetic` | Baseline 2026-08 | Elsewhere normal line spacing stays |
| `@container style(--x: y)` | Baseline 2026-05 | The default state must work alone |
| `@property` | Baseline 2024-07 | Needed to animate a custom property |
| Same-page view transition | Baseline 2025-10 | Test `document.startViewTransition`. Skip under reduced motion |
| `@view-transition { navigation: auto }` | Baseline 2026-12 | Elsewhere pages load normally. Put the rule inside `no-preference` |
| `appearance: base-select` | Chrome 135, Safari 27. Not Firefox | The native select still works |
| `interestfor` | Chromium only | The target must also open by click or focus |
| `text-wrap: balance` | Baseline 2024-05 | None |
| `text-wrap: pretty` | Chrome 117, Safari 26. Not Firefox | Elsewhere normal wrapping |

## Recipes

```css
/* Menu: <button class="menu-trigger" popovertarget="m"> and <div class="menu" id="m" popover> */
.menu-trigger { anchor-name: --menu; }
@supports (position-anchor: --menu) {
  .menu { position-anchor: --menu; inset: auto; margin: 4px 0;
    position-area: block-end span-inline-end; position-try-fallbacks: flip-block, flip-inline; }
}
.menu { opacity: 0; transition: opacity .15s, display .15s allow-discrete, overlay .15s allow-discrete; }
.menu:popover-open { opacity: 1; }
@starting-style { .menu:popover-open { opacity: 0; } }

.button, h1 { text-box: trim-both cap alphabetic; }
textarea { field-sizing: content; min-height: 3lh; max-height: 12lh; }
```

When several menus are on one page, give each trigger and menu its own anchor name.

`popover` gives light dismiss and Esc. It does not give menu roles or arrow keys. Those are in
[a11y patterns](a11y-patterns.md). The look of menus is in [dropdown layer](dropdown-layer.md).
