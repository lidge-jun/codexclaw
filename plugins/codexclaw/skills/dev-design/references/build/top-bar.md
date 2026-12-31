# Top bar

Owner of the top bar of a site: shape, slots, scroll states and what opens from it. Opacity and blur are in
[liquid glass](liquid-glass.md). How many controls the header of an app may hold is in
[interaction craft](interaction-craft.md#6-a-header-has-a-budget-ux-header-budget-01-default).

## Where a pill is allowed (FE-TOPBAR-DOMAIN-01, STRICT)

Floating pill bars are for landing, campaign, editorial, portfolio, brand and visual product pages. Dashboards,
admin, finance, government, B2B tools, sign-in, payment, security and developer consoles keep a solid header over the
full width. A consumer app uses a pill only on promotional screens.

## Shape

A floating bar needs a calm zone in the opening. It has a maximum width, a distance to the top, safe-area handling
and one outer radius (`9999px` or at least 24px).

```css
.top-bar {
  position: sticky;
  top: max(12px, env(safe-area-inset-top));
  z-index: 40;
  width: min(calc(100% - 32px), 1120px);
  margin-inline: auto;
  border-radius: 9999px;
}
```

## Slots

- Logo: the real brand SVG ([sourcing](brand-asset-sourcing.md)).
- Navigation: 2-5 links. The rest goes into a menu.
- Controls such as theme, language, account or search only if they earn a place in the first view.
- One filled action at most, in ink and not in a hue.
- On a phone a public page shows logo and menu button. The menu opens a sheet or drawer that works by tap alone.
- Several pills in one bar only on the pages named above, only if each one is a real group of the site, and on a
  phone they become one control. Never one capsule per link.

## Scroll states (FE-TOPBAR-STATE-01, DEFAULT)

- At the top, 70-80% opacity is allowed over a calm zone made for it. After scrolling, 85-95%.
- Animate `background-color` and `opacity` only, about 180 ms. Do not change size, width, radius or layout of a
  blurred bar.
- `FE-LIQUID-A11Y-01` in liquid glass wins over every state: with reduced transparency, more contrast, no
  `backdrop-filter` or too little contrast, the bar is solid.

## What opens from the bar (FE-TOPBAR-HOVER-01, DEFAULT)

Menus, popovers, pickers and search panels are nearly opaque and without blur, readable over the busiest ground.
They also open by tap. On a phone they become a sheet, drawer or proven picker with the right ARIA and keys.

Controls inside a pill have no outline at rest (`FE-PILL-NEST-01` in liquid glass). Mark the current page by a fill.

## Access

- Tab goes through logo, links, controls, action and opened surfaces in the visible order. Escape closes a surface
  and gives the focus back to its trigger.
- The bar never covers a focused element: set `scroll-margin-top` on jump targets. The skip link stays usable.

## Look at

The bar at the top and after scrolling over its real ground, one opened surface over the busiest ground, the solid
state with reduced transparency, and logo, menu button and opened menu on a phone.
