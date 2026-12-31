---
name: cxc-dev-design
description: "Visible UI design, copy and audits. Triggers: make it look good, redesign, landing, CSS, responsive, visible React UI, Tailwind, onboarding, empty state, logo, anti-slop, 디자인, 깔끔하게, 모던하게, 프론트엔드, UI 작업, 반응형, 카피."
metadata:
  last-verified: "2026-12-31"
  short-description: "Direction, copy, build and audit for accessible UI."
---

# Design interfaces

Priority: brief, design system, skill. Never invent facts, customers, quotes or logos.

Rules here are never a reason to choose the easier thing or to leave something out. A reason comes from the brief, the idea or the person, never from effort, time
or a missing tool. When a means fails, try another, then show the best version as unfinished.

## 1. Settle the scope

| Request | Keep | Do |
|---|---|---|
| Fix | Everything except the defect | Change it, render the state, stop |
| Refine | Unaffected parts | Mark issues on a capture and fix them, then steps 4 and 5 |
| Redesign | Facts, URLs, brand assets, working features | Steps 2 to 5 |
| New | The brief | Steps 2 to 5 |

If "make it better" could mean either, ask the person. If nobody is there, refine and say so.

Then name the surface:

- **Persuade** (landing, brand, campaign and every other public page that offers something, also one
  with an interactive object): the visitor wants it and acts. Read
  [finding a direction](references/direction/direction-process.md) and
  [the first screen](references/direction/opening.md).
- **Operate** (app, dashboard, admin): people return to do repeated work, and the next task is
  faster. Read [app screens](references/build/app-screens.md). If people type, search, chat, open sheets or grant
  permission in it, also read [interaction craft](references/build/interaction-craft.md), for a fix too.
- **Read** (docs, article, public information): the answer is found at once and reads well.

## 2. Collect real material

Check repo assets. Ask once for missing facts. Report assumptions and gaps. For a brand, read its own public material first, prefer its own words and keep the source of each sentence. Never take the
identity or figures of a company that only has a similar name.

For New and Redesign, do the [trade survey](references/direction/trade-survey.md).

A made picture never passes as a real customer, result or product screen.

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

## 4. Look, then finish

Render at 1440 and 390 px in the browser your host provides. An unseen page is unfinished. Start no
other browser unless the user agrees. Exercise the main action and the menu.

1. What is this, and what can I do? Could another product use the words and the main event unchanged?
   Then make those specific.
2. For Persuade hero motion only: Does one thing go on and really change, or do pictures only get larger, shift or fade? Then make
   the change itself, with any tool.
3. What is broken, clipped, unreadable or untrue?

Operate: test tasks and recovery, and run the tests of [interaction craft](references/build/interaction-craft.md) by tapping and typing. Report each as passed, failed, not run or not applicable. Scroll review below only for Persuade heroes.

**Then finish it.** Put captures of the whole scroll on one sheet with `scripts/scroll-sheet.mjs`.
Cover the opening: would every other scene stand as a finished screen, and can you tell them apart
at thumbnail size? Open each scene, each moment between two and the end at double size. Write down
what looks [unfinished](references/build/anti-slop.md), repair it and make the sheet again. Less,
worked out, beats more, half done. The report shows the list and the last sheet.

For Redesign and New, an agent that neither built nor coordinated it does the same, without your reasoning. It finds
defects, and its preference does not decide. Go on until no defect of the floor and nothing
unfinished is left. After four rounds show the person what remains and do not call it finished.

## 5. Check

```sh
node <this skill>/scripts/check.mjs <page.html | url> --facts <brief.md>
```

Add `--app` for a working screen. Fix every FAIL and WARN. Only such an agent or the person
may clear a WARN, at double size where it is visual. Otherwise rebuild it by other means or report it.
Compare the brief with the result item by item. The report names the direction, every part left out,
the gaps and the checks not run.

## When the page exists

| Condition | Reference |
|---|---|
| A second screen, a whole product, `DESIGN.md` | [Carry the direction on](references/direction/carry-direction.md) |
| Korean interface or copy | [Korean UI](references/build/korea-2026.md) |
| Everything else | [Topic index](references/index.md) |
