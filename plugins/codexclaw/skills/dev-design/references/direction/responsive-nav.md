# Navigation by width

Breakpoints, container queries and split screens are in [responsive viewport](../build/responsive-viewport.md).
Prefer `@container` for navigation, so that the same component works in a sidebar, a dialog or a wide header.

Start from the phone for a public or reading product and for a new one. Start from the desktop for an internal,
dense tool or when a desktop app gets a phone version.

On working screens use a sidebar for dense desktop work, tabs for a few sections, a bottom bar on phones
and a stepper only for a real sequence (UX-IA-01).

| Surface | Desktop | Phone | Search |
|---|---|---|---|
| Landing, marketing | Links in the top bar | Menu button | Not needed |
| Consumer app | Sidebar | Bottom tab bar | Optional |
| SaaS, productivity | Collapsible sidebar, breadcrumbs | Bottom tab bar | Command palette |
| Dashboard, operations | Fixed sidebar, tabs per section | Bottom tab bar or drawer | Always visible |
| Developer tool | Sidebar, breadcrumbs | Drawer | Command palette |

## Parts

- **Sidebar**: 256 px, collapsed 64 px with icons. Items 36 px high with 12 px at the sides. The current item has one
  neutral step of ground, a medium weight and a filled glyph, no hue and no side bar (FE-COLOR-RESTRAINT-01).
  Opening takes 200 ms. Group labels are 12 px.
- **Bottom tab bar**: five items at most, each with a label. The current one has the filled icon. Leave the safe area
  free. While a field above it has the focus, only the bar gives way
  ([interaction craft](../build/interaction-craft.md#1-a-field-takes-the-text-where-it-stands-ux-focus-01-default)).
- **Command palette**: a dialog 20% from the top, up to 600 px wide, with fuzzy search, groups, recent entries when it
  is empty, arrow keys and Enter.
- **Breadcrumbs**: from three levels on. Every part but the last is a link. Shorten the path on a phone.
