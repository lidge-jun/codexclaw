# Dropdown layer

Owner of how menus, selects, comboboxes and pickers look, and of what they cover. ARIA and keys are in
[a11y patterns](a11y-patterns.md), material in [liquid glass](liquid-glass.md), the sheet on a phone in
[mobile web](mobile-ux.md). For position and opening use native popover, anchor positioning and customizable select as
in FE-PLATFORM-2026-01 ([platform 2026](platform-2026.md)).

## One skin (FE-DROPDOWN-LAYER-01, DEFAULT)

A project with its own design uses one skin for navigation menus, filters, form selects, comboboxes, search
suggestions, date pickers and pickers on the phone.

- A nearly opaque, solid ground without blur (`FE-LIQUID-STATE-01` in liquid glass), also when the bar is transparent.
- Panel radius from the project's scale, usually 12-20px. One kind of shadow, never several nested ones.
- Type in the size of the product, no display type.
- Opacity and a small movement, 120-180 ms.
- Hover, active, selected and focused items use a fill, no outline at rest, as in `FE-PILL-NEST-01`.

A design system in the project (MUI, Carbon, Fluent, Ant Design, Chakra, Mantine, Polaris) wins: theme its menus and
pickers, do not rebuild them ([platform rules](platform-runtime.md#12-frontend-platform-rules)).

## The skin is not the behavior

Take the behavior from a proven part for each pattern: Radix, React Aria, Base UI or what the repository has. Do not
write focus handling, typeahead, roving tabindex, Escape or closing by an outside click yourself for production.

| Surface | Part | Keep |
|---|---|---|
| Navigation menu | Menu | A way by tap where hover opens it |
| Filter | Menu, listbox or popover | Clear checkbox and radio states, dense rows |
| Form select | Select or listbox | Label, help, error, disabled and read-only state, autofill, name and value, submission |
| Combobox, search | Combobox | Suggestions, loading, empty and selected in the same item style |
| Date picker | Calendar | Its own fill for the selected day and a focus ring |
| Picker on a phone | Sheet, drawer or native picker | Focus, closing, scroll lock. The sheet scrolls, not a list inside it |

## Tokens (STYLE_SAMPLE)

```css
:root {
  --dropdown-surface: rgb(255 255 255 / 0.96);
  --dropdown-border: rgb(17 24 39 / 0.08);
  --dropdown-radius: 16px;
  --dropdown-shadow: 0 18px 48px rgb(15 23 42 / 0.16);
  --dropdown-hover: rgb(15 23 42 / 0.06);
  --dropdown-active: rgb(15 23 42 / 0.10);
  --dropdown-focus: rgb(37 99 235 / 0.22);
  --dropdown-motion: 140ms ease;
}
.dropdown-item { border: 0; border-radius: 8px; background: transparent; transition: background-color var(--dropdown-motion); }
.dropdown-item:hover, .dropdown-item[data-highlighted] { background: var(--dropdown-hover); }
.dropdown-item[aria-selected="true"], .dropdown-item[data-state="checked"] { background: var(--dropdown-active); }
.dropdown-item:focus-visible { outline: 2px solid var(--dropdown-focus); outline-offset: 2px; }
```

## Check

- Keys: tab in and out, arrows, typing, Escape, focus back on the trigger, a select that submits its value.
- The panel over the busiest ground: contrast of text, item states and focus.
- On a phone: the way by tap, scroll lock, safe area, reduced motion.
