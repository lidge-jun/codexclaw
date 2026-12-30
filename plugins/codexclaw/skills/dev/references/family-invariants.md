# Family Invariants — Criteria & Instruction Heuristics

Canonical single-owner rule IDs live in [dev/SKILL.md](../SKILL.md#family-invariants).

## Promotion, Instruction Placement & Anti-Slop
- `FAMILY-DESIGN-01`: promote 2x mistakes via [cxc-correct](../../correct/SKILL.md) into types, `cxc lint`, or a red/green fixture (`cxc correct --check`), putting the exact replacement in the diagnostic (error-message-as-prompt) and deleting replaced prose.
- **Instruction heuristics**: keep `AGENTS.md <= 80` lines; keep every `SKILL.md <= 7,900B` (Codex 8KB cutoff) with 1-link lazy L4 routing; prompt outcomes & reversibility boundaries instead of step choreography; grant `allow_implicit_invocation: true` only to eval-proven core skills; prune obsolete prose on model upgrades.
- `FAMILY-SLOP-01` / `FAMILY-SIZE-01`: skip devlogs for C0/C1; split PRs before 500 net prod lines; freeze oversized legacy paths shrink-only and split by responsibility.

## Testing — Orca 7-Whitelist Keep Bar & Two-Edit
For `FAMILY-TEST-01`:
- **7-Whitelist (ONLY areas justifying permanent tests)**: (1) security/auth/secrets/sandbox fences, (2) wire/parser/serialization/schema migration/conformance, (3) persistence/DB integrity/atomic writes/recovery, (4) destructive-action safety guards, (5) concurrency/race/FSM/ordering invariants, (6) cross-platform OS/path/symlink/encoding boundaries, (7) high-leverage golden E2E journeys.
- **Aggressive file-level deletion**: `git rm` whole test files outside those 7 domains (copy/label/badge/icon/static-markup/CSS/Tailwind/snapshot/callback-wiring/getter-setter/source-grep/duplicate/bloat fixtures). C-Gate reviewers never veto deleting non-whitelist tests as a "coverage drop".
- **Two-Edit**: (1) break behavior -> red; (2) refactor internals keeping output -> green (restore both). Justify excess when test additions exceed prod additions (deletions earn no credit). Outside trains, flag net growth `>=8` declarations, `>=150` test lines, or a new test file (advisory).

## Comments
For `FAMILY-COMMENT-01`: allow `prettier-ignore` or single-rule `-- reason`; omit TS `{Type}` in JSDoc; preserve single explanatory comment inside `catch { /* reason */ }`; ban narration, dividers, AAA labels, commented code, restatements, wave/PR history, unlinked TODOs, and bare ticket numbers.
