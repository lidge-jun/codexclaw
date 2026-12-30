# Content Surface Pipeline

Read when building recurring content surfaces authored repeatedly by a team (campaigns, product detail pages, promo sections, seasonal variants). Individual asset production lives in `asset-requirements.md`; this file owns the authoring-to-release chain.

## 1. Trace the Real Bottleneck First

**FE-PIPELINE-STALL-01 (DEFAULT):** Before designing an authoring tool for a recurring surface, identify the constraining step from recorded evidence rather than assumption. Trace one representative recent instance end-to-end—recording wait time, rework, and blocker per step (layout composition, block data entry, personalized preview, engineering handoff, QA, release). State the sample size; treat a team's tool request as a hypothesis to verify, not a reason to skip the trace.

## 2. Multiple Render Paths

Recurring surfaces often accumulate coexisting renderers (per-page components, shared data-driven renderers, CMS templates, flag/experiment branches, tenant overrides) that look identical in a browser.

- **FE-RENDER-PATH-01 (STRICT):** Before editing a multi-path surface, prove which renderer and content source actually serve the target route by tracing the router and inventorying all candidate branches/overrides. If ambiguous, ask before editing.
- **FE-RENDER-PATH-02 (DEFAULT):** Name the edited renderer and content source in the change summary so reviewers see the blast radius (skip only on single-path surfaces).
- Treat paid-traffic landing routes as external contracts—renaming breaks live ad links invisibly.

## 3. Data-Injected Style vs. Token Boundary

Hold the boundary: **structure, spacing, type scale, and interaction belong to the renderer; per-page identity belongs to data.** A per-page brand color arriving via content is a feature; the same color hard-coded in a shared component is a defect (`token-source-divergence.md`). When page data carries layout geometry, the template has failed.

## 4. Preview Fidelity

**FE-PREVIEW-FIDELITY-01 (DEFAULT):** Establish and record what a content preview shares with production and where it diverges, then verify one representative case against a production-equivalent render (per `visual-verification.md`). If production-equivalent rendering is unavailable, report divergences as `UNVERIFIED`—never treat preview as proof.

| Condition | Preview | Production | Same? |
|---|---|---|---|
| Renderer version | | | |
| Content source | | | |
| Personalization input | | | |
| Auth / entitlement | | | |
| External assets | | | |

## 5. Per-Block QA, Release Coupling & Handoff

- **Per-block QA:** enforce invariants per block type (text fit at target widths, image dimensions/`alt`, valid links, responsive collapse) so automated gates check blocks + composition instead of re-auditing every page manually.
- **Release coupling:** if content publishing requires a code deploy, release-train cadence bounds lead time regardless of editor UX—state that architectural constraint explicitly rather than promising lead-time gains an editor cannot deliver.
- **Engineering handoff packet:** render path, target route, changed blocks, assets + intended dimensions, preview evidence, and approver. Missing any item stalls the queue.
