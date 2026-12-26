# Scripts

Node 22 or newer, no packages to install.

```sh
node scripts/check.mjs <page|dir|url>... [--facts brief.md] [--app] [--render] [--public] [--json]
```

Runs the source and copy checks and prints one report. Pass the built page, its folder or a running
URL. It starts no browser unless you ask.

- `--facts`: the brief or fact list. A proof figure that is not in it is a FAIL. Without it, figures
  are a WARN, "not checked". Listed means that number and unit are in the file, not that it is true.
- `--app`: a working screen, so also check for neutral controls, one accent and cool greys. On a page
  that persuades, color may cover areas and the action.
- `--render`: also open each page at 390 and 1280 px in an installed Chrome, Edge or Chromium with a
  temporary profile. Use it in CI, or when the host has no browser and the user agrees.
- `--public`: also run the SEO checks, for pages that search engines should index.
- `CHROME_PATH` picks another browser. `CHROME_NO_SANDBOX=1` is for containers where the sandbox
  cannot start. Use it only on pages you trust.

| Exit | Meaning |
|---|---|
| 1 | At least one FAIL |
| 3 | No FAIL, but something could not run. Read the `NOT_RUN` lines |
| 2 | WARN only |
| 0 | Neither |

FAIL is a defect or a rule of working screens. WARN is a sign to judge against the direction: fix it or
give the reason. Worn-out devices are dated in [their list](../references/build/anti-slop.md) and are
always a WARN. Report every `NOT_RUN` line as not checked.

Single parts, with the same exit codes except that 3 wins over 1: `ui-lint.mjs <target> [--app] [--render]`,
`copy-lint.mjs <target> [--facts file]`, `seo-lint.mjs <target>`.

## Ids

| Id | Level | Finds |
|---|---|---|
| FE-HERO-GRADIENT-01 | WARN | Purple, blue-purple or multi-hue gradient behind the H1 |
| FE-HEADLINE-ACCENT-01 | WARN | Up to four words of the H1 in another color, slant, typeface or gradient |
| FE-EYEBROW-01 | WARN | Spaced or all-caps label above the H1, or above three or more H2s |
| FE-SECTION-NUMBER-01 | WARN | 01, 02, 03 beside headings, outside an ordered list |
| FE-ICON-TILE-01 | WARN | Three identical cards of icon, heading and sentence |
| FE-SLOP-CONSENSUS-01 | WARN, INFO | Card in a card, blurred blob; INFO for three or more signs in one file |
| FE-SIDE-ACCENT-01 | WARN | Strip on one side of a box |
| FE-COLOR-RESTRAINT-01 | FAIL, WARN | With `--app`: colored button without `/* brand-primary: <reason> */` or `data-brand-primary`; two accent hues |
| FE-COLOR-CONTRAST-01 | FAIL | Button label under 4.5:1 on hover |
| FE-GRADIENT-TEXT-01, FE-GRADIENT-02 | WARN | Gradient text; gradient buttons and cards |
| FE-AI-TELL-01 | WARN | Emoji as an icon; `transition: all` |
| FE-TYPO-FLOOR-01, FE-DENSITY-01, FE-NEUTRAL-RAMP-01 | WARN | Text under 12 px; table rows over 44 px; warm greys with `--app` |
| FE-VISUAL-AUDIT-02 | FAIL, WARN | Horizontal overflow; overlapping text |
| FE-SCROLL-BASE-01 | FAIL, WARN | Text that stays invisible with reduced motion or without JavaScript |
| FE-SCROLL-GUARD-01, -NATIVE-01, -ANCHOR-01, -PERF-01 | FAIL, WARN, INFO | Broken timelines, blocked scrolling, hidden anchors, slow listeners |
| FE-TYPEFACE-01 | FAIL, WARN | A headline of 56 px or more in a face the page never loads; in a system face without `/* system-font: <reason> */` |
| FE-TYPEFACE-02 | WARN | An embedded face that no text uses |
| FE-ASSET-SKETCH-01 | WARN | No picture, canvas, video or 3D, and only a few simple SVG shapes. Shapes made in CSS are not counted |
| copy-* | see [copy tells](../references/copy/copy-tells.md) | Residue, invented proof, stock phrases, Korean endings |
| SEO-*, GEO-* | see [search visibility](../references/build/seo-baseline.md) | Metadata, structure, structured data, crawler access |

## Limits

Source checks cannot see markup that a script creates or styles from a remote stylesheet. The render
can. No script judges visual quality, keyboard order, screen readers or real devices.

## Scroll sheet

```sh
node scripts/scroll-sheet.mjs <page.html> [--at 12] [--width 1440] [--height 900] [--columns 4] [--subject ".name"] [--serve 0]
```

Writes one page beside yours that shows the whole scroll at once, in frames of the real window size. Open it in the host's
browser over http. `--serve 0` starts a server for that folder on this machine and prints the address. Run it again with
`--width 390 --height 844`. Below each frame stand the scroll position and where the subject is: place, size, angle, and held,
travels, scrolls or out of sight. Mark the subject with `data-subject` or name it with `--subject`. In a canvas the page may
write the box of what it draws to `data-box="x y w h"`, else the whole canvas is measured and the note says so. The sheet
judges nothing. It is an aid: also scroll the page itself. Parts that appear when they are seen look at the window of the sheet, so make that window
as tall as the sheet for the capture. With live 3D take fewer positions, because a browser keeps only some such scenes alive.
Delete the sheet before you hand over.

## Type sheet

```sh
node scripts/type-sheet.mjs --text "<headline>" [--draw 12] [--category serif] [--weight 700] [--size 120]
  [--ground "#fff"] [--ink "#111"] [--seed 7] [--out type-sheet.html] [id | file.woff2 | file.ttf]...
```

Sets the headline in families drawn at random from the public Fontsource catalogue and in those you name, on one page.
Every row says whether the face was drawn, named or a local file, with weight and license, and which characters it lacks.
It needs the network, except with `--draw 0` and local files. It ranks nothing and starts no browser. Used by
[choosing a typeface](../references/build/typeface.md).

## React scaffold

- `bash scripts/init-artifact.sh <name>`: React 19, TypeScript, Vite 8, Tailwind CSS 4. Needs pnpm and
  Node 20.19+ or 22.12+.
- `bash scripts/bundle-artifact.sh`, from a Vite project root: writes one `bundle.html`.
