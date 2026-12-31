# Mobile web

For every page that people open on a phone. How a field, a sheet or search behaves in use is in
[interaction craft](interaction-craft.md), breakpoints and safe areas in [responsive viewport](responsive-viewport.md).

## Reach and targets

- One hand reaches the lower part of the screen easily and the top badly. The main action stands low or sticks to
  the bottom. Secondary actions go to the top or into a menu.
- Destructive actions ask first and stay away from the resting thumb.
- Targets are 44 x 44 px or more with their padding, better 48, with 8 px or more between them.
- A floating button stands at the lower right, 56 px large, 16 px from the edges.
- There is no hover. Whatever appears on hover needs a way by tap.

## Sticky action on a public page longer than two screens

Show it under 768 px once the action of the opening has left the screen (`IntersectionObserver`), never both at once.
Give it a ground that stays readable over the content and `env(safe-area-inset-bottom)` below.

## Recompose, do not only stack

- One heading, one paragraph of up to 60 words and one picture or action per screen. Proof stands next to its claim.
- Comparison side by side becomes tabs. A table becomes a list or scrolls inside its own box. Footer columns become
  an accordion. A gallery or a long list of cards scrolls sideways with snap points.
- The opening has about 390 x 600 px. The chosen opening decides composition and type size. Message and main action
  are visible without scrolling, nothing is clipped or crushed, and the relation of words and main event holds.
  Badges, taglines and scroll cues do not take its place.

## Bottom sheet

For more than a button can hold and less than a page. Selects and pickers use the skin of
[dropdown-layer](dropdown-layer.md) FE-DROPDOWN-LAYER-01.

- At most 70vh, so that the page behind stays visible. If the content needs scrolling inside scrolling, use a page.
- A handle at the top, and three ways to close: a tap outside, a swipe down, a visible button.
- `overscroll-behavior: contain`, so that the page behind does not scroll.
- Title and buttons come from the one header that all sheets share
  ([interaction craft](interaction-craft.md#5-one-header-for-all-sheets-ux-sheet-header-01-default)).

## Forms

- One field per row, the label above it, the error below it, never in a toast.
- `inputmode`: `tel`, `numeric` for codes, `email`, `url`. Short code fields move on by themselves.
- The submit button has the full width and sticks to the bottom of a long form. It and the active field stay above
  the keyboard.

## Pictures

Prepare a portrait crop (4:5 or 3:4) for the phone and a landscape one (16:9 or 3:2) for the desktop. Products work
in 1:1. Set the point that must stay visible with `object-position`. Video gets a portrait version or a checked crop.
