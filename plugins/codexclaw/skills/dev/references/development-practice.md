# Development practice

## 0.5 Repository Convention Discovery

Before broad C2+ changes, inspect layout, SoT docs, `AGENTS.md`, toolchain config, owning module, direct callers, and 2–3 sibling examples. Single `000_plan.md` is the default plan unit (`pabcd`); multi-phase units use decade numbering (`LEXICO-SPLIT-01`), never bare `PLAN.md`/`PHASES.md`/`RCA.md`. Follow clear local conventions; never invent parallel docs folders or tooling silently.

## 1. Modular Development

Keep one responsibility per module. Apply [Family Invariants](../SKILL.md#family-invariants).

**Review signals (DEFAULT — exceed only with stated responsibility/risk rationale):** >20 class methods (split), >4 nesting levels (early return/extract), >5 parameters (options object). Scope each PR to 1–2 logical concerns (<300 net prod lines target; split before 500; isolate dependency upgrades). Prefer ESM when supported; preserve required CJS interfaces; match sibling naming and directory structure.

---

## 1.5 Necessity Gate & Pre-Write Search Obligation

**DEV-NECESSITY-01 (DEFAULT — ponytail discipline, verified 2026-07-02):** before writing
ANY code, check the no-code options in order — do nothing / delete / configure / reuse —
and state which you rejected and why. Frame tasks exclusions-first (what NOT to add)
before the goal. Never lazy about STRICT domains: trust boundaries, data loss, security,
accessibility.

**Rule:** Before creating a new function, helper, type, component, constant, route, fixture, or module, search the codebase for an existing owner or equivalent implementation. No new abstraction may be introduced without search evidence. This section does not apply on the dev SKILL.md §0.1 fast path (C0/C1 — no new abstractions are being created).

**Structure map first (DEFAULT — DEV-MAP-FIRST-01):** for C2+ work in unfamiliar territory,
run `cxc map <dir>` (repo-map skill, files with the symbols they define) before deep `rg`
dives; then use `rg`/ast-grep to confirm the narrowed targets. Guidance, not hook-enforced.

**Read before editing (DEV-READ-FIRST-01).** Beyond new-abstraction creation, any C2+ edit to
existing code reads the target file (and its direct caller/consumer when the change crosses a
boundary) before writing. Do not propose or apply a change to code you have not read. The dev SKILL.md §0.1
fast path still applies to C0/C1.

| Artifact being created | Required searches | Preferred outcome |
|---|---|---|
| Function/helper | Exact name, verb phrase, domain noun | Extend existing helper or add next to owner |
| Type/interface/schema | Exact type name and shape fields | Reuse or extend existing contract |
| Component | UI label, route, component name, feature folder | Modify owning component |
| Constant/magic string | Literal value and semantic name | Move to existing constants/contract module |
| Test fixture/factory | Fixture factory and existing test data | Extend shared fixture factory |
| Route/API client | Endpoint path, handler name, client wrapper | Update both server and client owner |
| Config/env flag | Env var prefix and config module | Add to central config owner |

**Banned patterns:** creating `utils.ts`/`helpers.ts`/`common.ts`, duplicating a type, or adding a parallel API client without checking existing owners first.

## 2. Systematic Debugging

Root-cause method, instrumentation, hypothesis testing, emergency stop triggers,
and postmortems are canonical in `dev-debugging/SKILL.md`. Reproduce and isolate
before editing for any non-obvious defect. Load `dev-debugging` for runtime failures,
unclear causality, or after 2 failed repair attempts.

**Repeated-friction rule (DEV-FRICTION-01, DEFAULT).** When the same shell command
class fails twice with the same normalized error, do not retry a third time
unchanged: switch approach (different tool, different flags, or root-cause the
environment). Repeated identical failures are friction evidence, not bad luck.

**Repeated-edit-shape rule (DEV-EDIT-SHAPE-01, DEFAULT).** Three same-shaped edits
in a row (same structural transform on different sites) mean you are hand-running
a codemod: stop and switch to `$cxc-ast-grep` (or a scripted rewrite) so the
remaining sites are transformed deterministically.
