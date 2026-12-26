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

**Before you design, read this file and the one that step 1 names for your surface.** Every other
reference waits until a page exists.

## 1. Settle the scope

| Request | Keep | Do |
|---|---|---|
| Fix | Everything except the defect | Change it, render the state, stop |
| Refine | Structure, copy, brand, component library | Name the three weakest points on a capture, fix those |
| Redesign | Facts, URLs, brand assets, working features | Steps 2 to 5 |
| New | The brief | Steps 2 to 5 |

If "make it better" could mean refine or redesign, refine and say so.

Then name the surface, because it decides what good means:

- **Persuade** (landing, brand, campaign, service page): the visitor wants it and acts. Build three
  first screens from three different sources and choose by looking. Read
  [finding a direction](references/direction/direction-process.md).
- **Operate** (app, dashboard, admin, tool): the next task is faster. A familiar layout, no hero.
  Read [app screens](references/build/app-screens.md).
- **Read** (docs, article, public service): the answer is found and understood. No further file.

## 2. Collect real material

List the facts, product screens, photos, logos, fonts and tokens you have. Look in the repository
first. Ask once for what is missing and would change the page. If nobody answers, design without it
and name the gap in the report, never disguise it on the page.

For a picture use the owner's, or make one with the host's image tool, or take a licensed photograph
and note its source. Never show a made picture as a customer, a result or a real product screen.

## 3. Build the whole page

Build it with real content before polishing any part. Use the project's stack, components and tokens,
in their installed versions.

- **Floor, always holds**: WCAG 2.2 AA, with full keyboard use, visible focus and 4.5:1 text contrast.
  True content. Use on a phone. Reduced motion, and content visible without JavaScript effects.
  Working states: loading, empty with the next action, error with a way out, success, disabled. The
  headline before the action, on screen and in the document.
- **Craft, holds unless the direction gives a reason**: hierarchy by size, space and weight. Plain
  contrast of scale, grouping, alignment, legible type. One main event in the first view and an action
  found at once. 44 px touch targets. No label or box that repeats what the layout shows. Korean text
  in a tested Hangul font with `word-break: keep-all` and no negative tracking in body text.
- **Direction, always open**: composition, color, type, image, material, density, alignment axis,
  rhythm. This skill prefers no look.

Working screens keep neutral controls and one meaning per color, so that state stands out.

## 4. Look, then fix

Render at 1440 and 390 px wide in the browser your host provides and open every image yourself. Start
no other browser on the user's machine unless they agree. Exercise the main action and the menu.

1. Beside the version before it, or the first screen you did not choose: which one would you choose,
   and what attracts you?
2. What is this, and what can I do?
3. Could another product use the words and the main event unchanged? Then make those specific.
4. What is broken, clipped, unreadable or untrue?

For Redesign and New, let an agent that did not build it answer first. Its preference is one opinion
and no proof of taste. Fix the three most important problems and render again. Do two rounds, at most
four. Then read the [defects and worn-out devices](references/build/anti-slop.md) once.

## 5. Check

```sh
node <this skill>/scripts/check.mjs <page.html | url> --facts <brief.md>
```

Add `--app` for a working screen. No browser starts, unless `--render` asks for an installed Chrome
(CI, or a host without a browser). Fix every FAIL. Fix a WARN or give its reason. The report names
the direction, the open gaps and what was not checked. A check that did not run never passed.

## When the page exists

| Condition | Reference |
|---|---|
| The rest of the words | [Copy](references/copy/copy-process.md) |
| Korean interface or copy | [Korean UI](references/build/korea-2026.md), [microcopy](references/build/ux-writing-ko.md) |
| Motion or scroll effects | [Motion](references/build/motion.md), [scroll](references/build/scroll-interaction.md) |
| Images, logos, icons, generated assets | [Assets](references/build/asset-requirements.md) |
| Public page | [Search and AI visibility](references/build/seo-baseline.md) |
| Audit of an existing UI | [Audit loop](references/build/visual-audit-loop.md) |
| Anything else: accessibility, forms, nav, color, type, onboarding, AI chat | [Topic index](references/index.md) |

Moving the page into a framework or a native app: [stack index](references/stack-index.md).
