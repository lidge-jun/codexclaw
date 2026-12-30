---
name: cxc-correct
description: "Use when a mistake happens twice to promote it into architecture, types, lint, or a fixture-backed gate. Skip for one-off bugs. Triggers: correct, recurring bug, /correct, lint this, prevent repeat, 재발 방지, 린트 승격."
metadata:
  last-verified: "2026-12-30"
  short-description: "Promote repeated mistakes up the 5-layer pyramid into deterministic checks and fixtures."
---

# Correct: Turn Repeated Mistakes into Mechanical Checks

Assume every contributor sees only the files it opened, copies the nearest example, and takes the shortest path that compiles. Prose alone decays; deterministic checks hold.

## 5-Layer Inverted Pyramid (Highest Leverage First)

1. **Codebase / API design** — make the bad state impossible to construct or import; delete old paths and dead code agents copy.
2. **Static analysis & ratchets** — types, AST/lexer lint (`cxc lint`), shrink-only baselines, and CI gates whose diagnostics name the exact replacement file, type, or function.
3. **Runtime / formal verification** — behavioral tests (Two-Edit litmus), end-to-end checks, or state invariants.
4. **Prose** — minimal rules in `AGENTS.md` or skills, ONLY for judgment calls nothing mechanical can observe.
5. **Human review** — lowest leverage; shrinks to inspecting verification artifacts and judgment calls.

## Promotion Loop (Threshold: 2 Occurrences)

1. **Collect**: Read recent commits, reverts, review threads, and workaround comments. Group mistakes into classes. **A class counts once it has happened twice.**
2. **Escalate to the highest layer**:
   - Can architecture or types eliminate it? Refactor callers and delete the legacy API in the same wave.
   - Else add a deterministic check to `cxc lint` / repo lint / CI with an actionable fix-hint message naming the exact replacement. For widespread legacy debt, freeze existing paths in a shrink-only baseline and fail only new additions or growth.
   - Else add a narrow behavioral regression test passing the Two-Edit check (break behavior -> red; refactor internals -> green).
   - Write prose last, and **delete prose rules once a mechanical check makes the mistake impossible**.
3. **Prove with fixtures**: Add a failing `badFixture` (reproducing the real past mistake) and a passing `goodFixture` in `corrections/registry.json`, then verify with `cxc correct --check`.
4. **Update the Rule-Enforcer table**: Pair every surviving rule in `AGENTS.md` / `structure/40_enforcement_methods.md` with its exact command or enforcer. Any repeated rule still marked "prose only" must be promoted in the same change.
5. **Exceptions**: Live on the offending line only (`// discipline-allow: <rule> <reason>=8+ chars`), honored only inside real comments (never strings), never as silent global disables.
6. **"Earn Its Place" pruning**: On every major model upgrade, delete prose rules or skills that no longer beat a plain prompt or are now covered by `cxc lint` / `npm run gate`.

## Commands

```sh
cxc lint --files <path...>   # Check comments, wrappers, shims, test slop & size caps
cxc lint --check             # Verify shrink-only size ratchet baseline
cxc lint --lower             # Lower ceilings after shrinking oversized files/functions
cxc correct --check          # Prove all registered bad/good correction fixtures
cxc correct --list           # List promoted rules and their mechanical enforcers
```

## References

| When | Read |
|---|---|
| Bootstrapping permanent anti-bloat rules in a repository's `AGENTS.md` | [Repository template](references/agents-template.md) |
