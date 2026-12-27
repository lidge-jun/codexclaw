# Carrying a direction through a product (UX-CARRY-01, DEFAULT)

Read when a second screen, a whole product or a `DESIGN.md` is asked for. A project that has a
`DESIGN.md` or a design system keeps it: follow it, extend it and skip what it already decides. The
floor and craft of the main file hold on every screen. No look is given here.

Within one product the direction carries over from screen to screen. A separate project or campaign
starts from another source.

## 1. Refine the chosen screen

Remove what does not serve its idea. Then reduce it to a few decisions that repeat, each with its
reason: faces and scale, color roles, shape, spacing, treatment of pictures, voice, motion. A
decision without a reason in the idea is decoration.

## 2. Prove it on unlike screens

Before fixing values, build two or three screens with different jobs and real content, for example
the first screen, a dense list or form, and an empty or error state. If the direction works only on
the first screen, change the direction. Then extract tokens and components from what really repeats.

## 3. Record it

Write `DESIGN.md` in the project root. The section names and their order follow the [DESIGN.md
format](https://github.com/google-labs-code/design.md) (version alpha, read 2026-12-26). Leave out a
section that has nothing to say, never use a heading twice, and keep `Across screens`, which the
format does not define, at the end. Say why before how much: a specific reference and a reason tell
the next person more than adjectives and exact values.

````markdown
---
version: alpha
name: <product>
---
## Overview
<The idea in one or two sentences. Its source. Who it is for. What it rules out.>

## Colors
<Each color, where it comes from, its role, and where it is not used.>

```yaml
colors:
  primary: "<value>"
```

## Typography
<What each face has to do, and why this one.>

## Layout
## Elevation & Depth
## Shapes
## Motion
## Voice & Content Strategy
## Components
<Only what repeats on real screens, with its states, or a link such as `@components/button.html`.>

## Do's and Don'ts

## Across screens
- **Constant on every screen**: <the few things that make it one product>
- **Changes with the job**: <density, composition, strength, what is shown first>
- **Rare**: <where a strong moment may appear, and why it stays rare>
````

Link the survey notes with their date from `Overview`, so that the next screen does not repeat them.
Refresh them when they are old or the trade changes. Every value sits below its reason in a `yaml`
block of its section (`colors`, `typography`, `rounded`, `spacing`, `motion`, `components`), each
key once in the file. If the code already holds the tokens, link to them and do not copy them. Names
for CSS tokens are in [design system bootstrap](design-system-bootstrap.md).

## 4. Carry it to each further screen

1. Start from the job of the screen and its real content.
2. Choose the usual interaction pattern for that job, from the table below.
3. Apply the constants.
4. Decide one main event and how strong the screen should be. A screen used all day is quiet. A first
   visit or a completed task can be stronger. For quiet screens ask the four questions in
   [app screens](../build/app-screens.md).

Variety comes from content, density, composition and strength. One way is to keep the frame or the
material and let one thing change with the content, such as its state, amount or position: a poster
frame in which only the number of names grows. A new color or a new component style needs a new
meaning, and then it goes into the record.

| Pattern | Must stay recognizable | Where character can show | Details |
|---|---|---|---|
| Sign-up | Labeled fields, one action, what happens next | The sentence that says why, the first thing after it | [forms](form-patterns.md) |
| Search | The field, the query kept, count and filters | How a result shows the thing itself | [forms](form-patterns.md) |
| List | Order, columns, selection, place of the status | Which data a row shows and how it is set | [app screens](../build/app-screens.md) |
| Detail | Title, state, main action, way back | How the key figure or picture is shown | [app screens](../build/app-screens.md) |
| Form | Labels, errors beside the field, one submit | Help text, grouping, confirmation | [forms](form-patterns.md) |
| Settings | Groups, current value, whether it is saved | Wording of consequences, a preview of the choice | [states](ux-states.md) |
| Checkout | Total, conditions, steps, way back | The summary of what is bought, the confirmation | [forms](form-patterns.md) |
| Empty | Why it is empty and the next action | Picture, sentence, sample content | [states](ux-states.md) |
| Loading | The final shape, a stable layout | What a long wait truthfully reports | [states](ux-states.md) |
| Error | What failed, the input kept, a way out | Tone of the sentence, never less clarity | [states](ux-states.md) |

## 5. Check the screens side by side

Render them next to each other at 1440 and 390 px and look for four failures.

- **They do not belong together.** Hide the logo and the name. Do they still look like one product? If
  not, a constant is missing or is not applied. Look at the forgotten screens too, such as 404, error
  and empty, for faces and pictures that are not in the record.
- **They are all the same.** Remove words and colors. Can someone tell from the layout what each
  screen is for? If not, return to step 4.
- **They are all loud.** Strong screens do not follow each other without a pause.
- **They are all quiet.** Can the idea of the first screen still be found on the others? If not, a
  screen that may be stronger has to carry it.

When a good screen breaks the record for a sound reason, correct the record and say what changed.
