# Barrel/Re-export Discipline

Last reviewed: 2026-12-26

When barrel files help vs. when they create hidden coupling.

---

## When Barrels Are OK

| Context | Why Allowed |
|---------|-------------|
| Public package API (`packages/ui/src/index.ts`) | Consumers need a single stable entry point |
| Framework plugin entry (`my-plugin/index.ts`) | Plugin contract requires single export |
| Monorepo package boundary (`@org/shared/index.ts`) | Cross-package contract, versioned |
| Feature public entry (`features/auth/index.ts`) | Other features import only this file |
| Generated API client entry | Single entry for codegen output |

**Common trait:** The barrel is a PUBLIC contract consumed by code outside the module (other features, other packages, npm consumers).

---

## When Barrels Are BANNED

| Context | Why Banned |
|---------|------------|
| Index file inside a feature, used by that feature's own code | Hides the real dependencies and can close an import cycle |
| Utility folder (`utils/index.ts`) | Creates coupling magnet — everything imports from one point |
| Component folder re-exporting siblings | Direct imports are clearer and tree-shake better |
| Deep re-export chains (barrel imports barrel) | Impossible to trace actual dependency |
| Any barrel that also contains logic | Mixed concern — barrel should ONLY re-export |

**Common trait:** The barrel serves code inside the same module. Import the source file directly there.

---

## Tree-Shaking Impact

| Pattern | Tree-Shakeable? | Why |
|---------|----------------|-----|
| `export * from './heavy'` | YES, when the modules have no side effects | Bundlers resolve ESM exports statically. `"sideEffects": false` in `package.json` lets webpack skip whole unused modules |
| `export { A, B } from './module'` | YES | Named exports allow dead-code elimination |
| Barrel with side-effect code | NO for that code | Side effects force inclusion |
| `export * from './a'; export * from './b'` | Same as one `export *` | If both export the same name, that name is ambiguous and is left out |
| Direct import `from './Button'` | YES | The barrel and its other modules are never loaded |

**Rule of thumb:** Use named exports so the public surface is explicit. Set `sideEffects` in the package, listing files such as CSS that do have side effects, and check the bundle output before you blame a barrel for its size.

---

## Safe Barrel Template

```typescript
// packages/ui/src/index.ts — PUBLIC package API barrel
// Rules:
// 1. Named exports ONLY (no export *)
// 2. No logic in this file (only re-exports)
// 3. No renaming (export as-is)
// 4. Alphabetical order for scanability

export { Button } from './components/Button';
export { Dialog } from './components/Dialog';
export { Input } from './components/Input';

export type { ButtonProps } from './components/Button';
export type { DialogProps } from './components/Dialog';
export type { InputProps } from './components/Input';
```

**Anti-pattern (banned):**

```typescript
// BAD: a feature entry that hides what it exports
export * from './login';       // every new export becomes public
export * from './register';    // hides what's actually exported
export * from './hooks';       // consumers don't know what they get
```

---

## Import Rules Summary

| Rule | Correct | Incorrect |
|------|---------|-----------|
| Inside the module: import from source file | `import { fn } from './login'` | `import { fn } from '.'` |
| Across modules: import from the public entry | `import { Button } from '@ui/components'` | `import { Button } from '@ui/components/Button/Button'` |
| No barrel logic | Barrel file has ONLY export statements | Barrel imports, transforms, then re-exports |
| No re-export rename | `export { Button } from './Button'` | `export { Button as Btn } from './Button'` |
| No circular barrel | Barrel does not import from files that import from it | `index.ts` imports `A.ts` which imports from `./index` |

---

## Automated Enforcement

A `no-restricted-imports` pattern such as `./*/index` misses `import './auth'`, which resolves to the same
file. dependency-cruiser checks the resolved path. Adjust the paths to the repository.

```js
// .dependency-cruiser.cjs
module.exports = {
  forbidden: [
    { name: 'no-own-barrel', severity: 'error',
      from: { path: '^src/features/([^/]+)/' },
      to: { path: '^src/features/$1/index[.]ts$' } },
    { name: 'use-public-entry', severity: 'error',
      from: { path: '^src/features/([^/]+)/' },
      to: { path: '^src/features/[^/]+/',
            pathNot: ['^src/features/$1/', '^src/features/[^/]+/index[.]ts$'] } },
  ],
  options: { tsPreCompilationDeps: true },
};
```

Run `npx --package dependency-cruiser depcruise --config .dependency-cruiser.cjs src`. It exits nonzero on a violation.
