---
name: cxc-dev-visualizer
description: "Use for visual explanations and documents. Skip for app screens and text-only answers. Triggers: diagrams, charts, interactive models, HTML reports, infographics, 시각화, 그려줘, 문서 만들어줘, 보고서, PDF 생성."
metadata:
  last-verified: "2026-11-21"
  short-description: "Diagrams, charts, reports and PDFs, checked in proportion to risk."
  keywords: [diagram, visualization, visualize, document, report, SVG, HTML, PDF, interactive, cover, contents, storyline]
---

# Diagrams, charts, reports and PDFs

Turn a question and its data into one visual or document that answers it. App screens and components belong to `dev-design`. A request for a table or plain text stays text.

VIZ-SCOPE-01: make only the artifact that was asked for. Do not publish, upload, install tools or start other work.

## Procedure

1. Name the reader, the question and the output format. Keep a requested format, template and section order. "문서 만들어줘" without a format means a readable HTML file. Say so and continue.
2. Read the supplied data first. Keep sources, dates, units and doubt. Never invent a number. Label illustrative data.
3. Pick the route:

   | Result | Make it with | Read first |
   |---|---|---|
   | Visual inside this conversation | The host's `visualize` skill if it is listed, else Mermaid if the host renders it | that skill, or [delivery limits](reference/environment-detection.md) |
   | Diagram or infographic file | SVG | [Diagram types](reference/diagram-types.md), [SVG and interaction](reference/svg-and-interaction.md) |
   | HTML page or short document | Semantic HTML | [Composition](reference/artifact-composition.md), [Reader documents](reference/reader-documents.md) |
   | Interactive model | HTML with one visual and the inputs that change it | [SVG and interaction](reference/svg-and-interaction.md) |
   | Report over about four pages | Storyline, then [paged-report.html](assets/paged-report.html) and `scripts/export-paged-report.mjs <in.html> <out.pdf>` | [Report writing](reference/report-writing.md), [Documents and PDF](reference/document-pdf.md) |
   | Other PDF or handout | An available print engine | [Documents and PDF](reference/document-pdf.md) |
   | Word, Slides or a spreadsheet | The skill for that format, with visuals from here | that skill |
   | Scientific figure | The project's plotting library | that library's documents |

4. Compose:
   - One claim per figure. Put a verb on each connector and a mark for each number. Split a diagram above about nine nodes.
   - Use the project's design tokens or `DESIGN.md`. If there are none, use neutral defaults and say so once.
   - One accent color marks the data that carries the claim. Controls stay neutral. No colored bar on one side of a box.
   - Never use color as the only signal. Give each figure a text alternative.
5. Check it at the level below, save it where the user can keep it, and return an absolute link. If an export tool is missing, deliver the editable source and name the missing output. Printable HTML is not a PDF.

## Verify in proportion to what can break

VIZ-VERIFY-SCALE-01: check what you cannot see from the source.

| Delivering | Check |
|---|---|
| Visual in this conversation, or a fenced diagram | Reread the source once |
| Small static HTML or SVG with no data, library or export | Reread the source |
| Marks drawn from data, computed connectors, a library, a web font, or inputs | `node scripts/look.mjs <file>` from this skill's folder. Fix every `✗`, look at its contact sheet, and change the main input once (DIAGRAM-RENDER-VERIFY-01) |
| PDF, print or paged report | `look.mjs` on the HTML, then read the exported pages at the level you state: draft, standard or publication ([Computed verification](reference/computed-verification.md)) |

`look.mjs` starts an installed browser. When your host has its own browser, open the file there at 390 and 1280 px instead, and run `look.mjs` only if the user agrees.

If `look.mjs` exits 3 (`NOT_RUN`), nothing was rendered. Never report a check you did not run as passed. After any reported defect, render each fix before you send it.

## Read when it applies

| When | Read |
|---|---|
| The design direction is open | [Visual design](reference/visual-design.md) |
| Choosing a chart for a finding | [Exhibit recipes](reference/exhibit-recipes.md) |
| English or bilingual report | [English authoring](reference/english-authoring.md) |
| Report built from the JSON model, or its check levels | [Report pipeline](reference/report-pipeline.md) |
| Borrowing a pattern or asset | [Delivery and sources](reference/delivery-and-provenance.md) |
| Asked to maintain this skill | [Maintenance](reference/port-maintenance.md) |
