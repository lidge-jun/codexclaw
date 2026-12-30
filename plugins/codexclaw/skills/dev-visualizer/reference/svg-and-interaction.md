# SVG geometry and meaningful interaction

Use after [visual-design.md](visual-design.md). Apply `VIZ-VERIFY-SCALE-01` first: simple hand-authored static HTML/SVG without computed geometry, runtime fonts, data marks, or export needs source review only.

## Layout authority

| Deliverable | Text layout | Export |
|---|---|---|
| Responsive HTML explanation | Semantic HTML Grid/Flex normal flow | HTML; print via `document-pdf.md` |
| Editable standalone SVG | Measured SVG `<text>`/`<tspan>` geometry | Real `.svg` |
| HTML chart | SVG/canvas marks + HTML labels/table | Explicit vector or raster snapshot |
| Host-inline widget | Current host's supported layout only | Host-supported export only |

- In HTML, use intrinsic sizing, `gap`, wrapping, `min-width: 0`, and mobile stacking—never hand-calculated absolute positions for text nodes. Derive SVG connector endpoints from rendered bounds after resize/font load/disclosure; keep decorative overlays out of reading order and hit-testing.
- In standalone SVG, measure text → size nodes → arrange (never cram text into pre-sized boxes). Never wrap an HTML screenshot inside SVG. `foreignObject` is not portable native SVG text.

## Sizing & text measurement

Size `viewBox`, display width, and export dimensions together (`viewBox="0 0 960 480"` at 320px shrinks 14-unit labels to ~4.7px). Adapt narrow viewports by splitting or simplifying, never by shrinking text.

1. Pick font stack, real weight, size, and leading; wait for fonts to settle.
2. Measure lines in rendered SVG with `getComputedTextLength()` (never `charCount * fixedWidth`, especially for CJK).
3. Break at phrase/word boundaries (grapheme-safe for long tokens; never split surrogates/combining marks or drop units/qualifiers); emit one `<tspan x="...">` per line with explicit `dy`.
4. Size boxes from measured width, line count, ascent/descent, and padding; route connectors outside label bounds with arrowhead room (`getBBox()` excludes stroke/markers). Never squeeze labels with `textLength`.
5. Keep `<defs>`/styles self-contained inside SVG (no reliance on parent HTML CSS vars), unique IDs, `<title>` + `<desc>`, `aria-labelledby`/`aria-describedby`. Preserve real `<text>` unless outline-paths are explicitly requested.
6. For computed/exported tier: reopen saved `.svg`, XML-parse, and inspect at 320px, 736px, and export size (longest-label state).

```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 160" width="320" height="160"
     role="img" aria-labelledby="flow-title" aria-describedby="flow-desc">
  <title id="flow-title">검토 단계</title>
  <desc id="flow-desc">계약 조건 검토 후 담당자의 승인을 기다리는 단계.</desc>
  <rect x="16" y="28" width="288" height="104" rx="8" fill="#eef3f6"/>
  <text x="32" y="68" font-family="sans-serif" font-size="18" fill="#182c39">
    <tspan x="32">계약 조건 검토 후</tspan><tspan x="32" dy="28">담당자 승인 대기</tspan>
  </text>
</svg>
```

## Interaction contract

- Define `input → transformation → output` before adding controls. One shared state updates values, marks, table, caption, and printable summary locally (no model call). Render untrusted data via text-safe APIs.
- Label every constant as an assumption and state what the model omits. Test boundaries (e.g. `0`, `100`, `101`), nondefault state, invalid input (reject visibly, never show stale numbers), and reset.
- Label controls with units/ranges; pair sliders with numeric input when precision matters; keep drag/pan/zoom/reset keyboard-reachable with visible focus and tooltips on focus too. Honor `prefers-reduced-motion` and provide pause.

## Dependencies, offline & export state

| Mode | Claim only when… | Failure behavior |
|---|---|---|
| Fully embedded | CSS, JS, data, assets inline | Verified with network blocked |
| Local bundle | Relative files travel together | Manifest listed; tested after move |
| Network-dependent | Remote URLs + versions declared | Error message + usable static data |

A CDN-backed single HTML file is not offline. Default to in-memory state; never install/start servers just because an upstream sample assumes one. Before print/export: settle fonts/computation, stop animation, print chosen inputs/units, unclip scroll/disclosed content, capture canvas or provide static twin, and verify nondefault state in output.

Provenance (2026-09-08): adapted from [agent-html-skills](https://github.com/f-labs-io/agent-html-skills/blob/d4f259ea4959aecd1240a10c60a950dfb6d1a3f5/plugins/html-skills/skills/html-interactive-playground/SKILL.md#L35-L79) and [explainer-pack](https://github.com/Angelopvtac/explainer-pack/blob/09fd3f1de384d71858f0ba678af2abc5721907d1/skills/Explainer/References/Aesthetic.md#L133-L180); no upstream code copied.
