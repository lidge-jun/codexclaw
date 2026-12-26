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

Rules here say how well something is done and are never a reason to choose the easier thing or to
leave something out. A reason comes from the brief, the idea or the person, never from effort, time
or a missing tool. When a means fails, try another, then show the best version and the gap.

**Before you design, read this file and what steps 1 and 2 name.**

## 1. Settle the scope

| Request | Keep | Do |
|---|---|---|
| Fix | Everything except the defect | Change it, render the state, stop |
| Refine | Everything outside the three points | Name the three weakest points on a capture, idea and composition included, fix those, then steps 4 and 5 |
| Redesign | Facts, URLs, brand assets, working features | Steps 2 to 5 |
| New | The brief | Steps 2 to 5 |

If "make it better" could mean either, ask the person. If nobody is there, refine and say so.

Then name the surface:

- **Persuade** (landing, brand, campaign and every other public page that offers something, also one
  with an interactive object): the visitor wants it and acts. Read
  [finding a direction](references/direction/direction-process.md) and
  [the first screen](references/direction/opening.md).
- **Operate** (app, dashboard, admin): people return to do repeated work, and the next task is
  faster. Read [app screens](references/build/app-screens.md).
- **Read** (docs, article, public information): the answer is found at once and reads well.

## 2. Collect real material

List the facts, screens, photos, logos, fonts and tokens you have, from the repository first. Ask
once for what is missing and would change the page. Without an answer, go on with a working name,
leave unknown facts out and report both. If the brief means an existing company or product, read its
own public material first, prefer its own words and keep the source of each sentence. Never take the
identity or figures of a company that only has a similar name.

For New and Redesign, do the [trade survey](references/direction/trade-survey.md).

A made picture may show how the offer works. It never passes as a real customer, result or product
screen.

## 3. Build the whole page

For Persuade, first carry out the direction file. Then build with real content before you polish.
Use the project's [stack](references/stack-index.md), components and tokens.

- **Floor, always holds**: WCAG 2.2 AA (keyboard, visible focus, 4.5:1 text contrast). True content.
  Use on a phone. Reduced motion. Content visible without JavaScript. Working states: loading, empty
  with the next action, error with a way out, success, disabled. The headline before the action, on
  screen and in the document.
- **Craft, holds unless the direction gives a reason**: hierarchy by size, space and weight, plain
  grouping and alignment, legible type. One main event, seen first, and an action found at once. No
  text over other text. 44 px touch targets. No label or box that repeats what the layout shows.
  Korean text in a tested Hangul font with `word-break: keep-all`. A material or made object is
  worked out completely or taken in by its surroundings: one light, one scale of detail and one
  tone, the words included.
- **Direction, always open**: composition, color, type, image, material, density, alignment axis,
  rhythm.

## 4. Look, then fix

Render at 1440 and 390 px in the browser your host provides and open every image yourself. Start no
other browser unless the user agrees. Exercise the main action and the menu.

1. Beside the version before it, or the opening you did not choose: which one would you choose, and
   what attracts you?
2. What is this, and what can I do?
3. Could another product use the words and the main event unchanged? Then make those specific.
4. Scroll through it. Does one thing go on and really change, or do pictures only get larger, shift
   or fade? Then make the change itself, with any tool.
5. What is broken, clipped, unreadable or untrue?

For Redesign and New, let an agent that did not build it answer first. It finds defects and says
what it sees, and its preference does not decide. Fix and render again, until no defect of the
floor, no failed main event and no missing change is left. After four rounds show the person what
remains and do not call it finished. Then read the
[defects and worn-out devices](references/build/anti-slop.md) once.

## 5. Check

```sh
node <this skill>/scripts/check.mjs <page.html | url> --facts <brief.md>
```

Add `--app` for a working screen. Fix every FAIL, and a WARN unless there is a reason for it.
Compare the brief with the result item by item. The report names the direction, every part left out,
the gaps and the checks not run.

## When the page exists

| Condition | Reference |
|---|---|
| A second screen, a whole product, `DESIGN.md` | [Carry the direction on](references/direction/carry-direction.md) |
| Korean interface or copy | [Korean UI](references/build/korea-2026.md) |
| Words, accessibility, search engines, forms, motion, audits and the rest | [Topic index](references/index.md) |
