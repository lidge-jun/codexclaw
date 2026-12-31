# Full Pre-Flight Checklist (launch/audit depth)

Companion to the `dev-design/SKILL.md` pre-flight row. The router keeps the minimum blocking gates;
this file is the full launch/audit list. Production surfaces only (`dev` §0.2).

## Design & composition
- [ ] Design record present, or the existing system followed. For a persuading page it names three ideas, what each starts from and why one version was chosen
- [ ] Product surface, locale, density, asset need, soft 3D gate, motion intensity classified
- [ ] Defects fixed, worn-out devices have a reason ([anti-slop](anti-slop.md))
- [ ] Persuading page: the opening holds the offer and one action, and the next scene keeps its promise
- [ ] One subject goes on and really changes from scene to scene, and no picture is only enlarged
- [ ] Headline face embedded, licensed and seen in the capture, no fallback ([typeface](typeface.md))
- [ ] Working screen: the most urgent item is found at a glance
- [ ] Required assets are real, semantic, rendered — not generic decoration
- [ ] Soft 3D/miniature/character assets explain something and are finished
- [ ] Color scheme and rhythm of sections have a reason. Type and controls stay consistent

## Responsive & mobile
- [ ] Mobile layout collapse guaranteed with per-section-type rules (layout-discipline.md § Responsive Transforms)
- [ ] Full-height sections use `min-h-[100dvh]` not `h-screen`
- [ ] Page containment: `max-w-[1400px] mx-auto` (responsive-viewport.md)
- [ ] Tested at 768px (tablet) and 1024px (split-screen) plus mobile/desktop
- [ ] Touch targets ≥ 44px on mobile; no hover-only interactions (mobile-ux.md)
- [ ] Responsive images use `srcset`/`sizes` or `<picture>` (responsive-viewport.md)
- [ ] Safe-area padding on fixed elements: `env(safe-area-inset-*)`

## States & behavior
- [ ] Loading, empty, and error states provided
- [ ] App: the eight tests of [interaction craft](interaction-craft.md) reported as passed, failed, not run or not applicable
- [ ] State classified before adding store/Context/Effect/cache ([state classification](platform-runtime.md#state-classification))
- [ ] Effects sync with external systems; derived state is not Effect-synced
- [ ] Container queries considered before viewport-query or JS layout workarounds
- [ ] View transitions respect reduced motion
- [ ] shadcn components follow local registry and token conventions
- [ ] AI UI states honest: no fake streaming, citations, or tool calls
- [ ] Forms validate with schema and show field-level errors ([forms](platform-runtime.md#8-react-forms-and-accessibility))
- [ ] Focus management on modals and popovers ([accessibility baseline](platform-runtime.md#7-accessibility-baseline))
- [ ] Interactive components isolated as Client Components (if RSC)
- [ ] Error Boundaries wrap major sections, not the entire app ([error boundaries](platform-runtime.md#13-error-boundaries))

## Korean-first
- [ ] CJK typography and Korean UX writing rules followed (korea-2026.md, ux-writing-ko.md)
- [ ] `word-break: keep-all`; `text-wrap: balance` on short descriptors
- [ ] Rendered screenshot check for lone particles/endings ("합니다.", "화.") at target viewports

## SEO, theme, i18n
- [ ] Public pages: `seo-lint.mjs` run and clean (meta, one H1, visible server-rendered facts, honest JSON-LD, crawler access) — seo-baseline.md
- [ ] Scroll effects: native scroll, visible base state, guards (`ui-lint --render` FE-SCROLL-*) — scroll-interaction.md
- [ ] JSON-LD structured data matches page type
- [ ] Theme toggle works: light/dark/system, no FOWT — theme-switching.md
- [ ] All colors use CSS custom properties (theme-ready)
- [ ] i18n: no hardcoded strings, CSS logical properties, Intl API — i18n-global.md

## Performance & verification
- [ ] Core Web Vitals field gate: LCP <= 2.5s, INP <= 200ms, CLS <= 0.1 - performance-budget.md
- [ ] Lighthouse Performance score is advisory smoke only; CWV field metrics are the gate; no JS bundle > 150KB compressed, a 3D library for a shot counts as motion media
- [ ] Hero image preloaded, below-fold images lazy-loaded; LANDING/EXPERIENCE motion media exempt from byte caps only when FE-MEDIA-BUDGET-01 poster-first/loading mechanics hold
- [ ] Desktop/mobile/narrow screenshots checked for overlap, clipping, asset rendering
- [ ] No captured third-party asset (reference-capture.md) in the shipped build; capture manifest present for any reference captures
- [ ] Accessibility deep pass: modals trap focus, live regions — a11y-patterns.md
- [ ] Accessibility conformance stated only per [WCAG 2.2 AA](wcag22-aa.md) verdict rules (FE-WCAG22-01)
- [ ] Stack-specific rules followed (references/stacks/)
