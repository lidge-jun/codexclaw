# Typography Wrapping — CSS Text Control

Production CSS for line breaks, orphan prevention, readable measure, and dynamic-width resilience.

## 2026 Base CSS Template

```css
/* Headings + short descriptors (1–3 lines): balance prevents single-word/Hangul orphans */
h1, h2, h3, h4, h5, h6, blockquote, figcaption,
.hero-title, .hero-desc, .card-desc, .feature-desc, .caption, .subtitle, .blurb {
  text-wrap: balance;
}

/* Body prose (4+ lines): pretty prevents tail orphans */
p, li, dt, dd, .prose { text-wrap: pretty; }

/* Editable/live text: stable prevents reflow behind cursor */
[contenteditable], .live-text { text-wrap: stable; }

/* Readable measure */
h1 { max-width: 50ch; }
h2 { max-width: 55ch; }
h3 { max-width: 60ch; }
p, li, article, .prose { max-width: 65ch; }

/* Korean 어절 wrapping — scope to :lang(ko) ONLY (global keep-all degrades zh/ja) */
[lang|="ko"] { word-break: keep-all; overflow-wrap: break-word; }

a[href], code { overflow-wrap: break-word; }
.cta-label, .badge, .nav-link, .tag { white-space: nowrap; }

@supports not (text-wrap: balance) { h1, h2, h3 { max-width: min(90vw, 45ch); } }
```

## Wrapping Modes & `ch` Measure

| Mode / Property | Use for | Caveat |
|---|---|---|
| `text-wrap: balance` (`text-balance`) | Headings, captions, 1–3 line descriptors, Korean short text (`<40` chars) | Perf-capped (~6 lines Chromium / 10 Firefox); disabled by `-webkit-line-clamp` |
| `text-wrap: pretty` (`text-pretty`) | Body paragraphs (`4+` lines) | No effect on 1–3 line blocks or short Korean text (orphans like `합니다.` pass through) |
| `text-wrap: stable` | `contenteditable`, live chat/notes | Prevents preceding lines jumping during typing |
| `overflow-wrap: break-word` / `anywhere` | Long URLs, UGC, narrow `keep-all` escape hatch | Replaces deprecated `word-break: break-word`; `anywhere` shrinks `min-content` |
| `widows` / `orphans` | Paged/multi-column print only | Ignored in standard web flow |

| Element | Measure (`ch`) | Note |
|---|---|---|
| Hero title / subtitle | `40–45ch` / `35–40ch` | Pair with `font-size: clamp(2rem, 5vw + 1rem, 4rem)` |
| Section title | `50–55ch` | `balance` + `max-width` |
| Card title / desc / caption | `30–35ch` / `25–30ch` | Tight boxes amplify orphans |
| Body / article prose | `60–65ch` | Optimal reading band (`45–75ch`) |

- **Manual `<br>`:** use only on large display headlines, hidden below breakpoint (`h1 br { display: none } @media (min-width: 768px) { h1 br { display: block } }`); let `balance` + `ch` handle all other headings.
- **Korean short text (`<40` chars):** always apply `text-wrap: balance; word-break: keep-all;`; if an orphan remains, tune `max-width` by ±2–3ch. Avoid `text-align: justify` without `hyphens: auto` + `lang`.

## Natural Phrase Breaks at Any Width (FE-WRAP-NATURAL-01, DEFAULT)

Text must break between thought units at **any** container width (drag-resize, split-screen, foldables, `dvh` bar shifts, container queries)—not just canonical breakpoints. Control break opportunities (`keep-all`, `ch` measure, `text-wrap: balance`) rather than width-specific hacks.

- Under `keep-all`, breaks happen at space (어절) boundaries; `text-wrap` only chooses among existing opportunities.
- `word-break: auto-phrase` is Japanese-only (Chrome 119+)—do not rely on it for Korean.
- KLREQ applies to Korean: closing punctuation never starts a line; opening brackets never end one; keep number/symbol runs intact.
- Editorial option: `Intl.Segmenter("ko", { granularity: "word" })` (Baseline 2024) + render-time `<wbr>` (never store ZWSP in source content—breaks search/copy/diff).
- Always pair `keep-all` with `overflow-wrap: break-word` (or `anywhere` for UGC/URLs) so narrow chips/buttons/cells never clip.
- Fluid type must use `clamp()` with `rem`/`em` bounds—never bare `vw`/`cqi` that break zoom.

### Dynamic-Viewport Verification Checklist

- [ ] Sweep container widths `160–900px` in `8–16px` steps (headings, cards, buttons, chips, sidebars, table cells)
- [ ] Test `dvh`/`svh` URL-bar shifts, split-screen (`640–1024px`), foldables, container-query crossings, and 200% zoom
- [ ] Assert `scrollWidth <= clientWidth` + inspect mid-width captures for clipping/overlap
- [ ] Stress Korean fixtures: long single 어절, no-space strings, mixed Hangul/Latin/numbers, URLs, punctuation; zero mid-syllable splits under `keep-all`

Sources: [MDN text-wrap](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/text-wrap), [Chrome balance](https://developer.chrome.com/docs/css-ui/css-text-wrap-balance).
