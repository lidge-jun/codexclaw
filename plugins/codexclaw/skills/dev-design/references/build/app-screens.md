# App screens

Dashboards, admin, CRM, consoles, settings, lists, details, forms. The product's own design system
wins over every number here. Reuse its table, form and data-fetching patterns.

## Structure

- Start from the job in working order: what the person looks for, decides, does. The main object of
  that job (table, queue, canvas, map) gets the first viewport. At 1440 x 900 the screen answers
  "what needs me now?".
- Navigation: a sidebar with a command menu for dense desktop work, tabs for a few sections, a
  bottom bar on phones, a stepper only for a real sequence (UX-IA-01).
- One primary action per screen. Before adding an option, step or field, try a good default, then
  removing it, then letting the system decide, then hiding it behind "more" (UX-LAZY-01). Never hide
  destructive actions, consent, payment or accessibility controls behind a default. Expert tools
  save motions, so do not turn their controls into a wizard.
- Every module earns its place. Cut one that repeats the sidebar, shows only zeros or reports health
  nobody can act on.

## Density (FE-DENSITY-01, DEFAULT)

Measured on Cloudflare, Vercel, GitHub, OpenAI and Anthropic consoles in November 2026.

| Property | Value |
|---|---|
| Body and table text | 13-14 px, labels 12 px, tabular figures |
| Rows | 32-40 px, one line. 48 px and more only for two lines |
| Cell padding | 6-10 px vertical, 12-16 px horizontal |
| Panels | 12-16 px padding and gutters, 4-8 px radius. Prefer one surface split by hairlines |
| Page title | 18-20 px at weight 600, section titles 13-14 px at 600 |
| Key figures | 20-24 px in one row split by hairlines, not separate cards |

On touch screens targets grow to 44 px and secondary columns move into the detail view.

## On a phone

The work list fills the first screen. Filters, maps and totals take one row or open on request.
Selecting an item opens its detail as a full screen with a way back. A side panel that has no room
must not vanish. Labels on a shared axis or strip need a version for 390 px, where they collide first.

## Boards made of modules (FE-BENTO-APP-01, DEFAULT)

Two or three fixed cell sizes on one grid. Content sets the height, columns end together, no module
stretches to fill a gap. One container level.

## Color

Achromatic or cool grays. Red means one thing: act now. Stale or unknown is grey with words. State
never depends on color alone.

## States (UX-STATE-01)

| State | List or view | Form or action |
|---|---|---|
| Loading | Skeleton in the final shape. A spinner for a short unknown wait. No fake progress | Pending button, no double submit |
| Empty | Why it is empty and the next action. No results differs from nothing yet | |
| Error | What failed, retry, a way out | Beside the field, plus a summary. Input stays |
| No permission | Hidden or explained, as the product does elsewhere | Disabled with the reason |
| Success | Data in stable order | Confirmation, then the refreshed view |

- Client validation helps the user. The server decides.
- Confirm a destructive action, or better, offer undo. Optimistic updates only where the project
  already uses them.
- A detail view has its own URL. Filters and sort survive reload and back.
- Every input has a label, the form works by keyboard, errors are announced.

More: [onboarding and other states](../direction/ux-states.md), [forms](../direction/form-patterns.md),
[menus and pickers](dropdown-layer.md), [responsive navigation](../direction/responsive-nav.md),
[agents that act for the user](../direction/agent-action-ux.md).

## Check

Exercise the main flow with real or seeded data, one failing submit and the keyboard. At 390 px select
one item, read its detail, act on it and go back.
