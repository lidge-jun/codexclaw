# Report publication contract

Use for new or substantively revised analytical reports/briefs, or explicit publication work. Bounded edits to an existing static HTML report skip steps 1–4: preserve structure and review source without rebuilding the model or forcing a render. Keep `cxc-dev-visualizer` as entrypoint; a single diagram, spreadsheet, form, or inline visual uses its own route; a 1-page brief needs no cover/contents.

## Pipeline: evidence → prose → layout → QA

1. **Intake & model**: record audience, question/decision, scope in `assets/report-model.example.json` shape. Tag every claim (`observation`, `inference`, `hypothesis`, `recommendation`, `attributed`); bind sources by stable ID, locator, and observation date; keep limitations. Add `research` handoff (below) when answering a question rather than reformatting supplied material.
2. **Storyline**: follow genre rules (`report-writing.md` `REPORT-STORY-00`). Decision documents open answer-first (situation, complication, reasoning, alternatives, action, limits). Research syntheses run question, method, evidence, conflict, and what is unresolved—it does not close on an action it has not earned. Test the sequence by reading main headings alone.
3. **Voice before polish**: apply `REPORT-VOICE-01` before `kwrite`. Never infer author intent from line counts/architecture; keep observed mechanism, likely consequence, and proposed change distinct through polish.
4. **Semantic HTML**: bind `data-claim="C1"` on claims and `data-source="S1"` on visible source notes. Pick page roles from `page-role-catalog.md` (roles never permit invented data or text shrinking).
5. **PDF export (only when requested)**: use approved local fonts with provenance (never redistribute font binaries); inspect the exported PDF at the chosen profile.
6. **Assurance receipt (`REPORT-ASSURANCE-01`)**: bind completed profile checks to the final PDF's SHA-256 (any re-render invalidates prior PASS receipts); run `quality-gate.mjs` and report verdict with profile.

Model/annotations verify structure only, not semantic truth.

## Research handoff (REPORT-RESEARCH-01)

Optional `research` block extending the report model (reports without it stay valid; see `assets/research-handoff.example.json`):

| Field | Records |
|---|---|
| `contractVersion` | `1` (unreadable versions refused, never upgraded) |
| `route` | `source-only`, `bounded-lookup`, or `deep-research` |
| `sourceBoundary` | Scope the answer was allowed to read |
| `sourceLanguages`, `outputLanguage` | Separate source vs output languages (legacy `languages.source/output` accepted with `legacyInput:true`; conflicts invalid); translated quotes retain original text + label |
| `questions[]` | `id`, `text`, `answeredBy` claim IDs |
| `gaps[]` | Unresolved items |
| `budget`, `stopReason` | Optional spend and stop reason |

Validator invariants:
- **`source-only` forbids discovered sources.** Looking outside supplied material requires another route.
- **Snippets are leads.** Load-bearing claims (`inference`/`recommendation`) cannot rely solely on `via: "snippet"` sources; at least one read source is required (observations reporting a snippet are allowed).
- **Unanswered questions must surface in `gaps`.** Prefix each gap with the exact question ID + whitespace or `: ` (e.g. `q1: source unavailable`; `q10` never matches `q1`).
- Sources may include spans `{id,locator,language,excerpt?}`, claims may bind `{sourceId,spanId}`, and `counterEvidence` preserves opposing sources and qualifications.

```sh
node scripts/report-intake.mjs <model.json> [--metadata <metadata.json>]
```

Offline validator emitting `generationReceipt` (versions, source SHA, host adapter, genre, route, template/recipe IDs, executed vs omitted checks; unknown stays unknown; `researchReceipt` preserves legacy boolean API). Optional `prepareResearch` adapter takes an explicit retrieval function for bounded/deep routes (`source-only` never invokes it). Caller-provided check assertions are not authenticated review evidence.

Related references: [english-authoring.md](english-authoring.md) (bilingual locale/paper-size independence), [exhibit-recipes.md](exhibit-recipes.md) (analytical exhibit contracts).

## Export mechanics (only when requested)

Ordinary static HTML/SVG follows `VIZ-VERIFY-SCALE-01` (source review only). Export uses an existing local Chromium (never auto-installs or selects Playwright); settle dynamic charts before print. `--qa-only` audits PDFs from any engine (including Aside's Chromium) without local Chrome.

```sh
node scripts/export-paged-report.mjs report.html report.pdf --paper-size A4 --json
node scripts/export-paged-report.mjs --qa-only report.pdf --paper-size Letter --json
```

- Override Poppler paths with `--pdfinfo` / `--pdftotext`; `--timeout-ms` accepts `100–300000` (default 30s/tool).
- Incomplete/changing PDFs fail at deadline. During Chromium print, a stage with `%PDF-` + final `%%EOF` unchanged in size/mtime for `1.5s` may finish via bounded stability probe: exporter kills the owned Chromium tree and requires child exit within `5s` matching the kill signal (SIGKILL on POSIX, zero-status `taskkill` + exit on Windows); natural nonzero exits or cleanup failures still fail. Verify preserved/external files with `--qa-only`.
- When HTML is present, export runs a bounded `--dump-dom` SVG text/connector crossing check (`--qa-only` notes its absence in `report.notes`; DOM failure never invalidates an otherwise passing PDF receipt).
- Paper size (`A4`/`Letter`) is explicit and independent of language. Missing font evidence cannot pass `publication`.

## Receipt gate & assurance profiles (REPORT-ASSURANCE-01)

Exporter exit codes: `0` automated checks passed, `1` FAIL, `2` REVIEW, `3` required checks not run. Exporter JSON always sets `deliveryReady:false`. Never pad intentional whitespace to silence review heuristics.

Delivery receipt requires `artifact_sha256` and `checks[]` (`id`, `status`, and for `PASS`: matching `artifact_sha256` + nonempty `evidence` locator):

| Check | Evidence must verify |
|---|---|
| `pdf-parse` | File, parser, page geometry, count |
| `text-integrity` | Full text, totals, last records, nondefault inputs |
| `font-and-glyphs` | Used/embedded faces; visibly correct Hangul, symbols, weights |
| `pagination` | TOC, furniture, table continuations, breaks, role-appropriate whitespace |
| `visual-pages` | Rendered inspection of every final PDF page |
| `claim-evidence` | Sources support claims; comparisons and causal strength justified |
| `editorial-review` | Fresh reader recovers the answer, the reason, the limitations, and — where the genre calls for one — the action, without author-intent narration |

State profile explicitly (`--profile <name>` overrides `"profile"` in receipt; omitted defaults to `publication`; unknown fails):

| Profile | Required checks | Use for |
|---|---|---|
| `draft` | none | WIP / internal preview not cited |
| `standard` | `pdf-parse`, `text-integrity`, `pagination` | Shared doc needing text/pagination integrity without page-image review |
| `publication` (default) | all 7 | Published, client-facing, or verified deliverable |

Lighter profiles list unrun checks under `omitted` (never passed), and any FAIL/REVIEW from an optional check still propagates. Report honestly (e.g. `"PASS at profile draft, five checks omitted"`). Precedence: `FAIL > BLOCKED > REVIEW > PASS`. Missing checks, legacy `notRun`, empty evidence, and stale hashes never pass. Never synthesize PASS receipts from export alone.

```sh
node scripts/quality-gate.mjs /private/report.pdf /private/qa.json
node scripts/quality-gate.mjs /private/draft.pdf /private/qa.json --profile draft
```

## Maintenance proof

```sh
node --test plugins/codexclaw/test/report-*.test.mjs
node --test plugins/codexclaw/test/exhibit-contract.test.mjs plugins/codexclaw/test/visualizer-packaging.test.mjs
```

Add one real mixed-script PDF smoke when export/layout changes.
