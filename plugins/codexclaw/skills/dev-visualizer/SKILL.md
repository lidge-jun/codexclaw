---
name: cxc-dev-visualizer
description: "Use for visual explanations and documents. Skip for app screens and text-only answers. Triggers: diagrams, charts, interactive models, HTML reports, infographics, 시각화, 그려줘, 문서 만들어줘, 보고서, PDF 생성."
metadata:
  last-verified: "2026-12-30"
  short-description: "Diagrams, charts, reports and PDFs, checked in proportion to risk."
  keywords: [diagram, visualization, visualize, document, report, SVG, HTML, PDF, interactive, cover, contents, storyline]
---

# Diagrams, charts, reports and PDFs

Turn a question and data into one visual or document. App screens belong to `dev-design`; plain text or table requests stay text.

VIZ-SCOPE-01: produce only the requested artifact—no publishing, uploading, tool installs, or extra work.

## Procedure

1. Name reader, question, and format; keep requested templates/order. `"문서 만들어줘"` without a format means readable HTML (state and continue).
2. Read supplied data first; preserve sources, dates, units, and uncertainty. Never invent numbers; label illustrative data.
3. Open **only** the focused reference for the route:

   | Deliverable / trigger | Make with | Read first |
   |---|---|---|
   | In-conversation visual | Host `visualize` skill if listed, else Mermaid | Host skill or [environment-detection.md](reference/environment-detection.md) |
   | Diagram / infographic type | SVG | [diagram-types.md](reference/diagram-types.md) |
   | SVG geometry / interactive model | HTML + measured SVG / local controls | [svg-and-interaction.md](reference/svg-and-interaction.md) |
   | Standalone HTML / short doc | Semantic HTML | [artifact-composition.md](reference/artifact-composition.md) |
   | Reader structure (`READER-DOC-01..05`) | Pointer to canonical `dev` owner | [reader-documents.md](reference/reader-documents.md) |
   | Multi-page report (> ~4 pages) | Storyline → [paged-report.html](assets/paged-report.html) + `scripts/export-paged-report.mjs` | [report-writing.md](reference/report-writing.md) |
   | Print / PDF export & CJK print | Local Chromium / WeasyPrint | [document-pdf.md](reference/document-pdf.md) |
   | Word, Slides, Sheet, Sci plot | Format skill or project plotting lib | That skill / lib |

4. Compose: one claim per figure, verb on every edge, mark for every number, split above ~9 nodes; reuse project tokens/`DESIGN.md` (or state neutral defaults once); one accent for claim-carrying data, neutral controls, no one-sided accent bars, never color alone, text alternative on every figure.
5. Verify per risk tier, save to an authorized durable path, and return an absolute link. If export tooling is missing, deliver editable source and name the gap (printable HTML is not a PDF).

## Verify in proportion to risk

VIZ-VERIFY-SCALE-01: check what cannot be seen from source alone.

| Delivering | Check |
|---|---|
| In-conversation visual, fenced diagram, or small static HTML/SVG | Reread source once |
| Data marks, computed connectors, library, web font, or inputs | `node scripts/look.mjs <file>` from this skill dir; fix every `✗`, inspect contact sheet, exercise main input once (DIAGRAM-RENDER-VERIFY-01) |
| PDF, print, or paged report | `look.mjs` on HTML, then inspect exported pages at stated profile: `draft`, `standard`, or `publication` ([computed-verification.md](reference/computed-verification.md)) |

Use host browser at 390 and 1280 px when available; run `look.mjs` only if the user agrees. Exit `3` (`NOT_RUN`) means nothing rendered—never report unrun checks as passed. Re-render after fixes.

## Conditional references

| Trigger | Reference |
|---|---|
| Visual direction, print floor (`REPORT-VIZ-01`), anti-dashboard rules | [visual-design.md](reference/visual-design.md) |
| Analytical exhibit contract & recipes | [exhibit-recipes.md](reference/exhibit-recipes.md) |
| Report page roles (`Cover`, `Summary`, `Exhibit`, `Appendix`) | [page-role-catalog.md](reference/page-role-catalog.md) |
| English / bilingual report from Korean sources | [english-authoring.md](reference/english-authoring.md) |
| JSON report model, research handoff, PDF QA receipt profiles | [report-pipeline.md](reference/report-pipeline.md) |
| Optional legacy CDN HTML templates | [html-templates.md](reference/html-templates.md) |
| Pattern borrowing & provenance | [delivery-and-provenance.md](reference/delivery-and-provenance.md) |
| Skill maintenance / porting | [port-maintenance.md](reference/port-maintenance.md) |
