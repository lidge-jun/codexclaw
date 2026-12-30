# Color System — Token Implementation Mechanics

Owns color token layering, modern CSS color functions, framework wiring, neutral control rules, and contrast gates. Palette generation/judgment lives in `dev-design/references/direction/color-system.md`; runtime theme toggling & FOWT prevention live in `theme-switching.md`. Feature facts verified 2026-07-07 (MDN/Tailwind/shadcn/W3C).

## Token Layering (FE-COLOR-TOKEN-01, DEFAULT)

Three layers, referenced downward only:
1. **Primitive** — raw scale values (`--gray-950`, `--blue-600`).
2. **Semantic** — meaning, theme-switchable (`--background`, `--primary`, `--primary-foreground`, `--border`, `--danger`).
3. **Component** — scoped knobs derived from semantic (`--button-bg`, `--card-border`).

Components consume semantic or component tokens only (hardcoded colors in component CSS are a review finding). Dark/alt themes redefine semantic tokens only.

```css
:root {
  --gray-950: oklch(0.21 0 0);
  --blue-600: oklch(0.58 0.22 260);
  --background: oklch(1 0 0);
  --primary: var(--gray-950);
  --primary-foreground: oklch(0.99 0 0);
  --accent: var(--blue-600);
}
.dark {
  --background: oklch(0.145 0 0);
  --primary: oklch(0.96 0 0);
  --primary-foreground: oklch(0.18 0 0);
  --accent: oklch(0.70 0.18 260);
}
.button-primary {
  --button-bg: var(--primary);
  --button-bg-hover: color-mix(in oklch, var(--primary) 88%, var(--background));
  background: var(--button-bg);
  color: var(--primary-foreground);
}
```

## Accent Surface Emphasis (FE-COLOR-ACCENT-SURFACE-01, DEFAULT)

Highlighted panels on opaque functional UI use a **flat** emphasis channel, never a gradient fill (`anti-slop.md` `FE-GRADIENT-02`) and never a one-sided accent bar (`FE-SIDE-ACCENT-01`). Pick one channel per surface:
1. **Flat alpha/step tint** (~4–8% accent over surface, e.g. `color-mix(in oklch, var(--primary) 6%, var(--background))`).
2. **Border/ring emphasis** on a neutral surface (status/data panels only—never an accent ring on selected controls; focus rings stay allowed).
3. **Elevation** via shadow tokens (`--shadow-resting-*` / `--shadow-floating-*`).
4. **Semantic status triplet** (`background`/`border`/`text` per status) when carrying status meaning.

## Neutral Ramp by Surface (FE-NEUTRAL-RAMP-01, DEFAULT)

- **Work tools (dashboards, CRM, admin, consoles):** achromatic (`oklch(L 0 0)`, e.g. `#f3f3f3` / `#e5e5e5`) or cool slate (hue `240–265`, chroma `<= 0.012`, e.g. `#f1f5f9` / `#d0d7de`).
- **Warm stone/greige (hue `60–110`, e.g. `#f5f5f4` / `#e4e4e0`):** editorial/consumer briefs that ask for warmth only. In a work tool, any neutral with hue `40–120` and chroma `> 0.003` fails `ui-lint --app`.
- One neutral temperature per product; never pair warm neutrals with a cool accent. Use white panels on light neutral (`L 0.96–0.98`) or one white surface with hairlines—do not stack three gray steps.

## Color on Persuading Pages (FE-COLOR-MATERIAL-01, DEFAULT)

Open scheme with a written reason (product material, place, picture, text, data, or brand). Working-screen budgets below do not apply: color may fill sections and shift across shots, and black-and-white is valid. Action must stand out at once; text contrast still holds.

## Neutral Controls & Color Budget on Working Screens (FE-COLOR-RESTRAINT-01, DEFAULT)

**What is clicked stays neutral; what is measured or signalled may carry hue.**
- **Scope:** authored chrome of apps/dashboards/tools (buttons, tabs, segmented controls, nav items, chips, toolbars, panels, borders, decorative glyphs). Excluded: data encodings (charts, swatches, diff gutters), photos/logos, native/OS/forced-colors controls, keyboard focus indicator.
- **Budget:** 0 or 1 non-semantic accent family across rendered authored chrome (spent on focus and underlined prose links). Semantic status hues require a state + label/glyph. Colorful content never licenses colorful controls.
- **Buttons:** primary is theme-relative ink (dark fill/light text on light; light fill/dark text on dark/photo); one primary per view including header. Secondary: neutral surface/outline + ink. Tertiary/toolbar: transparent/neutral. Test real fg/bg pairs across default/hover/pressed/selected/disabled/focus in light, dark, and `forced-colors`.
- **Colored primary exception:** allowed only when the brief names a brand-colored action or the design record assigns that hue one meaning. Document in the `/* brand-primary: ... */` comment read by `ui-lint`. One filled primary per view, flat fill only, ink/white label, no gradient/glow, all other controls neutral. A logo color alone is not a reason.
- **Destructive:** name the consequence (`"Delete 3 files"`), offer a safe exit, never make it default primary; use danger hue only for unexpected loss (not after explicit choice like confirming "Empty Trash").
- **Icon controls:** monochrome SVGs from one set using `currentColor`, grouped borderless in a neutral capsule (or standalone neutral fill, no ring); 44px hit target default (32–36px spaced in dense desktop tools); accessible name always.
- **Selection:** one neutral step + weight or filled glyph + `aria-selected`/`aria-current`. Focus != selection. No hue tint, no side bar (`FE-SIDE-ACCENT-01`).

```css
:root { color-scheme: light dark;
  --fg: light-dark(oklch(0.21 0 0), oklch(0.96 0 0));
  --bg: light-dark(oklch(0.99 0 0), oklch(0.17 0 0));
  --surface-2: light-dark(oklch(0.955 0 0), oklch(0.23 0 0));
  --surface-3: light-dark(oklch(0.92 0 0), oklch(0.29 0 0));
  --line: light-dark(oklch(0.88 0 0), oklch(0.34 0 0));
  --focus: var(--accent, Highlight); }
.btn { background: var(--bg); color: var(--fg); border: 1px solid var(--line); }
.btn:hover { background: var(--surface-2); }
.btn:active { background: var(--surface-3); }
.btn.btn-primary { background: var(--fg); color: var(--bg); border-color: var(--fg); }
.btn.btn-primary:hover { background: color-mix(in oklch, var(--fg) 86%, var(--bg)); }
.btn.btn-primary:active { background: color-mix(in oklch, var(--fg) 76%, var(--bg)); }
.toolbar-group { display: inline-flex; gap: 2px; padding: 2px; border-radius: 999px; background: var(--surface-2); }
.icon-btn { inline-size: 44px; block-size: 44px; border: 0; border-radius: 999px; display: grid; place-items: center; background: transparent; color: var(--fg); }
.icon-btn:hover { background: var(--surface-3); }
.segmented [aria-selected="true"] { background: var(--surface-3); font-weight: 600; }
:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
@media (forced-colors: active) { .btn, .icon-btn { border: 1px solid ButtonText; } }
```

**Lint (`ui-lint --app`):** chromatic button fill/label without `brand-primary` exception → `FAIL`; >1 non-semantic chrome accent → `WARN`; hover/active primary pair <4.5:1 → `FAIL`.

## Modern Color Functions, Fallbacks & Framework Wiring

- `oklch()` (Baseline 2023): default authoring space for perceptually uniform scales.
- `color-mix(in oklch, ...)` (Baseline 2023): derive interactive states from semantic tokens.
- `light-dark()` (Baseline 2024, needs `color-scheme: light dark`): browser-controlled two-mode color only; use `.dark`/`[data-theme]` for app-controlled or multi-theme systems (`theme-switching.md`).
- **FE-COLOR-FALLBACK-01 (DEFAULT):** `var(--token, fallback)` does NOT rescue unsupported color functions—gate at the primitive layer with `@supports (color: oklch(0.6 0.2 250))` (hex default in `:root`, OKLCH override inside `@supports`) or PostCSS precompilation.
- **Tailwind v4 / shadcn:** CSS-first tokens via `@theme` / `@theme inline` mapping `:root`/`.dark` OKLCH variables; follow `components.json` rather than JS theme config.

## Contrast Verification (FE-COLOR-CONTRAST-01, STRICT)

Verify every text/background semantic pair (including `color-mix()` derived states) in **every** theme against WCAG 2.2 AA (`4.5:1` normal, `3:1` large/UI). APCA/Lc is advisory only, never a WCAG replacement. Translucent surfaces follow worst-case background rules in `liquid-glass.md` (`FE-LIQUID-A11Y-01`).
