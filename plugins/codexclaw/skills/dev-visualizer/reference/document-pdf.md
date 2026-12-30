# Document authoring and PDF delivery

Use for reports, proposals, and flowing documents. Pick the requested medium before the renderer: PDF is a fixed snapshot; HTML and editable Word/Slides have different contracts. Print/export checks do not apply to simple static HTML edits not being exported. Select `VIZ-VERIFY-SCALE-01` first; pick an assurance profile only for PDF output.

## Preserve the source contract

- Inspect all supplied tabs/pages, templates, tables, footnotes, captions, citations, and required fields; preserve meaning, order, and native editing affordances.
- Separate supplied data from assumptions/illustrative examples; state units, period, rounding, and source provenance beside data.
- Use real headings, lists, table cells, and links—never screenshots of paragraphs. Keep editable source alongside exports when revisions are needed.
- Never silently flatten forms, signatures, spreadsheets, or slide objects. For AcroForms verify canonical field values and visible appearance.
- For native Docs/Word/Sheets/Slides use the format owner; HTML-to-DOCX does not guarantee identical pagination or native charts. A PDF preview never substitutes for an editable deliverable.

## Route selection (probe installed tools first)

| Requested result | Route | Boundary |
|---|---|---|
| Interactive report | Semantic HTML, CSS, inline SVG, small local JS | PDF drops live controls |
| HTML + PDF | Existing browser print/export API | Freeze and verify nondefault state |
| Static paged report | Available WeasyPrint (HTML/CSS) | Does not execute JavaScript |
| Book / press layout | Available Paged.js / Vivliostyle / publishing tool | Verify CSS support and license |
| Editable Word / Slides | Native format owner | Preserve native structure first |
| Fixed drawing / form | PDF authoring/form tool | Verify text, fields, geometry |

Probe executables/modules before promising a route; do not install/reconfigure tools outside authorized scope. A screenshot, `open` command, or HTML file is not a PDF export.

## Reading order & HTML print baseline

Follow [Reader documents](reader-documents.md) for structure. Use bounded text measure, clear heading scale, labeled axes/units, and a readable table beside charts. Long tables flow across pages; use explicit page breaks only at real chapter boundaries.

For multi-page reports, start from [paged-report.html](../assets/paged-report.html) and export via `scripts/export-paged-report.mjs`.

### REPORT-PRINT-01 Page furniture for a paged report (STRICT)

1. Declare `@page { size: A4 portrait; margin: 20mm 18mm 22mm 18mm }` (or explicit `Letter`); never inherit renderer defaults.
2. Page numbers on every page except cover via one mechanism: `@bottom-center { content: counter(page) " / " counter(pages) }` and `@page :first { @bottom-center { content: none } }`.
3. Running header on body pages (title left, date/section right). Chromium ignores `string-set`, so edit static CSS text (or use Paged.js/WeasyPrint).
4. Contents page with verified page numbers. Chromium ignores `target-counter()`; mark targets `<section id="s1" data-toc="heading">` and slots `<span data-toc-for="s1"></span>` for two-pass script fill + third-pass check.
5. Break control: `.sheet { break-before: page }` only for cover, contents, summary, and real chapter starts. `h2, h3, figcaption, caption { break-after: avoid }`; `p, li { orphans: 3; widows: 3 }`; `figure, tr, .callout { break-inside: avoid }`; `thead { display: table-header-group }`. Wrap short tables (< ~8 rows) or heading+lead+short table in `.keep`. Never put `break-inside: avoid` on long tables/sections, and never `break-after: avoid` on `p` (Chrome 152 then splits paragraphs and ignores `widows`).
6. Numbered, sourced exhibits (`REPORT-EXHIBIT-01`) and print legibility floor (`REPORT-VIZ-01` in `visual-design.md`).

Measured engine support (2026-09-09, HeadlessChrome 152, `--print-to-pdf`; probe: [print-provenance.md](print-provenance.md#chromium-probe)):

| Feature | Chromium 152 | Paged.js | WeasyPrint |
|---|---|---|---|
| `@page size/margin`, `:first` | yes | yes | yes |
| Margin boxes (`counter(page)`/`pages`) | yes | yes | yes |
| `string-set` / `string()` headers | no (static only) | yes | yes |
| `target-counter()` TOC numbers | no (2-pass script) | yes | yes |
| `break-*`, `orphans`, `widows` | yes | yes | yes |
| JS charts before print | yes | yes | no |

Generic print fragment for single non-report documents:

```css
@page { size: A4; margin: 18mm 16mm 20mm; }
@media print {
  .screen-controls { display: none !important; }
  html, body, main { width: auto; max-width: none; margin: 0; }
  body { background: white; color: #16191e; font-size: 11pt; }
  .table-scroll { overflow: visible; max-height: none; }
  table { width: 100%; table-layout: fixed; break-inside: auto; }
  thead { display: table-header-group; }
  tfoot { display: table-row-group; }
  tr, figure { break-inside: avoid; }
  th, td { overflow-wrap: anywhere; }
  h2, h3 { break-after: avoid; }
  p { widows: 3; orphans: 3; }
  img, svg { max-width: 100%; height: auto; }
  .chapter { break-before: page; }
}
```

Use `<caption>`, `<thead>`, `<tbody>`, `<th scope="col|row">`. Remove fixed heights, `position: sticky`, and overflow clipping. Never shrink whole documents to fit one page; observe repeating headers in the actual PDF. Keep footnotes/sources printable.

## Fonts and CJK print recipe

Provenance: [print-provenance.md](print-provenance.md#cjk-typography) (klreq / jlreq / clreq, Chromium print, 2026-09-09).

- **Korean**: `word-break: keep-all` (character break only in narrow columns), `line-break: strict` (line-start prohibitions). ASCII `. , ? !`, full-width `「」『』《》〈〉`, `·` (U+00B7) for enumeration, `~` for ranges. Choose 1em indent *or* paragraph spacing, never both. Typical Korean print: 9.5–10.5pt body, 1.6–1.8 leading. Chromium lacks `hanging-punctuation`—do not fake with negative margins.
- **Japanese**: `word-break: normal`, `line-break: strict` (JIS X 4051), `word-break: auto-phrase` on headings (Chrome 119+, `lang="ja"`), `text-indent: 1em`.
- **Chinese**: `line-break: strict`, `text-indent: 2em`, locale-specific SC/TC family to avoid Han unification glyph swaps.
- **All CJK**: `text-autospace: normal` / `text-spacing-trim: normal` where fonts ship `halt`/`chws`; never `line-break: anywhere` on body text.

```css
:lang(ko) { font-family: "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
  word-break: keep-all; line-break: strict; overflow-wrap: break-word; line-height: 1.7; }
:lang(ja) { font-family: "Noto Sans JP", "Hiragino Kaku Gothic ProN", sans-serif;
  word-break: normal; line-break: strict; text-indent: 1em; }
:lang(ja) h1, :lang(ja) h2 { word-break: auto-phrase; }
:lang(zh) { font-family: "Noto Sans SC", "PingFang SC", sans-serif; line-break: strict; text-indent: 2em; }
pre, code, table { text-autospace: no-autospace; line-break: normal; }
```

**Embedding-safe SIL OFL 1.1 families**: Pretendard, Noto Sans/Serif KR·JP·SC·TC, Source Han Sans/Serif, IBM Plex Sans KR, Nanum Gothic/Myeongjo. KoPub is free for print/PDF; `@font-face` web serving needs publisher approval. Subset to WOFF2 when embedding, retain notices, never copy commercial fonts. Fallback order (`Noto Sans KR`, `Apple SD Gothic Neo`, `Malgun Gothic`, `sans-serif`) embeds nothing; verify actual rendered glyphs (extracted text can still render as tofu boxes). Note: WeasyPrint excludes CSS `line-break`.

## Readiness, current-state export & WeasyPrint

1. Await `document.fonts.ready` (verify required faces loaded), image decode, explicit chart render completion, and any async pagination.
2. Disable animation; commit chosen parameters into visible text/SVG and a printable summary with units.
3. Export with explicit size, margins, and background; reopen PDF and verify against the nondefault state.
4. `networkidle` or a fixed sleep does not prove chart readiness. Fail loudly on timeout; never silently print defaults or reset state in `beforeprint`. Calling `window.print()` alone creates no verified PDF.
5. **WeasyPrint / no-JS**: supply complete static HTML/SVG/tables; pre-render JS charts and replace `<canvas>` with images; strip scripts/controls; set base URL; share `FontConfiguration` between CSS and `HTML.write_pdf`. PDF/A or PDF/UA requires independent conformance checks.

## Output QA and evidence

### REPORT-QA-01 Render check before delivery (STRICT for delivered reports)

```sh
node scripts/export-paged-report.mjs <in.html> <out.pdf> --paper-size A4
node scripts/export-paged-report.mjs --qa-only <pdf> --paper-size Letter
```

- Exit codes: `0` automated checks complete, `1` FAIL, `2` REVIEW, `3` BLOCKED. `deliveryReady:false` until final assurance receipt is recorded.
- Exporter creates missing output directories (failing clearly if a non-directory blocks the parent path); `--qa-only` is read-only.
- Automated checks flag: page size mismatch, TOC page drift, missing page numbers, top-of-page orphan fragment, stranded bottom heading, >=30% blank text area. Read every `REVIEW` finding and fix or justify in evidence.
- For `publication` assurance, rasterize every page (`pdftoppm -r 60 -png`) and visually check: SVG text <8.5pt, low-contrast labels, heading/figure split, unrepeated `thead`, missing Hangul glyphs, half-empty summary/ending pages (fix with local spacing/breaks, never by dropping records or shrinking the whole document).
- Reconcile extracted text, totals, final-row markers, nondefault inputs, keyboard/reset, and offline mode (if promised). Record renderer/version, commands, outcomes, and artifact paths.
- Missing export tool → deliver editable source + manual steps labeled `PDF NOT GENERATED`. Missing raster/extraction tool → mark `NOT RUN`, never PASS.

## Runnable example & provenance

[editorial-report.html](../assets/editorial-report.html): dependency-free illustrative example (72 records, scenario, SVG, print CSS). When replacing data, regenerate static totals, chart baseline, and model constants together.

Provenance (2026-09-08, no upstream text/assets vendored): [WeasyPrint API](https://github.com/Kozea/WeasyPrint/blob/e4b8b45e409392197441bc449d110f323b0eeb66/docs/api_reference.rst), [Paged.js previewer](https://github.com/pagedjs/pagedjs/blob/6b0ff8089f472a17247e44671da93d2d931e656e/src/polyfill/previewer.js), [Gstack orchestrator](https://github.com/garrytan/gstack/blob/0530392821c277b95e5cd65aa9d9fda4248718b2/make-pdf/src/orchestrator.ts), [Noto LICENSE](https://github.com/notofonts/noto-cjk/blob/f8d157532fbfaeda587e826d4cd5b21a49186f7c/Sans/LICENSE).
