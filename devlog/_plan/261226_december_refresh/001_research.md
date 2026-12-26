# Research record

Size: deep. The change touches workflows with a security boundary and four research lanes disagreed on dependency majors.

## Lanes

| Lane | Handle | Answer |
|---|---|---|
| GitHub setup and the failing workflows | aside zjGnZG4wXIjetcFP | GitHub blocks pull_request_target by default since 2026-12-02. Move both workflows to pull_request and update four actions. |
| Design practice and design skills | aside sbo8bQgy7S48a3bB | No rebuild needed. Five platform rows are wrong. Evidence now ranks which signs of a machine-made page are real. |
| Case against a broad refresh | aside R0UNdZqINjLXld6I | Do a narrow change. Patch what has advisories, correct wrong facts, leave other prose alone. |
| Framework references | explorer thr_54676e03e5fc4ac1fe5c9cec75eed982 | 46 rows in 11 files |
| Backend, data, architecture, security | explorer thr_54716e03e6049f46fe529cec75e684fd | 48 rows, 9 of 10 agentic threat IDs do not match OWASP |
| Delivery, testing, debugging, scaffolding | explorer thr_546d6e03e600b66ffe569cec75ea6dd4 | 61 rows, several commands cannot run |
| Codex facts | explorer thr_545d6e03e5f3f63cfe669cec75f72e07 | 28 rows, custom agent files cannot set a sandbox, skill descriptions are omitted by default |
| Dependencies | explorer thr_54596e03e5f00d65fe6a9cec75fb16de | Move GUI and docs-site, hold Mermaid 13 and Node 26 types |

## Sources

Every ledger row carries its own source. These decide the plan. The main agent reproduced S1 to S7.

| ID | Source | Opened | Supports |
|---|---|---|---|
| S1 | https://github.com/lidge-jun/codexclaw/actions/runs/51674511088 | opened 2026-12-26 | The error text names the default restriction of pull_request_target |
| S2 | https://github.blog/changelog/2026-12-02-github-actions-will-block-pull-request-target-by-default-in-affected-public-repo/ | opened 2026-12-26 | Enforcement date |
| S3 | https://registry.npmjs.org/astro-mermaid | opened 2026-12-26 | 2.2.2 accepts Mermaid 10 to 12 and layout-elk 0.2 or 1 |
| S4 | https://registry.npmjs.org/oasdiff | opened 2026-12-26 | The unscoped package is an empty placeholder |
| S5 | https://semgrep.dev/c/p/owasp-top-ten | opened 2026-12-26 | This ruleset exists, p/owasp answers 404 |
| S6 | https://raw.githubusercontent.com/openai/codex/rust-v0.180.0/codex-rs/core/src/agent/role.rs | opened 2026-12-26 | Agent role overrides hold no sandbox field |
| S7 | plugins/codexclaw/skills/dev-security/references/agentic-ai-security.md:7 | opened 2026-12-26 | Current ASI titles differ from the OWASP list |
| S8 | https://genai.owasp.org/top-10-for-agentic-applications-2026/ | opened 2026-12-26 | Official ASI01 to ASI10 titles |
| S9 | https://arxiv.org/abs/2608.21964 | opened 2026-12-26 | Agents miss stale text or edit too much when they update skills |
| S10 | https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7 | opened 2026-12-26 | Critical Vite advisory, fixed in 6.4.6 and 8.1.7 |
| S11 | https://web-platform-dx.github.io/web-features-explorer/newly-available/ | opened 2026-12-26 | Baseline dates |

## Alternatives

- Allow pull_request_target through an Actions policy. Keeps comments and labels for fork pull requests. Costs a standing exception for a trigger that GitHub now blocks for safety.
- Move to pull_request. Fork pull requests get a failing check with instructions instead of a comment and a label. Chosen: 77 of the last 79 pull requests came from the owner.
- Patch dependencies inside the current majors only. Least risk. Keeps the vulnerable semver chain through plugin-react 5 and does not deliver the requested framework refresh.
- Move the majors that this code can carry and hold the blocked ones. Chosen, with a build, tests and a rendered check for each project.
- Rewrite the skills for December 2026. Rejected on S9 and the counter-evidence lane.

## Decisions changed

| Decision | Before | After | Caused by |
|---|---|---|---|
| Extent of the skill refresh | Bring every skill up to date | Correct ledger rows only | S9 |
| Failing workflows | Suspected a broken action pin | Replace the trigger | S1, S2 |
| Mermaid | Latest major | 12, hold 13 | S3 |
| Vite 8 | Plain version bump | Also set cors: false, because the CORS middleware now runs before the dashboard's own check | 021_dependency_ledger.md |
| Version numbers in stack references | Newest patch numbers | Detect the installed version, gate conventions by major | Framework lane |

## Counter-evidence

- The counter lane advises waiting on React 19.3 and Vite 8 for the GUI. Answer: the GUI has no third-party React library, no custom build option and no Babel use. The move is dropped if the build, the tests or the rendered check fails.
- Research lanes can be wrong. Answer: rule 1 in 000_plan.md, and an independent review samples the applied rows.
- Codex lane: Luna selects V2 in the bundled catalog. The catalog on this machine reports v1 for every model. Answer: the text must say to read the live schema, and no model gets a fixed version.
