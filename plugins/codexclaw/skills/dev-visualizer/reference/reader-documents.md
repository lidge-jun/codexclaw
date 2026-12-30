# Reader documents — pointer to canonical contract

**Canonical owner:** `cxc-dev` — `../../dev/references/reader-documents.md` (`READER-DOC-01`..`05`).
Do not restate or fork rule definitions here. Read the canonical owner file for full rules, skeletons, and layer order; when standalone without sibling skills, apply the summary table below.

| Rule | Class | Core requirement (see canonical owner) |
|---|---|---|
| `READER-DOC-01` | DEFAULT | Write one-line reader contract (who, decision/action, prior knowledge) and pick one document type (explanation/report, decision record, how-to, reference, research report); split rather than mix. |
| `READER-DOC-02` | DEFAULT | Open answer-first (SCQA / 두괄식). Headings state what each section establishes, never bare topic labels. Only decision genres end at an ask; research syntheses end at what is unresolved, references at definitions (see `report-writing.md` `REPORT-STORY-00`). |
| `READER-DOC-03` | DEFAULT | Sections descend from the answer in reader-question order (MECE); TOC past ~1 screen. Decision records include non-goals, rejected alternatives, and costs. Keep short decisions short. |
| `READER-DOC-04` | STRICT (factual claims) | Separate raw evidence (probes, commands, logs, screenshots) into an appendix/ledger and cite by anchor. Every factual claim resolves to an anchor, dated source URL, or stated assumption—else remove or label unverified. |
| `READER-DOC-05` | DEFAULT (C2+); STRICT (delivered reports) | Fresh reader with no task context recovers answer, reason to believe, and next step (or open questions per genre). For rendered PDF/HTML/slides, inspect rendered page images, not source. |
