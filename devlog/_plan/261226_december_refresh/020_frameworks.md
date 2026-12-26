# wp2: Frameworks

Sources: 021_dependency_ledger.md, 002_counter_evidence.md.

## plugins/codexclaw/gui

| Package | From | To |
|---|---|---|
| react, react-dom | 18.3 | ^19.3.1 |
| @types/react, @types/react-dom | 18.3 | ^19.3.4, ^19.3.0 |
| vite | 6.4.3 | ^8.4.6 |
| @vitejs/plugin-react | 5.2 | ^6.4.0 |
| postcss, also the root override | 8.5.23 | ^8.5.35 |
| @types/node | 24.13 | ^24.19.5, held on 24 because CI runs Node 24 |
| typescript | 5.9 | ^6.0.3, 7.1 held: nine days old and nothing here gains from it |

First, as a separate security commit that stays in any case: MODIFY vite.config.ts:9 to `server: { port: 4173, strictPort: false, cors: false }`. NEW test that loads the real vite.config.ts: OPTIONS and GET on /api with another loopback origin get no `access-control-allow-origin`. It must fail without `cors: false`.

## docs-site

astro ^7.5.3, @astrojs/starlight ^0.43.4, astro-mermaid ^2.2.2, mermaid ^12.4.1, sharp ^0.35.6. Remove @mermaid-js/layout-elk, because Mermaid 12 bundles it.
- astro.config.mjs:21: remove `tagline`. Mermaid integration: `mermaidConfig: { layout: "dagre" }` to keep the current diagrams.
- src/styles/custom.css:268-282: replace the `starlight-menu-button` selectors with `.sl-menu-button` and its open state.
- Scoped style order: compare before and after. Set `scopedStyleStrategy: "where"` if the page changes.

`engines`: root and docs-site package.json get `>=24`, because the build needs it. The installed payload runs on Node 22 and gets no field.

MODIFY gui/src/api.ts:71-72 fallback model names from the live catalog.

Accept: `tsc --noEmit` in the GUI, clean `npm ci` in both projects, both builds, full test suite, `npm audit` with 0 findings at the root, remaining docs-site findings explained. Screenshots before and after: dashboard (each page, 1280 and 390 px), docs home, one guide, both diagrams, mobile menu open and closed, dark and light.
Roll back a package on its own if it fails, and record why.
