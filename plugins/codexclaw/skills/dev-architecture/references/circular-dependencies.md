# Circular Dependency Detection & Resolution

Run the same resolver on both revisions. Verify it sees a known import through each alias. For a new CI rule use a temporary cycle and a clean control, then remove only those probes.

## Detection Commands

### Node.js / TypeScript

```bash
# madge — the standard tool for JS/TS circular detection
npx madge --circular --extensions ts,tsx --ts-config tsconfig.json src/   # exits 1 on a cycle
# With path aliases add --ts-config tsconfig.json; otherwise madge skips them and reports no cycle
npx madge --circular --extensions ts,tsx --ts-config tsconfig.json --image graph.svg src/  # visual graph

# dpdm — faster for single-entry analysis
# --exit-code is required for a gate; without it dpdm exits 0 even when it prints a cycle
npx dpdm --no-tree --no-warning --exit-code circular:1 src/index.ts

# ESLint rule (catches at lint time, not just CI)
# eslint.config.js with eslint-plugin-import-x, a parser and a TypeScript resolver:
#   plugins: { 'import-x': importX }, rules: { 'import-x/no-cycle': 'error' }
# A repo already on eslint-plugin-import and ESLint 9 or older keeps import/no-cycle.
# import-x ignores type-only imports unless includeTypes is set, and maxDepth hides longer cycles.

# dependency-cruiser — most configurable
npx --package dependency-cruiser depcruise --validate .dependency-cruiser.cjs src/
```

### Python

```bash
# Quick check: exits 8 on a cycle. Run it from the directory that contains the package.
uvx pylint --disable=all --enable=cyclic-import mypackage

# CI rule: an import-linter contract of type acyclic_siblings in .importlinter, exits 1 on a cycle
uvx --from import-linter lint-imports
```

### Go

```bash
go build ./...  # the compiler rejects every package import cycle
```

### Rust

Distinguish Cargo package dependency cycles from references between Rust modules.
Do not claim that compiling proves an acyclic architectural module graph. Use the
repository's dependency rules or inspect module edges when that property matters.

---

## Fix Strategies

### Strategy 1: Interface Extraction

**When:** Two modules need each other's types.

```
BEFORE (circular):
  user.ts imports order.ts (for OrderSummary type)
  order.ts imports user.ts (for UserInfo type)

AFTER (fixed):
  types/contracts.ts defines OrderSummary + UserInfo
  user.ts imports from types/contracts.ts
  order.ts imports from types/contracts.ts
```

### Strategy 2: Dependency Inversion

**When:** Module A calls Module B, but B also needs to notify A.

```
BEFORE (circular):
  payment.ts imports notification.ts (to send receipt)
  notification.ts imports payment.ts (to check payment status)

AFTER (fixed):
  payment.ts defines PaymentObserver interface
  notification.ts implements PaymentObserver
  payment.ts calls observer.onPaymentComplete() — no import of notification
```

### Strategy 3: Event Bus / Mediator

**When:** Multiple modules have cross-cutting communication needs.

```
BEFORE (circular web):
  auth -> user -> billing -> auth (cycle)

AFTER (fixed):
  eventBus.ts (no domain imports)
  auth emits 'user.authenticated'
  user listens 'user.authenticated', emits 'user.profile.loaded'
  billing listens 'user.profile.loaded'
  No module imports another — all communicate via events
```

### Strategy 4: Merge Modules

**When:** Two small modules are truly co-dependent and represent one concept.

```
BEFORE (circular, both small):
  validator.ts (50 lines) <-> parser.ts (40 lines)

AFTER (merged):
  parse-and-validate.ts (90 lines) — single responsibility, no cycle
```

---

## Common Patterns & Resolutions

| Pattern | Root Cause | Resolution |
|---------|-----------|------------|
| Model A references Model B and vice versa | Bidirectional relationship modeled as imports | Extract shared types to `models/types.ts` |
| Service imports Repository that imports Service | Layering violation | Repository never imports Service; use events for reverse flow |
| Test helper imports source, source imports test util | Test infrastructure leaks into production | Move test utils to `__test_utils__/` outside source tree |
| Barrel (index.ts) creates hidden cycle | Re-export graph hides actual dependencies | Remove barrel, use direct imports |
| Monorepo package A depends on B depends on A | Shared types scattered across packages | Create `@org/contracts` package |
| Plugin imports host, host imports plugin | Plugin boundary confused | Define plugin interface in host; plugin implements without importing host internals |

---

## Verification After Fix

After resolving a cycle, always:

1. Re-run detection command — must report zero cycles
2. Run the affected tests/checks at the depth required by `dev` §3; respect explicit execution constraints
3. Check bundle size — extraction should not increase bundle
4. Review the dependency direction — dependencies point inward toward Domain; outer layers depend on inner layers, never the reverse
