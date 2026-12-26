# Plan audit, 2026-12-26

An independent reviewer sampled 40 rows, built both web projects on the target versions and ran the dashboard API on Vite 6 and 8. Verdict: NEAR-PASS. All findings below are accepted and bind the work phases. Where a ledger row differs from this file, this file wins.

## Corrections to ledger rows

| Row | Decision |
|---|---|
| react.md:268 | Reject. The current class works and two other files use it |
| scroll-interaction.md:28 | Reject. The Firefox limit is still correct |
| motion.md:484 and 526 | Add only the reduced-motion guard. Without a scroll timeline the end state is visible |
| caching.md:138 | Call it poor advice, not forbidden |
| docker.md:71 | Read the current Go version from go.dev, not from a local binary |
| Node 20 action rows | Outdated majors that still run with a warning. Do not write "broken" |
| monorepo-tooling.md:15 | Install turbo and add turbo.json. create-turbo is for a new repository |
| monorepo-tooling.md:44 | --graph previews tasks and shows no cache hits |
| ci-cd-deploy.md:85 | Also fix the path. Reusable workflows cannot live in a subdirectory of .github/workflows |
| api-docs.md:80 | Use \`oasdiff breaking --fail-on ERR\` from @oasdiff/oasdiff |
| barrel-discipline.md:40 | Change lines 40, 43 and 46 together |
| agentic-ai-security.md | Remap the bodies to the official titles and add missing topics. New titles over old bodies are wrong. Update llm-supply-chain.md:5 and 139 and mcp-supply-chain.md:24 |
| governance.md:56 | 24 months applies to the records. Keep it apart from the lookback label |
| hooks.md:94 | Narrow the sentence: plain sh -c scripts are parsed, complex ones bypass the rule |
| api-lifecycle.md | 30 September 2026 is a Wednesday |
| await params in Next.js | Safe on older versions, needs no version gate |
| 021 row on vite.config.ts | The preflight is already allowed on Vite 6. Vite 8 also exposes GET responses |

## Dashboard cross-origin access

Measured with the real API plugin and \`Origin: http://localhost:9999\`.

| Vite | cors | OPTIONS | GET |
|---|---|---|---|
| 6.4.3 | default | 204, origin allowed | no allow-origin header |
| 6.4.3 | false | 404 | no allow-origin header |
| 8.4.6 | default | 204, origin allowed | origin allowed |
| 8.4.6 | false | 404 | no allow-origin header |

So 0.3.0 has the gap for writes. The fix is a separate commit and stays if Vite 8 is rolled back.
