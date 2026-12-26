# Applied: dev-design

# Applied: stacks

| Row | Result | Reason | Source opened |
|---|---|---|---|
| stack-index.md:6 middleware | applied | Row now points to a versioned file; proxy.ts for 16 is in nextjs.md | yes |
| stack-index.md:8 SvelteKit 2 | applied | Svelte 4/5 and Kit 2/3 | yes |
| stack-index.md:9 mobile versions | changed | Version numbers removed from the index; they live in mobile-native.md | yes |
| react.md:72 params | changed | Next example removed from react.md; awaited in nextjs.md | yes |
| react.md:91 provider wrapper | applied | Context in Server Components gated to 19.3 | yes |
| react.md:123 Context.Provider | applied | 19 form, 18 form noted | yes |
| react.md:231 priority | changed | next/image removed from react.md; one home in nextjs.md | yes |
| react.md:268 min-h-[100dvh] | rejected | 003_audit.md; both spellings are listed | n/a |
| nextjs.md:74 Framer Motion | changed | Line removed; package naming lives in motion.md | yes |
| nextjs.md:101,178 params | applied | Built and type-checked on Next 16 | yes |
| nextjs.md:138,213 priority | applied | 16: loading=eager for most cases, preload for a known LCP image (per docs) | yes |
| nextjs.md:156 lucide-react | applied | Built-in list noted | yes |
| nextjs.md:150 image defaults | applied | qualities and localPatterns.search | yes |
| nextjs.md:188 proxy runtime | applied | Node.js only, runtime option throws | yes |
| svelte.md:1,4,47 Kit 3 | applied | Version table | yes |
| svelte.md:114 $app/stores | applied | Removed in 3; $app/state from 2.12. The 2.12 number is from the ledger, the page opened did not show it | partly |
| svelte.md:119 adapters | applied | bun, netlify and sv add | yes |
| svelte.md:188 svelte:component | applied | Separated from render tags | yes |
| svelte.md:208 sv migrate | applied | Command replaced | yes |
| svelte.md use:enhance (not in ledger) | applied | Kit 3.7 uses {@attach enhance()}; use: actions are deprecated | yes |
| astro.md:4,91,137,178 versions | applied | 5/6/7 table with compiler, whitespace, Markdown, Vite | yes |
| astro.md:92 z import | applied | astro/zod; Astro 5 form noted | yes |
| astro.md:178 comparison table | changed | Table deleted; unmeasured sizes, no decision value | yes |
| astro.md island props (not in ledger) | applied | Dates, maps, URLs do serialize; functions do not | yes |
| mobile-native.md:4,34,43,55,276 Expo | applied | 57/58/59 table from the Expo versions API | yes |
| mobile-native.md:47,266,275 New Architecture | applied | Opt-out has no effect from RN 0.82 and SDK 55 | yes |
| mobile-native.md:265 JSC | applied | Removed in 0.81 | yes |
| mobile-native.md:4,34,136,144 Flutter | applied | 3.50, Dart 3.14, material_ui, CocoaPods read-only | yes |
| mobile-native.md:142 useMaterial3 | applied | Temporary opt-out | yes |
| mobile-native.md:267 pub deps | applied | flutter config --enable-swift-package-manager | yes |
| mobile-native.md:184 Compose iOS | applied | Stable since 1.8 | yes |
| mobile-native.md:4,222,279 Kotlin | changed | Compiler version equals Kotlin version; no patch number. Compose compiler page not opened | partly |
| mobile-native.md:4,216,223 Compose | changed | Use the BOM instead of numbers | yes |
| mobile-native.md:34,214 Swift | applied | Language mode explained, "SwiftUI 6" removed | yes |
| platform-2026.md:19 anchor | applied | 2026-12, with the per-property floor | yes |
| platform-2026.md:28 cross-document transitions | applied | Baseline 2026-12 | yes |
| platform-2026.md:29 field-sizing | applied | Baseline 2026-06 | yes |
| platform-2026.md:31 closedby | applied | Baseline 2026-12 | yes |
| platform-2026.md:34 text-wrap pretty | applied | Split from balance; not in Firefox | yes |
| platform-2026.md:48 overlay | applied | Chromium only | yes |
| platform-runtime.md:43,44 React and Next | changed | Links to stack-index; caching and Server Actions now exist in nextjs.md | yes |
| scroll-interaction.md:28 Firefox < 161 | rejected | 003_audit.md; limit kept | n/a |
| scroll-interaction.md:191 8x8 px (not in ledger) | applied | Removed; the cited page has no pixel figure | yes |
| motion.md:90,176,571 Framer Motion | applied | motion/react, framer-motion for older projects | yes |
| motion.md:484,526,667 guards | applied | Both guards, rendered in three engines | yes |
| motion.md:625 @property | applied | Rendered in three engines | yes |
| motion.md:709 matchMedia | applied | gsap.matchMedia with reduced motion | yes |
| motion.md:1002 React.memo | applied | Removed; compiler rule lives in react.md | yes |
| motion.md frame export (not in ledger) | applied | Homebrew ffmpeg has no WebP encoder; PNG then cwebp, run locally | run |
| performance-budget.md prefers-reduced-data (not in ledger) | applied | No browser supports it; saveData instead | yes |
| wcag22-aa.md axe rules (not in ledger) | applied | aria-hidden-body added to 1.3.1, label removed from 3.3.2, checked against axe-core 4.14.1 | run |

From general knowledge, not reopened: the Node and Vite columns for Astro 5, minimum Node for SvelteKit 2, the Next.js 14 column, Swift @Observable from iOS 17, Expo Router src/app.

Test scripts: stacks-work/t.mjs, t2.mjs, fix.mjs. They extract the code blocks from the published files.

# Slice "lint": rows

| Row | Decision | Reason | Source opened |
|---|---|---|---|
| Linters miss the generated page (a4, same-page test) | applied | Reproduced: ui-lint and copy-lint both exited 0. All six signs are now WARN. Fixture bad/generated-landing.html | yes, a4 and a local run |
| Invented figures | applied | --facts: missing figure FAIL, number listed for another noun WARN. Without it, one WARN "not checked" | yes, local run |
| copy-fake-proof | changed | WARN without a fact list, FAIL with one that has no quotes. The Korean pattern could never match and now does | yes, local run |
| --render needs playwright-core | applied | Uses an installed Chrome, Edge or Chromium over a DevTools pipe. Pipe chosen over WebSocket: no open port, and Chrome exits when Node dies. Same findings as Playwright on 26 fixtures | yes, local comparison |
| One command | applied | scripts/check.mjs | yes, local run |
| Vite 7/8 (002:23, 030:11) | applied | create-vite 9, Vite 8, plugin-react 6. plugin-react 6.4.0 has peer vite ^8.0.0 | yes, npm registry and Vite 8 migration guide |
| init-artifact on pnpm 12 | applied | The old script stopped with ERR_PNPM_IGNORED_BUILDS before writing configuration | yes, both versions run |
| bundle-artifact | changed | Failed the same way and used html-inline from 2015. Now Vite plus vite-plugin-singlefile 2 | yes, npm registry, old and new run |
| shadcn-components.tar.gz | removed | Unused. Only the old README named it | yes, search of the copy |
| Emoji check | changed | © and ↗ were reported as emoji on gov.uk and vercel.com | yes, live pages |
| ui-lint on a URL without --render | changed | Checked nothing and exited 0. Now reads the HTML and prints NOT_RUN for the rest | yes, code |
| README | applied | 10,564 to 3,428 bytes | n/a |
