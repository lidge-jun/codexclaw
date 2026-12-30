# Analytical exhibit recipes

Start from reader question and evidence, not chart type. A table or sourced explanation is complete when geometry adds no meaning. Executable illustrative examples live in `assets/exhibit-recipes.json` (illustrative only—never cite as real evidence).

## Public contract (`scripts/exhibit-contract.mjs`)

```js
validateExhibitRecipe(recipe)              // -> Issue[] ({level:'P0', id, msg})
validateExhibitInstance(instance, recipe)  // -> Issue[]
renderExhibit(instance, recipe, options)   // -> {html, accessibleText, staticStrategy}
```

- Structural/analytical-policy validation only (cannot certify study quality or unstated causal prose).
- `renderExhibit` throws `TypeError` on invalid contracts or unknown options (`v1` has no options). Never fabricates marks; emits exact semantic HTML table (`data-rendering="exact-table"`) with separate columns per field, caption, sources, uncertainty, assumptions, metadata, and typed edge lists. Escapes all caller strings; `accessibleText` is plain text.

## Recipe vs. instance schemas

**Recipe** (reusable, no bound values): `version` (`1`), `id` (kebab-case), `domain` (`policy|business|UX|science|history|operations`), `readerQuestion`, `prerequisites`, `requiredFields`, `allowedEvidence`, exactly one of `calculation` or `method` (`{kind, description}`; other omitted/`null`), `encoding` (`family`, `labelField:"label"`, numeric `valueField` for calculations only), `misleadingAlternatives`, `failureCases`, `staticStrategy`.

**Instance** (bound evidence): `recipeId` (exact match), `sourceRefs` (nonempty), `evidenceType` (in `allowedEvidence`), `data` (rows with unique `id`, `label`, row-level `sourceRefs` resolving through instance `sourceRefs`, plus claim/design/pooling metadata & assumptions), `units` (or `not-applicable`), `denominator` (positive whole/population/count or `null`), `uncertainty` (visible limit or `null` when optional—never means certainty), `caption`, `accessibleText`, `edges` (`evidence` edges require `sourceRefs`; `hypothesis` edges labeled unproven).

## High-consequence rejections & input bounds

Rejects: pie not summing to denominator; qualitative rows with numeric fields or invented `score`/`rating`/`weight`; pooled estimates without `poolingCompatibility:"compatible"`; causal labels outside declared randomized designs; missing required uncertainty or source refs; non-finite bounds or estimate outside `[lower, upper]`; sensitivity without assumptions; unknown fields, unsupported versions, or mixed calculation/method ownership.

Bounds (oversized → P0 issue / `TypeError`): `<= 1,000` array entries, `<= 16,000` UTF-16 units/string, `<= 1,000,000` total string units, `<= 50` object fields, `<= 100` units/field name, depth `<= 12`, `<= 50,000` visited values.

## Per-encoding invariants (always enforced)

Allowed numeric value fields: `value`, `estimate`, `duration`, `start`, `end`, `lower`, `upper`, `percentile` (consistent across rows). Quantitative encodings require `calculation`; qualitative require `method`; `table` allows either.

| Encoding | Required invariants |
|---|---|
| `waterfall` | >= 3 rows: `baseline`, `delta`(s), `total`; `baseline + sum(deltas)` equals supplied `total` within `max(1e-9, abs(total)*1e-9)`; no overflow or invented total |
| `cohort` | Safe-integer counts in `[0, denominator]`, positive safe-integer `denominator`, mandatory `uncertainty`; differing denominators need separate instances |
| `interval` | Finite `lower <= estimate <= upper` per row; mandatory `uncertainty` |
| `latency` | Numeric `percentile` in `[0,100]`, label `P<n>`, nonnegative latency; strictly increasing percentiles, nondecreasing latencies; positive safe-integer request `denominator` + `uncertainty` |
| `pie` | Nonnegative values summing to positive `denominator` (waterfall tolerance), identical units; renders exact category/whole table |
| `sensitivity` | Finite modeled result + `scenario` per row; nonempty `assumptions` + `uncertainty`; plain-text formulas only |
| `heterogeneity` | Finite estimate + study `description` per row; mandatory `uncertainty`; pooling requires declared `compatible` |
| `timeline` | `date` preserving source precision + `description`; mandatory `uncertainty`; never silently reordered/normalized |
| `journey` | `stage` + `description` per row; mandatory `uncertainty` |
| `assumption-map`, `process` | `description` per row; mandatory `uncertainty` |
| `table` | Finite selected value (calculation) or sourced text detail (method); all extra fields kept visible |

## Curated recipes

| Recipe | Use when | Static form | Do not use when |
|---|---|---|---|
| `policy-assumption-map` | Propositions vary in evidence strength | Anchored list separating evidence vs hypothesis edges | Turns interviews into scores or implies all links observed |
| `business-waterfall` | Signed single-unit components bridge baseline→outcome | Signed table with unrounded reconciliation | Components overlap, units differ, or residual hidden |
| `business-sensitivity` | Fixed formula tested across assumptions | Table: baseline, changed assumption, result, limit | Presented as forecast or hidden assumptions shift |
| `ux-journey-evidence` | Sourced observations ordered by task stage | Ordered evidence table separating hypotheses | Small sample turned into prevalence/severity scores |
| `ux-cohort-comparison` | Comparable cohorts share outcome, window, denominator | Values + eligible denominator + uncertainty | Selection differs silently or observational called causal |
| `science-intervals` | Studies report comparable point + uncertainty intervals | Estimate, `[lower, upper]`, interval level, unit, source | Interval levels differ silently or point shown alone |
| `science-heterogeneity` | Checking comparability before any pooled summary | Separate study rows + explicit pooling decision/reason | Incompatible studies pooled anyway |
| `history-chronology-provenance` | Events need sequence, date precision, provenance | Source-precision dates + hypothesis markers on links | Sequence framed as causation or approx dates made exact |
| `operations-process-evidence` | Observed handoffs separated from suspected causes | Step table separating observed handoffs vs hypotheses | Idealized flow replaces observation or scores invented |
| `operations-latency` | Percentiles from one request population/window/unit | Percentile, value, request count, period, source | Mixed windows or mean hides tail |

Missing optional cells render `"Not supplied"` (never implied zero). Keep illustrative/modeled/hypothesis labels visible in both HTML and `accessibleText`.
