# Implementation-Unit Documents

SCAF-SOT-01 (DEFAULT): Reuse existing devlog placement, numbering and architecture or index paths before proposing new docs or plan directories.

Compact devlog units hold durable PABCD plans without sprawling file trees.

- **UNIT-RESIDENCE-01 (DEFAULT)**: C2+ non-trivial work lives under `<cxc devlog path>/_plan/YYMMDD_<slug>/` (`cxc plan init <slug>`). C0/C1 and trivial single-file fixes skip devlog units entirely.
- **COMPACT-UNIT-01 (DEFAULT)**: Default `cxc plan init <slug>` (`--phases 0`) creates **one** file: `000_plan.md` (15-line wiring table, goal, verifier commands, inline `## Research` / `## Done` sections). Pass `--phases N` (`1..9`) only for multi-phase C3/C4 roadmaps that genuinely need separate `010_`..`0N0_` decade docs. Never paste code diffs into plan docs.
- **LEXICO-SPLIT-01 (DEFAULT)**: Keep numbered 3-digit prefixes (`000_plan.md`, optional `001_research.md`, optional `010_`..`0N0_`). `cxc orchestrate A` (`plan-gate.ts`) requires at least one `NNN_*.md` file and a valid `RESEARCH-GATE-01` entry (inline in `000_plan.md`, separate `001_research.md`, or `skip` with reason).
- **DEVLOG-HYGIENE-01 (STRICT)**: Tracked `devlog/` is **Markdown-only** (`npm run gate` rejects tracked `.png`, `.jpg`, `.html`, `.json`, `.log`, `.patch`, or script dumps). Attach screenshots to PR descriptions or keep scratch outputs outside git.

| Range | Purpose |
|---|---|
| `000_plan.md` | Compact plan (goal, wiring table, verifiers, optional inline Research & Done) |
| `001_research.md` | Separate deep research record (C4 or 3+ lane research) |
| `010_`..`0N0_` | Optional per-phase wiring docs for multi-phase C3/C4 roadmaps (`--phases N`) |

## Loop routes

Multi-cycle timing: [cxc-loop](../../loop/SKILL.md) (LOOP-DOCS-FIRST-01).
Plan amendments: [plan output](plan-output.md) and [durable goalplan](../../loop/references/durable-goalplan.md) (LOOP-UNIT-CHAIN-01).
Divergence: [divergence tiers](../../loop/references/divergence-tiers.md).
Cycle order: [Work-phase loop](../SKILL.md#work-phase-loop-multi-pass-tasks) (PLAN-TRACK-01).
