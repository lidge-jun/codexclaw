# App screens

Dashboards, admin, CRM, consoles, settings, lists, details, forms. The product's own design system
wins over every number here. Reuse its patterns.

## Structure

- Start from the job in working order: what the person looks for, decides, does. The main object of
  that job (table, queue, canvas, map) gets the first viewport, in the layout such tools share.
- Navigation: a sidebar for dense desktop work, tabs for a few sections, a bottom bar on phones, a
  stepper only for a real sequence (UX-IA-01).
- One primary action per screen. Before adding an option, step or field, try a good default, then
  removing it, then hiding it behind "more" (UX-LAZY-01). Never hide destructive actions, consent,
  payment or accessibility controls.
- Cut a module that repeats another, shows only zeros or reports what nobody can act on.

## What is urgent

At 1440 x 900 and at 390 px one glance says what needs attention.

- **One item comes first**, the one that gets worst by waiting. It stands at the head of the work,
  larger than a row, and says what is wrong, what it affects, how long it has waited and the one
  action. If nothing is urgent, one plain line says so.
- **Three levels at most**, each with its own word and strength: a filled label for act now, an
  outlined one for soon, plain text for later. Normal gets no badge. State never depends on color alone.
- Sort by level, then by waiting time, with a count per level. Mark the label and leave the row plain,
  so that ten urgent rows can still be read.
- An item someone took says who and since when, and leaves the first place.
- Old or missing data is grey, with the time of the last reading. It never looks normal.

Ask of the finished screen, as craft and not as a limit:

1. Does the largest text say what needs attention?
2. Is one item lifted, with its reason and its action?
3. Is filled color kept for the most severe state?
4. Does one type size hold most of the text?

## Density (FE-DENSITY-01, DEFAULT)

| Property | Value |
|---|---|
| Body and table text | 13-14 px, labels 12 px, tabular figures |
| Rows | 32-40 px, one line. 48 px and more only for two lines |
| Cell padding | 6-10 px vertical, 12-16 px horizontal |
| Panels | 12-16 px padding and gutters, 4-8 px radius. Prefer one surface split by hairlines |
| Titles | Page 18-20 px, section 13-14 px, both at weight 600 |
| Key figures | 20-24 px in one row. What needs attention may be larger |

Colors are achromatic or cool grays with neutral controls and one meaning per color. Red is act now.

Boards (FE-BENTO-APP-01, DEFAULT): two or three cell sizes on one grid, height set by content.

## On a phone

The urgent item and the work list fill the first screen. Filters, maps and totals take one row or
open on request. An item opens as a full screen with a way back and holds what side panels showed.
Targets grow to 44 px.

## States (UX-STATE-01)

- Loading: a skeleton in the final shape. A pending button takes no second submit.
- Empty: no results differs from nothing yet.
- Error: beside the field in a form, with the input kept.
- No permission: hidden or explained.
- Confirm a destructive action, or better, offer undo.
- A detail view has its own URL. Filters and sort survive reload and back.

Check the main flow with real or seeded data, a failing submit and the keyboard. At 390 px open one
item, act on it and go back.
