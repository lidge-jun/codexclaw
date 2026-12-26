---
name: cxc-dev-design
description: "Use for UI design and frontend work: direction, UX states, copy, code, audits. Triggers: make it look good, redesign, landing, CSS, responsive, React, Tailwind, onboarding, empty state, logo, anti-slop, 디자인, 깔끔하게, 모던하게, 프론트엔드, UI 작업, 반응형, 카피."
metadata:
  last-verified: "2026-12-26"
  short-description: "One design skill: direction, copy, build and audit for anti-slop, accessible UI."
---

# Design and build interfaces

The brief wins, then the existing design system, then this skill. Never invent a fact, number,
customer, quote or logo. Not for documents and diagrams (`dev-visualizer`) or server code
(`dev-backend`).

## 1. Settle the scope

| Request | Keep | Do |
|---|---|---|
| Fix | Everything except the defect | Change it, render the state, stop |
| Refine | Structure, copy, brand, component library | Name the three weakest points on a capture, fix those |
| Redesign | Facts, URLs, brand assets, working features | Direction, build, look |
| New | The brief | Direction, build, look |

If "make it better" could mean refine or redesign, refine and say so.

Then name the surface, because it decides what good means:

- **Persuade** (landing, brand, campaign): one idea remembered, one action taken. The first view says
  what it is and offers the action before any demo, list or table. Set the headline far above body
  size, because a page of small, even text reads like documentation.
- **Operate** (app, dashboard, admin, tool): the next task is faster. Open on the working screen,
  with no hero. Read [app screens](references/build/app-screens.md).
- **Read** (docs, article, public service): the answer is found and understood.

## 2. Collect real material

List the facts, product screens, photos, logos, fonts and tokens you actually have. Look in the
repository first. Ask once for what is missing and would change the page. If nobody answers, design
without it. Mark a gap in the report. Do not disguise it on the page.

## 3. Choose a direction

For Redesign and New. Read [finding a direction](references/direction/direction-process.md) and, for
visible words, [copy](references/copy/copy-process.md). Before any code you have:

- one scene or fact that is true of this product and not of its competitors
- a structure that comes from it and differs from the layout you would build by habit
- **one memorable element**, which gets the boldness. Everything around it stays quiet
- a job for type and one meaning for color

An adjective such as "clean" or "모던하게" is not a direction. Do not turn it into a preset look.

## 4. Build

- Build the whole page with real content before polishing any part. Use the project's stack,
  components and tokens. Detect installed versions before using version-specific APIs.
- Hierarchy comes from size, space and one weight step. Remove a label, subtitle or box that
  explains what the layout already shows. Accessible names stay.
- Sections are bands with an inner width. Cards are for repeated items. Never nest cards.
- Controls are neutral unless the direction gives color a meaning there. Hue belongs to data,
  state, focus and links.
- Show the real thing: a product state, a photograph, a chart of real data. A gradient, an icon
  tile or a fake window does not replace it.
- Every state exists: loading, empty with the next action, error with a way out, success, disabled.
- Semantic HTML, keyboard operation, visible focus, 4.5:1 text contrast, 44 px touch targets,
  reduced motion. Content is visible without JavaScript effects.
- Korean text: `word-break: keep-all`, a Hangul font you tested, no negative tracking in body text.

## 5. Look, then fix

Render at 1440 and 390 px wide in the browser your host provides and open every image yourself. Start
no other browser on the user's machine unless they agree. Exercise the main action and the menu.

1. First view: what is this, and what can I do? Is the memorable element there?
2. Could another product use this page after changing its name and colors? Then the structure is
   wrong. Return to step 3 before polishing.
3. What is broken, clipped, unreadable or untrue?

Fix the three most important problems and render again. For Redesign and New, let an agent that did
not build it answer first, from the brief and the captures only. Do two rounds, at most four. Then
compare the page with [signs of generated design](references/build/anti-slop.md) once.

## 6. Check

```sh
node <this skill>/scripts/check.mjs <page.html | url> --facts <brief.md>
```

It starts no browser. `--render` adds an installed Chrome, for CI or a host without a browser.
Fix every FAIL. Fix a WARN or give its reason. A check that did not run is reported as not run,
never as passed. The report names the direction, the open gaps and what was not checked.

## Read when it applies

| Condition | Reference |
|---|---|
| Korean interface or copy | [Korean UI](references/build/korea-2026.md), [microcopy](references/build/ux-writing-ko.md) |
| Motion or scroll effects | [Motion](references/build/motion.md), [scroll](references/build/scroll-interaction.md) |
| Images, logos, icons, generated assets | [Assets](references/build/asset-requirements.md) |
| Public page | [Search and AI visibility](references/build/seo-baseline.md) |
| Framework or native app | [Stack index](references/stack-index.md) |
| Audit of an existing UI | [Audit loop](references/build/visual-audit-loop.md) |
| Anything else: forms, nav, color, type, onboarding, AI chat, accessibility | [Topic index](references/index.md) |
