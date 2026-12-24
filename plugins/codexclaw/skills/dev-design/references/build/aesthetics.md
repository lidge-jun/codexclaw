# Aesthetics — Domain-Correct Design Engineering Guide

Build rules that hold for any direction. The look comes from the design record ([finding a direction](../direction/direction-process.md)) or the existing system.

---

## Domain First

Do not start from "make it bold." Start from the surface:

- Landing/campaign: the design record decides type, media and motion.
- Product tools/dashboards/admin: task clarity, density, and repeatability matter more than spectacle.
- Fintech/public/B2B: trust, predictability, and low anxiety matter more than novelty.
- Education/community: warmth and guided visuals can help when they clarify the task.
- Korean-first UI: read `korea-2026.md` before choosing type scale, copy, spacing, or assets.

Hero-scale typography belongs to true hero surfaces. It is usually slop inside working tools.

## Typography

### Font Selection
- **Campaign/landing display**: a size the direction needs, checked at 1440 and 390 px.
- **Product/tool page title**: `clamp(1.5rem, 2vw, 2.25rem)`.
- **Dashboard/panel heading**: `0.875rem-1.125rem`, clear weight, compact rhythm.
- **Body**: 16px or larger, relaxed line height, about 65 characters per line.
- **Serif**: BANNED for Dashboard/Software UIs. OK for editorial/creative only.
- The design record names the job of the type. Choose a face for that job, check that it covers the
  page's scripts and weights, and confirm its license.
- Italic letters with descenders need line-height 1.1 or more so they do not clip.

For CSS text wrapping implementation (`text-wrap`, `ch` units), see `typography-wrapping.md`.

---

## Spatial Composition

- The design record decides alignment, proportions and section order. Check the hero against
  FE-HERO-ALIGN-01 in [layout discipline](layout-discipline.md).
- **ANTI-HERO-IN-TOOLS**: Apps, dashboards, admin, finance flows, and developer tools should not start with landing-page hero composition.
- **Grid over Flex-Math**: use CSS Grid, never `w-[calc(33%-1rem)]`.
- Three equal cards in a row need a reason in the content.
- Color tokens, neutrals and contrast: [color system](color-system.md).

---

## Backgrounds & Visual Depth

Don't default to empty decorative atmosphere. First decide whether the surface needs concrete assets:
- Product/object/person/place pages need real or generated subject imagery.
- Tools/dashboards need state previews, charts, tables, workflow screenshots, or diagrams.
- Fintech/public/B2B can use restrained semantic visuals; decoration must not reduce trust.

### Text over media

- Functional text never sits directly on a busy image or video. Give it a calm area, a scrim or an
  opaque container, and check contrast on the brightest and darkest frame.
- A top bar over a hero follows FE-TOPBAR-STATE-01 in [top bar](top-bar.md).
- Controls inside pill chrome follow FE-PILL-NEST-01 in [liquid glass](liquid-glass.md).

### Glassmorphism / Liquid Glass (when used)
Glass recipes, layer discipline, perf and a11y gates are owned by
`liquid-glass.md` — read it before shipping any translucent material.
Short version: functional layer only, 1px inner border + inner shadow for
edge refraction, and consider the blur-free pill-over-imagery alternative.

---

## UI States (Mandatory)

LLMs generate "static successul states." You MUST implement full interaction cycles:
- **Loading**: Skeletal loaders matching layout sizes. No generic circular spinners.
- **Empty**: Beautifully composed empty states indicating how to populate.
- **Error**: Clear inline error reporting.
- **Tactile Feedback**: On `:active`, use `-translate-y-[1px]` or `scale-[0.98]`.

---

## Image Rules

Use assets in this priority order:

1. **Existing repo/design-system assets** → strongest fit for brand and provenance
2. **User-provided or approved brand assets** → preserve original meaning and legal use
3. **Generated local bitmap, SVG, diagram, chart, or screenshot** → create concrete visual evidence when no asset exists
4. **Approved external CDN assets configured in the framework** → use only when allowed by project config
5. **Temporary stock URLs** → prototypes only; label them as temporary and replace before production

Asset quality gates:
- Every meaningful image needs alt text that describes purpose, not file appearance.
- Set intrinsic dimensions, aspect-ratio, or layout constraints before rendering.
- Verify desktop, mobile, and narrow crops; the subject must not be clipped or hidden behind text.
- Use framework image optimization when available (`next/image`, responsive `srcset`, lazy loading).
- Track licensing/provenance for stock, generated, and third-party visuals.
- Never invent fake image URLs or ship generic egg/Lucide user icons as real avatars.

---

## Icon System

```
Sizing system:
  --icon-xs: 12px   (inline metadata, tight spaces)
  --icon-sm: 16px   (inline with body text)
  --icon-md: 20px   (buttons, form elements)
  --icon-lg: 24px   (navigation, section icons)
  --icon-xl: 32px   (feature highlights, empty states)
  --icon-2xl: 48px  (hero icons, illustrations)
```

- Icons inherit `currentColor` — never hardcode fill/stroke colors
- Stroke width consistent within a page (1.5px for Lucide, 2px for Heroicons)
- Icon + text alignment: `vertical-align: -0.125em` or flexbox `align-items: center`
- Touch target: icon buttons min 44x44px touch area (icon can be 24px, padding adds the rest)
- Never use icons without labels for critical actions (tooltip minimum, visible label preferred)
- Icon-only buttons require `aria-label`

---

## Print Styles

```css
@media print {
  nav, footer, .no-print, button, .cookie-banner { display: none; }
  body { font-size: 12pt; line-height: 1.5; color: #000; background: #fff; }
  a[href]::after { content: " (" attr(href) ")"; font-size: 0.8em; color: #666; }
  a[href^="#"]::after, a[href^="javascript"]::after { content: none; }
  h2, h3 { page-break-after: avoid; }
  table, figure, blockquote { page-break-inside: avoid; }
  img { max-width: 100%; page-break-inside: avoid; }
  p { widows: 3; orphans: 3; }
}
```

- Only add print styles for content-heavy pages (blog, docs, reports)
- Marketing/landing pages: print is rarely needed — skip unless requested
- Test: Cmd+P in browser, check layout breaks
