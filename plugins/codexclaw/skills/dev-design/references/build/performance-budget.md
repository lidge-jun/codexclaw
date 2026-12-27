# Performance budget

Read before launch, for an audit, or when adding heavy media, a font or a large dependency.

## Targets

Core Web Vitals, at the 75th percentile of real visits, separately for mobile and desktop:

| Metric | Good | Poor |
|---|---|---|
| LCP, largest content visible | <= 2.5 s | > 4.0 s |
| INP, response to input | <= 200 ms | > 500 ms |
| CLS, unexpected movement | <= 0.1 | > 0.25 |

Without field data, report lab values as lab values. A Lighthouse score is a hint, not a result. Lab runs
cannot measure INP without real interaction.

Starting budgets for one route, compressed. The project's own budget wins.

| Resource | Budget |
|---|---|
| First load, total | 500 KB |
| JavaScript | 150 KB |
| CSS | 50 KB |
| Largest image | 100 KB |
| Images in the first view | 200 KB |
| Fonts, Latin | 100 KB |

In CI, fail when a route's JavaScript grows by more than 10 KB without a stated reason.

## Motion Media Budget Exemption (FE-MEDIA-BUDGET-01) (DEFAULT)

On LANDING and EXPERIENCE pages ([motion](motion.md) FE-MOTION-BUCKET-01), loop video, scroll-scrubbed
sequences, live 3D with its library and large hero imagery have no byte limit, if the media has a reason in the
design and all of this holds:

- The poster paints first and stays within the image budget. Width and height are reserved.
- Media outside the first view loads near the viewport. The headline and main action never wait for media.
- Reduced motion gets the poster. So does `navigator.connection?.saveData === true`. The
  `prefers-reduced-data` media query works in no browser.
- Phones get a smaller file. Automatic motion has a pause or skip control.
- LCP and INP are measured on the finished page and are good.

## Images

- The largest image is in the HTML, not in CSS or script, with `fetchpriority="high"` and no `loading="lazy"`.
- Images further down have `loading="lazy"`. All have `width` and `height` or an `aspect-ratio`.
- Photographs: AVIF or WebP through `<picture>` or the framework's image component, with `srcset` and `sizes`, at
  most twice the displayed size. Icons and logos: SVG. Screenshots: PNG or lossless WebP.

## Fonts

```html
<link rel="preload" href="/fonts/text.woff2" as="font" type="font/woff2" crossorigin>
```

```css
@font-face {
  font-family: Text; src: url('/fonts/text.woff2') format('woff2');
  font-weight: 400 700; font-display: swap; unicode-range: U+0000-00FF, U+2000-206F;
}
```

- Self-host. At most 2 families. Preload only the font of the first view.
- A full Korean, Japanese or Chinese font is often over 1 MB. Use a version split by `unicode-range`, and do not
  preload its slices.
- Match the fallback with `size-adjust` if text moves when the font arrives.

## Runtime

- No task over 50 ms during load or input. Split it, move it to a worker, or drop it.
- Import single functions, load rare parts with `import()`, and inspect the bundle when the limit is exceeded.
- `content-visibility: auto` with `contain-intrinsic-size` on long sections further down.
- Scroll handlers follow [scroll interaction](scroll-interaction.md).

## Verify

Test the production build on a phone-size viewport with 4x CPU and slow 4G throttling. Record LCP and its
element, CLS after a full scroll, and the slowest interaction. Compare the build's sizes with the table.
