# Applied: GUI and docs-site

# Applied: GUI slice (plugins/codexclaw/gui, root package.json and package-lock.json)

| Row | Result | Reason | Source opened |
|---|---|---|---|
| vite.config.ts:9 cors | applied | cors: false plus test/vite-config-cors.test.ts. The test fails without the fix on Vite 6.4.3 and on 8.4.6. Separate patch: gui-cors.patch | yes, Vite server/index.ts 1106-1124 and local runs |
| vite 6.4.3 to 8.4.6 | applied | Clears critical GHSA-p4f5-76q4-ffq7 | yes |
| @vitejs/plugin-react 5.2.0 to 6.4.0 | applied | Needs Vite 8, drops Babel and semver 6.3.1 | yes |
| react, react-dom 18.3.1 to 19.3.1 and types 19.3.4 / 19.3.0 | applied | tsc and all pages pass without code changes | yes |
| typescript 5.9.3 to 6.0.3 | applied | 7.1 held, as 020 says | title only, checked by running tsc |
| postcss 8.5.23 to 8.5.35, also the override | applied | Brings source-map-js 1.3.0 | yes |
| @types/node 24.13.3 to 24.19.5 | applied | Stays on 24 because CI runs Node 24 | yes, Node schedule |
| engines | applied | Root package.json only. docs-site belongs to another lane | yes, Node schedule |
| api.ts:71-72 | applied | Listed OpenAI models from codex debug models --bundled, codex-cli 0.180.0, clean CODEX_HOME | yes, command run |
| pages/Dashboard.tsx name list | added, no ledger row | Ten names joined with " and " read badly. Intl.ListFormat gives the same text for two names | not applicable |

Files changed: package.json, package-lock.json, and in plugins/codexclaw/gui: package.json, vite.config.ts, src/api.ts, src/pages/Dashboard.tsx, test/vite-config-cors.test.ts (new).

Byte change: no skill Markdown in this slice. Main JS bundle 160.26 kB to 235.61 kB (gzip 52.78 to 75.22).

Checks on Node 24.17.0: tsc --noEmit 0, vite build 0, GUI tests 35/35, npm test 2987 tests, 2980 pass, 0 fail, 7 skipped, gate OK, npm ci keeps the lockfile unchanged, npm audit 0 at the root. The working tree held the docs-site lane's edits during the full run.

Screenshots: ~/.cache/codexclaw/scratch/refresh/gui/{before,after}/{serve,dev}, side by side in pairs/. Chrome 159. Subagent model, effort and prompt were saved, found on disk and still there after a reload, in both modes.

Open, outside this slice:
- "No console errors" is not met, before or after. cxc serve has no /api/multi-agent route (2 errors, dashboard). The Vite dev server has no messenger routes (16 errors). All are 404s and the set is identical on the old versions.
- components/config-guard/src/multi-agent-v2.ts:23-26 still has the old model names. The dev server shows those, cxc serve shows the new ones from api.ts. gui/test/handlers.test.ts:128-129 pins the old names and must change with it.

NOT RUN: Windows, Linux, Firefox, Safari, CI, real messenger tokens, the V1/V2 switch.

Tests to run: npm test, npm run gate.


# Applied: docs-site (wp2)

| Row | Result | Reason | Source opened |
|---|---|---|---|
| astro ^7.5.3 | applied | builds 26 pages, same list as before | npm registry |
| @astrojs/starlight ^0.43.4 | applied | needs the config and CSS edits below | npm registry, Starlight changelog |
| astro-mermaid ^2.2.2 | applied | accepts Mermaid 12 | npm registry, installed source |
| mermaid ^12.4.1 | applied | layout dagre plus look classic; dagre alone left the new shadowed look | npm registry, screenshots |
| @mermaid-js/layout-elk | removed | no diagram uses it | installed source |
| sharp ^0.35.6 | applied | one copy in the tree | npm registry |
| engines >=24 | applied | plan 020 | n/a |
| tagline | removed | option gone in Starlight 0.42.0 | Starlight changelog #3572 |
| menu button selectors | applied | .sl-menu-button and :has(~ :popover-open) | Starlight changelog #4121 |
| scopedStyleStrategy "where" | rejected | screenshots matched the default strategy | Starlight changelog #4190 |
| text column width at 72rem to 82.5rem | added | new Starlight narrowed it by 20 px at 1280 and table codes broke mid-word | installed source, screenshots |
| reduced motion transition 0s | added | 0.01ms made Mermaid measure labels wrongly; also broken before the move | measured in Chrome |

Files: docs-site/package.json, package-lock.json, astro.config.mjs, src/styles/custom.css. content.config.ts and tsconfig.json need no change.

npm audit: 24 before, 7 after (2 high, 5 moderate). One chain: svgo 4.1.0 pins css-select 6, css-what 7 and domutils 3; astro, @astrojs/mdx and @astrojs/starlight are listed because they depend on it. No svgo release fixes it. npm's suggested fix is a downgrade to astro 5.15.9.

Tests to run: plugins/codexclaw/test/hookless-loop.test.mjs (run, see summary), full suite by the coordinator.

NOT RUN: docs.yml on GitHub, Safari and Firefox, light theme native menu after the move.
