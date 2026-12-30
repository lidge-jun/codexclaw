# HTML Wrapper Templates (Optional Compatibility)

Optional self-contained HTML+CDN snippets. Not the default authoring route (prefer native HTML/SVG in [artifact-composition.md](artifact-composition.md)).
Invariants: responsive viewport, `onerror` fallback on every `<script>`, exact pinned CDN versions with `sha384` SRI hashes (regenerate SRI whenever URL/content changes; never pair major-only ranges like `@4` with SRI).

## Base Shell

Replace `{{TITLE}}` and `{{CONTENT}}` (default dark `#0f172a` / `#e2e8f0`, light toggle via `body.light`):

```html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{{TITLE}}</title>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background: #0f172a; color: #e2e8f0; display: flex; justify-content: center; padding: 1.5rem; }
  .container { width: 100%; max-width: 1200px; }
  .error { color: #f87171; padding: 2rem; text-align: center; }
  .theme-toggle { position: fixed; top: 12px; right: 12px; background: #334155; border: 1px solid #475569; color: inherit; border-radius: 6px; padding: 6px 12px; cursor: pointer; font-size: 13px; z-index: 999; }
  body.light { background: #f8fafc; color: #1e293b; }
  body.light .theme-toggle { background: #e2e8f0; border-color: #cbd5e1; }
</style>
</head>
<body>
<button class="theme-toggle" aria-pressed="false" onclick="document.body.classList.toggle('light');const l=document.body.classList.contains('light');this.setAttribute('aria-pressed',l);this.textContent=l?'Dark':'Light'">Light</button>
<div class="container">{{CONTENT}}</div>
</body>
</html>
```

## Pinned CDN Assets & SRI Hashes

| Library | Use | URL (`https://cdn.jsdelivr.net/npm/...`) | SRI (`integrity`) |
|---|---|---|---|
| Mermaid | Flow/sequence/state | `mermaid@11/dist/mermaid.esm.min.mjs` (ESM) | *(module import)* |
| Chart.js | Bar/line/pie/scatter | `chart.js@4.5.1/dist/chart.umd.min.js` | `sha384-jb8JQMbMoBUzgWatfe6COACi2ljcDdZQ2OxczGA3bGNeWe+6DChMTBJemed7ZnvJ` |
| ECharts | Heatmap/sankey/treemap/gauge | `echarts@6.1.0/dist/echarts.min.js` | `sha384-C2iskrW/uPW46KzOjrvJIQo4YkV8lkD+QS0CrDN18IIPIpT/g2USu8bTP3nvmIAD` |
| D3.js | Custom SVG/force/geo | `d3@7.9.0/dist/d3.min.js` | `sha384-CjloA8y00+1SDAUkjs099PVfnY2KmDC2BZnws9kh8D/lX1s46w6EPhpXdqMfjK6i` |
| TopoJSON | Geo maps with D3 | `topojson-client@3.1.0/dist/topojson-client.min.js` | `sha384-Ukv1p/xTma6P4/2bY5KzWBw+ydSpXmhCMtyciIQVDJ1RmOxtCYNMF1uXT9T63H67` |
| Leaflet CSS | Maps stylesheet | `leaflet@1.9.4/dist/leaflet.min.css` | `sha384-b8ANgTJvdlAnWM5YGMpKn7Kodm+1k7NYNG9zdjTCcZcKatzYHwZ0RLdWarbJJVzU` |
| Leaflet JS | Interactive maps | `leaflet@1.9.4/dist/leaflet.min.js` | `sha384-u5N8qJeJOO2iqNjIKTdl6KeKsEikMAmCUBPc6sC6uGpgL34aPJ4VgNhuhumedpEk` |
| Three.js | 3D WebGL (importmap) | `three@0.185/build/three.module.min.js` + `three@0.185/examples/jsm/` | *(importmap)* |
| p5.js 2.x | Creative coding (`async setup`) | `p5@2.3.0/lib/p5.min.js` | `sha384-/gWbWdv0tDGC/S6D6+vhoiCFH1DLsbn1hEt9XZxpW0rh50fPBB9COWT8EpbZCbtY` |
| Matter.js | 2D physics | `matter-js@0.20.0/build/matter.min.js` | `sha384-ZRKYEXtLBVeqs9z1WxyeKutCqnkqolS/r1EUWuoUpG4ZKbnRAIXnHhHdnNuiB6CL` |
| Tone.js | Audio synth (needs click gesture) | `tone@15.5.27/build/Tone.js` | `sha384-A0364dGUOl/t1w/Z5dOxwVldvsrsZ4HrSqCx26niOBEFYQ/rqLRCwpADXebUasB2` |

Always include `crossorigin="anonymous"` and `onerror="document.getElementById('<id>').innerHTML='<p class=error>Failed to load.</p>'"` on `<script>` tags.

## Minimal Integration Patterns

- **Inline SVG**: wrap `<svg viewBox="0 0 680 400" role="img" aria-labelledby="svg-title"><title id="svg-title">...</title></svg>` in `<div style="overflow-x:auto">`; style dark/light fills via CSS classes (`body.light .svg-node`).
- **Mermaid**: `<pre class="mermaid">...</pre>` + ESM import with `securityLevel: 'strict'`, `theme: isDark ? 'dark' : 'default'`. Store `data-original` on load; on `.theme-toggle` click, remove `data-processed`, restore text, call `mermaid.run()`.
- **Chart.js**: `<canvas id="chart" role="img" aria-label="...">` inside `position:relative;max-width:800px`. On theme toggle, `chart.destroy()` and recreate with updated tick/grid/legend colors.
- **ECharts**: `<div id="echart" role="img" style="width:100%;height:500px">`; `echarts.init(el, isDark ? 'dark' : null)`; bind `resize` → `chart.resize()`; on theme toggle, `dispose()` and re-init.
- **D3.js**: append `<svg viewBox="0 0 800 500" width="100%" preserveAspectRatio="xMidYMid meet">`; add `topojson-client` for choropleth maps.
- **Leaflet**: `<div id="map" role="application" aria-label="Interactive map" style="height:500px">`; switch Carto `dark_all` / `light_all` tiles with OSM + CARTO attribution.
- **Three.js**: `<script type="importmap">` mapping `three` and `three/addons/`; bind `OrbitControls`, `requestAnimationFrame`, and resize handler updating `camera.aspect` + `renderer.setSize`.
- **p5.js 2.x**: Promise-based loading (`p.setup = async () => { ... }` replaces legacy `preload()`).
- **Matter.js**: `Engine.create()`, `Render.create({ canvas, engine, options: { wireframes: false, background } })`, `Render.run`, `Runner.run`.
- **Tone.js**: browsers block audio until a user gesture—wire `await Tone.start()` to an explicit Start button click.
- **Controls**: `<div class="controls">` with labeled `<input type="range">` / `<input type="checkbox">` and live value `<span id="...">`; update visualization on `input`. Multiple diagrams coexist in separate `<section>` blocks.

## Dual-Mode Palette

| Name | Dark fill | Dark stroke | Light fill | Light stroke | Role |
|---|---|---|---|---|---|
| cyan | `#67e8f9` | `#06b6d4` | `#0891b2` | `#0e7490` | Info |
| pink | `#f0abfc` | `#c026d3` | `#d946ef` | `#a21caf` | Highlight |
| green | `#86efac` | `#16a34a` | `#22c55e` | `#15803d` | Success |
| amber | `#fbbf24` | `#d97706` | `#f59e0b` | `#b45309` | Warning |
| red | `#f87171` | `#dc2626` | `#ef4444` | `#b91c1c` | Error |
| purple | `#c4b5fd` | `#7c3aed` | `#8b5cf6` | `#6d28d9` | Grouping |
| orange | `#fb923c` | `#ea580c` | `#f97316` | `#c2410c` | Accent |
| slate | `#94a3b8` | `#475569` | `#64748b` | `#334155` | Neutral |
| blue | `#93c5fd` | `#2563eb` | `#3b82f6` | `#1d4ed8` | Secondary |
