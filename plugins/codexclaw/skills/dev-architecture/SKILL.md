---
name: cxc-dev-architecture
description: "Project layout, module boundaries, coupling, circular imports, re-exports and validation placement. 모듈 경계, 순환 참조."
metadata:
  last-verified: "2026-12-26"
  short-description: "Change module boundaries, remove import cycles and place validation."
---

# Change a module boundary

Use this when you split, merge or extract modules, change a public export or a shared package, break an
import cycle, or decide where validation belongs. Skip it for an edit inside one module that leaves its
imports and exports alone. Follow existing project layout for new modules. The scope and
proof rules in [dev](../dev/SKILL.md) apply. Read it if it is not loaded yet.

## 1. Map the dependencies

Use `cxc map` to identify entry points and callers. Run the cycle check for the language and keep the output as the baseline.

| Code | Command | Cycle found |
|---|---|---|
| JS/TS | `npx madge --circular --extensions ts,tsx,js,jsx --ts-config tsconfig.json src/` | Exit 1 |
| Python | `uvx pylint --disable=all --enable=cyclic-import <package>` | Exit 8 |
| Go | `go build ./...` | Compile error |

Omit `--ts-config` when there is no such file. If the project uses path aliases, madge skips them and
reports a clean result without it. Add `--warning` to list skipped files.

List what the module uses and what uses it. For JS/TS, run
`npx --package dependency-cruiser depcruise --no-config --output-type text --focus '^src/<module>/' src`. Elsewhere search for the
import path. Continue when you can name every caller and every public export you will touch.

## 2. Decide whether a boundary helps

- Imagine the module deleted. If the complexity disappears, it only passed calls through, so merge it.
  If the complexity spreads to its callers, keep it.
- Split when parts change for different reasons. Apply FAMILY-SIZE-01 (500 TS/JS code lines).
- Add an interface when two real implementations exist or the second is already planned.
- Prefer a small interface that hides much work. If callers must know the internals, move the boundary.

When the change crosses modules, record the reason, one rejected alternative, the new dependency
direction and the effect on callers (ARCH-DECISION-01).

## 3. Set the direction

Domain code imports no framework, database or UI code. Outer code implements the interfaces that inner
code defines, and the entry point connects them. Fix a cycle by its cause.

| Cause | Fix |
|---|---|
| Two modules need the same type | Move the type to the module that owns the concept, or to a third module |
| A calls B and B calls back into A | A defines an interface, B implements it, the entry point passes B in |
| Two small modules form one concept | Merge them |
| An index file closes the loop | Import the source file directly inside the package |

Do not hide a cycle with an import inside a function. Give a package or feature one public entry file.
Outside code imports that entry, and inside code imports the source files.

## 4. Boundary-Only Defensive Programming

- Check the shape of untrusted data once, where it enters: HTTP, files, queues, environment variables,
  third-party responses and untyped query results.
- Inside that boundary, trust the type and do not repeat shape checks.
- The module that owns a business rule enforces it for every caller, including internal ones. Valid
  ranges and state changes are business rules.
- Keep authorization checks and the repeated checks that `dev-security` requires.
- Let errors reach a handler that can act on them. Do not catch an error only to return `null`.

## 5. Prove it

1. Use `cxc map` to identify entry points and callers. Run the cycle check again. It reports no cycle that is missing from the baseline.
2. List the dependencies again. The new edges point in the direction you recorded.
3. Build or type-check every consumer, then run their tests.
4. Search for the old import path. Only intended compatibility exports remain.

Report the before and after results and every check you did not run.

## References

Open only the matching reference. Skip the table if the procedure suffices.

| When | Read |
|---|---|
| Layer rules, structural map fields or shared ownership of types and constants | [Module boundaries](references/01-module-boundaries.md) (ARCH-DECISION-01, ARCH-MAP-01) |
| A cycle that the table above does not solve, or a cycle check for CI | [Circular dependencies](references/circular-dependencies.md) |
| Import direction or merge decision | [Import structure](references/02-import-structure.md) |
| Classify hidden dependencies | [Coupling examples](references/coupling-taxonomy.md) |
| Adding or removing index or re-export files | [Barrel files](references/barrel-discipline.md) |
| A disputed validation location | [Validation tables](references/03-boundary-validation.md) |
| A structural review or automated boundary rules | [Architecture review](references/04-architecture-review.md) |
