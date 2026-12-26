# React

Read for React on the web. For Next.js, read [nextjs](nextjs.md) as well.

## 1. Detect

```sh
npm ls react tailwindcss @tanstack/react-query zustand motion framer-motion --depth=0
grep -rnE "reactCompiler|babel-plugin-react-compiler" package.json *.config.* 2>/dev/null
```

Import only packages listed in `package.json`. Look for an equivalent in the project before proposing a new one.

| Installed | Write |
|---|---|
| React 18 | `<Ctx.Provider value>`, `forwardRef`. No `use`, `useActionState` or `useOptimistic` |
| React 19 | `<Ctx value>`, `ref` as a prop, `useActionState`, `useOptimistic`. The React 18 forms still work, so leave them alone |
| React 19.2 and later | Adds `<Activity>` and `useEffectEvent` |
| React 19.3 and later | Adds `<ViewTransition>`. A Server Component can render a context that a `'use client'` module exports |
| Tailwind 3 | `tailwind.config.js`, `@tailwind base; @tailwind components; @tailwind utilities;` |
| Tailwind 4 | `@import "tailwindcss";`, tokens in `@theme`, plugin `@tailwindcss/postcss` or `@tailwindcss/vite`. The `tailwindcss` package is no longer a PostCSS plugin |

## 2. Place state

| State | Home |
|---|---|
| Can be computed from props or state | Compute it while rendering. No Effect |
| Local interface state | `useState`, `useReducer` in the nearest component |
| Shareable or restorable view: filter, tab, page | URL |
| Server data | Server Component or the project's query library, for example TanStack Query |
| Form | Native form, or React Hook Form with Zod. Validate on the server too |
| Shared by distant components | Context for values that change rarely. The project's store, for example Zustand, for the rest |

An Effect synchronizes with something outside React: a subscription, a timer, a browser API. It returns a
cleanup function. Do not fetch in an Effect when the framework or a query library can do it.

## 3. Server and client

Server Components exist only in a framework that supports them. In a plain Vite app, do not add `'use client'`.
Where they exist:

- A file needs `'use client'` for state, Effects, event handlers or browser APIs. Everything it imports joins
  the client bundle, so mark the smallest interactive part.
- Props passed from server to client must be serializable. Pass server content through `children`.
- Start independent requests together with `Promise.all`. Put slow parts behind `<Suspense>`.

```tsx
// tabs.tsx
'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';

const TabsContext = createContext<{ active: string; select: (id: string) => void } | null>(null);

export function Tabs({ initial, children }: { initial: string; children: ReactNode }) {
  const [active, select] = useState(initial);
  return <TabsContext value={{ active, select }}>{children}</TabsContext>; // React 18: TabsContext.Provider
}

export function useTabs() {
  const context = useContext(TabsContext);
  if (!context) throw new Error('useTabs must be used inside Tabs');
  return context;
}
```

## 4. Components and style

- Use a tested primitive for dialogs, menus, comboboxes and tabs: the project's own, Radix, Base UI,
  React Aria or Headless UI. [Dropdown layer](../build/dropdown-layer.md) covers the visual part.
- shadcn/ui is source code in the project. Read `components.json` and the local files, and apply the project's
  tokens instead of shipping the defaults.
- Stay with the installed icon set. Use one stroke weight.
- Full-height sections use `min-h-dvh` or `min-h-[100dvh]`. `h-screen` hides content under mobile browser bars.
- Give list items a stable key from the data.

## 5. Speed

- With React Compiler on, do not add `memo`, `useMemo` or `useCallback` by habit. Without it, add them after the
  Profiler shows a repeated expensive render. Keep existing ones unless you measure their removal.
- Load rare, heavy parts with `lazy(() => import('./Chart'))`. Prefer `fetch` and `Intl` to a new package.
- Budgets are in [performance budget](../build/performance-budget.md).

## 6. Verify

Run the project's type check, lint, tests and production build. Test what the user can do:

```tsx
test('saves the name', async () => {
  const onSave = vi.fn();
  render(<NameForm onSave={onSave} />);
  await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Ada');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onSave).toHaveBeenCalledWith('Ada');
});
```

Then open the page. The console shows no hydration, key or `act` warning.
