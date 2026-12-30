# Source patterns and reuse ledger

Dated survey (2026-09-08 + refresh 2026-11-21); not a dependency manifest. All shipped instructions, code, and examples are independently authored—no upstream prose, code, fonts, or artwork vendored.

## Visual explanations & design (2026-09-08)

| Source (pinned rev) | License | Adopted pattern | Boundary |
|---|---|---|---|
| [visual-explainer](https://github.com/nicobailon/visual-explainer/blob/7163c3e10660912e0b89e1af465db9f387282b88/plugins/visual-explainer/SKILL.md) | MIT | Question-first encoding, overview+detail, prose+tables | Reject auto-replacing Markdown tables, fixed paths, mandatory zoom |
| [agent-html-skills / playground](https://github.com/f-labs-io/agent-html-skills/blob/d4f259ea4959aecd1240a10c60a950dfb6d1a3f5/plugins/html-skills/skills/html-interactive-playground/SKILL.md) | MIT | Visible parameters/units, live consequences, reset/sweeps | Reject Claude receiver, server, clipboard/publish assumptions |
| [taste-skill](https://github.com/Leonxlnx/taste-skill/blob/ccbc15639c97057cbfcf32ecebc38ef716e4bb37/skills/taste-skill/SKILL.md) | MIT | Audience/page-kind before layout/density/motion | Marketing style != data reports; `dev-design` owns taste |
| [design-taste / editorial-minimal](https://github.com/madebymustafa/design-taste/blob/c4a6bff0871eb4b15371b0e7d2751628b0ed4608/skills/editorial-minimal/SKILL.md) | MIT | Measure, asymmetric hierarchy, hairline rules | Optional genre only |
| [explainer-pack / aesthetic](https://github.com/Angelopvtac/explainer-pack/blob/09fd3f1de384d71858f0ba678af2abc5721907d1/skills/Explainer/References/Aesthetic.md) | MIT | Separate UI accent vs semantic colors, direct labels, print tokens | Reject conflicting theme rules |
| [visualise](https://github.com/bentossell/visualise/blob/35cd185b58af5db2f9d0fe13d987282b544a467483/SKILL.md), [show-html](https://github.com/GoDiao/show-html/blob/67b01f7a219a4fa76bd1c2232adb8c7dca95d51c/show-html/SKILL.md), [html-effectiveness](https://github.com/ThariqS/html-effectiveness/tree/1787245d94aa680edf18b52027e3f859032776ba) | README-only / Apache-2.0 | Comparator ideas (question-first SVG, scenario index) | Observation-only; no LICENSE file on first two, third unmaintained |

## Documents, pagination & export (2026-09-08)

| Source (pinned rev) | License | Adopted pattern | Boundary |
|---|---|---|---|
| [gstack / make-pdf](https://github.com/garrytan/gstack/blob/0530392821c277b95e5cd65aa9d9fda4248718b2/make-pdf/SKILL.md) | MIT | Explicit content→asset→pagination→export stages | Reject silent readiness timeout & keep-together on long tables |
| [glebis / pdf-generation](https://github.com/glebis/claude-skills/blob/d0bc2063d00d9d1a76d9fde5cd098fd8c92a68bc/pdf-generation/SKILL.md) | MIT | Compact paper-size/TOC CLI wrapper | Confirm actual flags in code, not just docs |
| [WeasyPrint](https://github.com/Kozea/WeasyPrint/blob/e4b8b45e409392197441bc449d110f323b0eeb66/docs/api_reference.rst) ([fonts](https://github.com/Kozea/WeasyPrint/blob/e4b8b45e409392197441bc449d110f323b0eeb66/docs/first_steps.rst#L406-L424)) | BSD-3-Clause | Static HTML/CSS print, vector SVG, shared `FontConfiguration` | Pre-render JS charts; validate CJK wrapping & PDF/A |
| [Paged.js](https://github.com/pagedjs/pagedjs/blob/6b0ff8089f472a17247e44671da93d2d931e656e/src/polyfill/previewer.js) | MIT | Await completed pagination before print | Skip for simple browser print |
| [Vivliostyle CLI](https://github.com/vivliostyle/vivliostyle-cli/blob/0db54ab6005ad20987de5ed36a8d543f82665f36/README.md) | AGPL-3.0 | Book/press bleed & EPUB distinction | Comparator only; no AGPL integration |
| [html-to-pdf-benchmark](https://github.com/NicolasMartalog/html-to-pdf-benchmark/blob/1a290622403ffbecc2065d6e00b0e25bae34f59e/run.mjs) | MIT | Semantic markers, page counts, raster checks | First-page similarity != full-doc QA |
| [Noto CJK](https://github.com/notofonts/noto-cjk/blob/f8d157532fbfaeda587e826d4cd5b21a49186f7c/Sans/README.md) | OFL-1.1 | Explicit Korean family + weights | Verify installed/embedded glyphs; retain notices |
| [Anthropic PDF skill](https://github.com/anthropics/skills/blob/41bbe19d1a1a7eaab5e7bb9050a417e5c6cffc8f/skills/pdf/LICENSE.txt) | Proprietary | License-check reminder | Excluded from copying/adaptation |

## Refresh (2026-11-21)

Reimplemented independently (`scripts/look.mjs`, `reference/diagram-types.md`, brand gate in [artifact-composition.md](artifact-composition.md)):

| Source | License | Adopted pattern | Boundary |
|---|---|---|---|
| [visual-explainer](https://github.com/nicobailon/visual-explainer) 0.15 (`look.mjs`) | MIT | Headless phone+desktop render, overflow/small-label/overlap checks, contact sheet, 1 claim/verb/mark | Independently written with print `REPORT-VIZ-01` + SVG checks; no slides/video/PPTX |
| [diagram-design](https://github.com/cathrynlavery/diagram-design) | MIT | Question-indexed catalog, brand gate, ~9-node cap, deletion bias | ~20 report-focused types; no coral style or importers |
| [open-design](https://github.com/nexu-io/open-design), [baoyu-skills](https://github.com/JimLiu/baoyu-skills), [open-slide](https://github.com/open-slide/open-slide) | Apache-2.0 / MIT | Comparators (`DESIGN.md` contract, raster infographics, fixed slides) | Not adopted |
| [design-slop-cop](https://github.com/AdrianKrebs/design-slop-cop) | MIT | Computed-style audit metrics | Informed `dev-design` house rules (neutral controls, data-only accent, no side stripes) |

## Reuse rules

Inspect exact file + subdirectory license at a pinned revision before copying. Retain MIT/BSD/Apache notices and modification markings; verify font/artwork licenses separately; prefer independent authoring over vendoring.
