# Platform and runtime rules

Open the section you need. Section numbers are link targets.

## 6. Connections

Speed limits are in [performance budget](performance-budget.md), motion rules in [motion](motion.md).
Share one polling loop, SSE stream or WebSocket between components, and close it when the last user unmounts.
Over HTTP/1.1 a browser opens at most 6 connections per host, so one SSE stream per component blocks the page.

## 7. Accessibility Baseline

- Semantic elements first: `<button>`, `<a href>`, `<nav>`, `<main>`, `<label>`.
- Every action works by keyboard. Focus is visible and is not hidden behind sticky bars, sheets or overlays.
- Text contrast is 4.5:1, or 3:1 for large text. Control boundaries and states reach 3:1.
- Meaning never depends on color alone. Icon-only buttons have an accessible name.
- Loading, status and streaming updates reach screen readers through a live region. Charts have a text
  alternative.
- A skip link or landmarks bypass repeated navigation.
- Pointer targets are 24 by 24 CSS px or spaced (WCAG 2.5.8). This skill uses 44 by 44 for touch.
- Long Korean labels fit without clipping.

Before saying that a page conforms, follow [WCAG 2.2 AA](wcag22-aa.md). Widget patterns are in
[a11y patterns](a11y-patterns.md).

### A11y polish (FE-A11Y-POLISH-01)

- A main button's label fits on one line at the target widths. Otherwise shorten it or change the layout.
- Inputs have a visible boundary by default and in focus, error and disabled states.
- Two buttons on one screen with the same intent are merged, or their labels name the different outcomes.
- Button contrast is measured on the rendered page.

## 8. React, Forms, and Accessibility

React rules are in [react](../stacks/react.md), form behavior in [form patterns](../direction/form-patterns.md).
Follow the project's form and schema library. Connect each field error with `aria-describedby` and
`aria-invalid`, and move focus to the first invalid field after a failed submit.

## 12. Frontend Platform Rules

- Detect the installed framework and its version before changing configuration: [stack index](../stack-index.md).
- **Design system detection, before creating a token or component:** read `package.json`, `components.json`, theme
  and token files, and existing components. What exists wins.
- Prefer CSS to observers and scripts: container queries, `:has()`, nesting, subgrid, `dvh` and `svh`.
- Never cache user or session data without the user in the key.
- An AI interface shows real states only. Never fake streaming, citations or tool calls.

### State Classification

| State | Owner | Tool |
|---|---|---|
| Local interface | Nearest component | `useState`, `useReducer` |
| Derived | The render | An expression |
| Form draft | The form | Native form or the project's form library |
| Server data | Server or query cache | Server Component, TanStack Query, SWR |
| Shareable view | URL | Path and search params |
| Global interface | External store | The project's store |
| Optimistic change | The mutation | `useOptimistic` or the query library, with rollback |
| AI stream | The conversation | Append-only messages plus stream status |

Do not copy derived state through an Effect or server data into a global store.

## 13. Error Boundaries

Handle an error at the smallest level that can recover:

1. Field: message next to the input.
2. Form: summary at the top.
3. Section: an error boundary with a retry button, so the rest of the page keeps working.
4. Route: the framework's error page.
5. App: a last boundary at the root.

Boundaries catch errors thrown while rendering. Catch errors from event handlers and async code where they
happen. Send them to monitoring, and never show a stack trace to users.
