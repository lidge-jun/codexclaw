# Favicon & Product Logo — Design & Implementation

Covers favicons, product navigation/footer logos, dark-mode logo techniques, OG sharing, and animated logos. Partner/client logo walls live in `../build/logo-sections.md`.

## 1. Favicon Minimum Set (5 Files + Manifest)

Skip legacy sizes (`64`, `96`, `128`, `144`, `msapplication-TileImage`).

| File | Size | Purpose |
|---|---|---|
| `favicon.ico` | 32×32 | Legacy fallback (declare first) |
| `icon.svg` | Scalable | Modern browsers + embedded dark-mode `@media` |
| `apple-touch-icon.png` | 180×180 | iOS home screen (solid bg—transparency turns black) |
| `icon-192.png` / `icon-512.png` | 192 / 512 | Android home screen & PWA splash |
| `icon-mask.png` | 512×512 | Dedicated Android adaptive maskable icon (>=10% padding / 40% safe-zone radius) |

```html
<link rel="icon" href="/favicon.ico" sizes="32x32">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<meta name="theme-color" content="#4a90d9">
```

- `site.webmanifest`: include `name`, `short_name`, `theme_color`, `background_color`, `display: "standalone"`, and `icons` (192, 512, plus separate `purpose: "maskable"`).
- **SVG dark mode:** always set `viewBox` and test at 16px tab size (logomark only, 1–2 elements, <=3 colors, strong contrast). Chrome/Firefox/Edge honor `@media (prefers-color-scheme: dark)` inside `icon.svg`; Safari 15+ renders SVG but ignores embedded `@media` (swap PNG via `matchMedia` if Safari dark favicon is needed).
- **Frameworks:** Next.js App Router auto-wires `app/favicon.ico`, `icon.svg`, `apple-icon.png` (or `app/icon.tsx`); Vite/SPA places files in `public/` with absolute paths.

## 2. Product Logo in Navigation & Footer

- **Sizing:** desktop header height `40–48px` (max-width `280px`); mobile `32–40px` (`160px`); footer `50–75%` of header in monochrome/muted variant with `loading="lazy"`. Always set explicit `width`/`height` on `<img>` to prevent CLS (no `loading="lazy"` on header logo).
- **Responsive collapse:** full mark+wordmark `>1024px` → logomark `768–1024px` → logomark + menu `<768px`.
- **Home link & a11y:** link to `/` with `44×44px` hit target (WCAG 2.2 AA floor is `24×24px` under 2.5.8; see [WCAG 2.2 AA](../build/wcag22-aa.md)). If the logo alone names the org, set `alt="Org Name"` (or `<svg role="img" aria-label="Org Name"><title>...</title>`); if adjacent text names it, use `alt=""`.

### Dark Mode Logo (Ranked by Reliability)

1. **`<picture>` separate variants (best):** `<source srcset="/logo-dark.svg" media="(prefers-color-scheme: dark)"><img src="/logo-light.svg" alt="...">`
2. **Embedded SVG `@media (prefers-color-scheme: dark)`:** works in `<img>`, CSS bg, and favicons.
3. **Inline SVG `fill="currentColor"`:** monochrome inline SVG only.
4. **CSS `filter: invert(1) hue-rotate(180deg)`:** last resort for simple single-color marks.

## 3. Open Graph, Schema & Brand Tokens

- **OG / X images:** `1200×630` (1.91:1; keep key elements inside `1080×600` safe zone), server-rendered `og:image`, `og:image:width`, `og:image:height`, `og:image:alt`, `twitter:card="summary_large_image"`.
- **Schema.org `Organization` logo:** `ImageObject` >= `112×112px`, crawlable URL.
- **Brand tokens:** extract logo primary into primitive (`--color-brand-500`) → OKLCH 50–950 scale → semantic tokens (`color-system.md`).

## 4. Error Pages, Animation & Performance

- **States:** 404/500 use a small mark + recovery action (never a giant isolated logo dead-end); empty states prefer contextual visuals; onboarding/maintenance keep full brand mark.
- **Animated logo:** allowed for splash (<3s), transitions, or heroes—never persistent nav decoration. Prefer GPU CSS (`transform`/`opacity`), keep animated SVG `<10KB`. Always disable under `@media (prefers-reduced-motion: reduce)` ([product rules beyond AA](../build/wcag22-aa.md#product-rules-beyond-aa)).
- **Perf & caching:** `Cache-Control: public, immutable, max-age=31536000` (bust rollout via `?v=2`); SVGO favicon `<1KB`, PNG `<2KB`; never Base64-inline favicons or host on another domain.
