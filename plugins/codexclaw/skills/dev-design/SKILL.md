---
name: cxc-dev-design
description: "Use for UI design and frontend work: direction, UX states, copy, code, audits. Triggers: make it look good, redesign, landing, CSS, responsive, React, Tailwind, onboarding, empty state, logo, anti-slop, 디자인, 깔끔하게, 모던하게, 프론트엔드, UI 작업, 반응형, 카피."
metadata:
  last-verified: "2026-12-26"
  short-description: "Direction, copy, build and audit for accessible UI."
---

# Design and build interfaces

The brief wins, then the existing design system, then this skill. Never invent a fact, number,
customer, quote or logo.

Rules here say how well something is done and are never a reason to choose the easier thing. A
reason comes from the brief, the idea or the person, never from effort, time or a missing tool. When
a means fails, try another, then show the person the best version and what is missing.

**Before you design, read this file and what steps 1 and 2 name.** The others wait until a step
names them or a page exists.

## 1. Settle the scope

| Request | Keep | Do |
|---|---|---|
| Fix | Everything except the defect | Change it, render the state, stop |
| Refine | Structure, copy, brand, component library | Name the three weakest points on a capture, idea and composition included, fix those |
| Redesign | Facts, URLs, brand assets, working features | Steps 2 to 5 |
| New | The brief | Steps 2 to 5 |

If "make it better" could mean either, ask the person. If nobody is there, refine and say so.

Then name the surface:

- **Persuade** (landing, brand, campaign and every other public page that offers something, also one
  with an interactive object): the visitor wants it and acts. Read
  [finding a direction](references/direction/direction-process.md).
- **Operate** (app, dashboard, admin): people return to do repeated work, and the next task is
  faster. The pattern of use is familiar and the screen is designed. Read
  [app screens](references/build/app-screens.md) and its four questions.
- **Read** (docs, article, public service): the answer is found at once and reading is a pleasure.

## 2. Collect real material

List the facts, product screens, photos, logos, fonts and tokens you have, from the repository
first. Ask once for what is missing and would change the page. Without an answer, go on and report
the gap. If the brief means an existing company or product, read its own public material first,
prefer its own words and keep the source of each sentence. Never take the identity or figures of a
company that only has a similar name.

For New and Redesign, do the [trade survey](references/direction/trade-survey.md).

A made picture is never a customer, a result or a real product screen, in its caption either.

## 3. Build the whole page

Build it with real content before polishing any part. Use the project's stack, components and
tokens.

- **Floor, always holds**: WCAG 2.2 AA (keyboard, visible focus, 4.5:1 text contrast). True content.
  Use on a phone. Reduced motion, and content visible without JavaScript effects. Working states:
  loading, empty with the next action, error with a way out, success, disabled. The headline before
  the action, on screen and in the document.
- **Craft, holds unless the direction gives a reason**: hierarchy by size, space and weight. Plain
  contrast of scale, grouping, alignment, legible type. One main event in the first view and an
  action found at once. 44 px touch targets. No label or box that repeats what the layout shows.
  Korean text in a tested Hangul font with `word-break: keep-all`. When the idea calls for a
  material, work it out completely. Every part shares one light, one scale of detail and one tone,
  the words included.
- **Direction, always open**: composition, color, type, image, material, density, alignment axis,
  rhythm.

## 4. Look, then fix

Render at 1440 and 390 px in the browser your host provides and open every image yourself. Start no
other browser on the user's machine unless they agree. Exercise the main action and the menu.

1. Beside the version before it, or the opening you did not choose: which one would you choose,
   and what attracts you?
2. What is this, and what can I do?
3. Could another product use the words and the main event unchanged? Then make those specific.
4. What is broken, clipped, unreadable or untrue?

For Redesign and New, let an agent that did not build it answer first. It finds defects and says
what it sees, and its preference does not decide. Fix the most important problems and render again,
until no defect of the floor and no failed main event is left. After four rounds show the person
what remains and do not call it finished. Then read the
[defects and worn-out devices](references/build/anti-slop.md) once.

## 5. Check

```sh
node <this skill>/scripts/check.mjs <page.html | url> --facts <brief.md>
```

Add `--app` for a working screen. Fix every FAIL, and a WARN unless there is a reason for it.
Compare the brief with the result item by item. The report names the direction, every part left out,
the gaps and every check that did not run.

## When the page exists

| Condition | Reference |
|---|---|
| A second screen, a whole product, `DESIGN.md` | [Carry the direction on](references/direction/carry-direction.md) |
| The rest of the words | [Copy](references/copy/copy-process.md) |
| Korean interface or copy | [Korean UI](references/build/korea-2026.md) |
| Accessibility, search engines, forms, motion, assets, audits and the rest | [Topic index](references/index.md) |
| A framework or a native app | [Stack index](references/stack-index.md) |
