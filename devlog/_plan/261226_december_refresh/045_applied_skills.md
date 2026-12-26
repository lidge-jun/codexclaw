# Applied: core

# Applied: core slice, 2026-12-26

Sources: rust-v0.180.0 raw files, learn.chatgpt.com docs, local codex-cli 0.180.0 (features list, debug models).

| Row | Result | Reason | Source opened |
|---|---|---|---|
| architect.toml:7 sandbox_mode | applied | Key removed. AgentRoleOverrides has no sandbox field and the docs say it does not override | yes |
| agents/README.md:88 | applied | Says role files carry no sandbox_mode | yes |
| agents/README.md:117 | applied | Claim removed | yes |
| agents/README.md:17 explorer read-only | applied | Read-only is an instruction, sandbox is inherited | yes |
| reviewer.toml:2 (also explorer.toml) | applied | Same, explorer.toml built-in is 0 bytes | yes |
| agents/README.md:84 copy with no rewrite | applied | model = "default" is not a model name | partly, child_config.rs only |
| explorer.toml:5 manifest path | applied | codex-rs/plugin/src/manifest.rs | yes |
| delegation.md:134 aliases | changed | Four OpenAI models with date. Third-party rows removed, replaced by a command that lists the live catalog | yes |
| lunasearch SKILL model | applied | gpt-6-luna, effort high per OpenAI models page | yes |
| discovery-boundaries.md:3 | changed | File removed, its content is in the two SKILL.md files | yes |
| swarm-and-report.md:10 | changed | File folded into lunasearch/SKILL.md without the 5.5 claim | yes |
| spawn-surface.md:3 V1 for Luna | changed | File removed. The bundled catalog says v2, but this machine's routed catalog says v1, so the skill reads the visible tool fields | yes |
| spawn-surface.md:10 limits | changed | File removed, limits live in lane-dispatch.md | yes |
| delegation.md:186 fork_turns number | applied | A number parses as FullHistory | yes |
| delegation.md:186 overrides | applied | Overrides run for every fork. V1 rejects only agent_type | yes |
| agents/README.md:102 | applied | Same | yes |
| mind-dispatch.md:20 | applied | Same. Full history still not used, for another reason | yes |
| lane-dispatch.md:25 capacity | applied | Canonical key, V1 6 children, V2 3 children | yes |
| agents/README.md:97 effort | changed | cxc accepts four levels (store.ts), Codex has more | yes |
| skill-hub catalog.md pdf | changed | Folder removed | not needed |
| loop goal tools deferred | applied | SKILL.md and runtime-lifecycle.md | yes |
| durable-goalplan Persistent mode | applied | SKILL.md and durable-goalplan.md | yes |
| skill descriptions omitted | applied | skills/README.md. The docs-site rows are another slice | yes |
| docs-site rows (subagents, native-tools, skills, first-run, how-it-works, hooks, pabcd) | not in slice | Coordinator or docs lane | no |

Extra fixes: three links to devlog files that do not ship, removed "dev section 8" pointer, stale role names in agents/README.md.

# Applied: quality

# Applied: quality slice

Rows are from 042_delivery_ledger.md. 003_audit.md wins where it differs.

| Row | Result | Reason | Source opened |
|---|---|---|---|
| dev-testing ci-pipeline.md:18 actions v4/v5 | applied | checkout, setup-node, setup-python now v7. The old majors still run with a warning. Also fixed invalid YAML in the matrix step | yes |
| dev-testing ci-pipeline.md:62 versions | applied | Python 3.13-3.15, Node 22/24/26, release example Node 24 | yes |
| dev-testing load-testing.md:6 k6 version | applied | k6 2.x, check the installed version | yes |
| dev-testing load-testing.md:92 k6 cloud | applied | `k6 cloud run`, and a stack is required from 2.0 | yes |
| dev-testing load-testing.md:134 checkout | applied | v7. The smoke job also tested localhost with no server, so it now takes a staging URL | yes |
| dev-testing ml-evaluation.md:4 versions | applied | DeepEval 4.x, RAGAS 0.4.x | yes |
| dev-testing ml-evaluation.md:72 RAGAS code | changed | The ledger proposed EvaluationDataset, but 0.4 deprecates evaluate(). Uses metric objects. Imports and signatures checked on 0.4.4 | yes |
| dev-testing ml-evaluation.md:137 actions | applied | checkout v7, upload-artifact v7 | yes |
| dev-testing property-and-mutation-testing.md:8 | applied | Vitest 5 clearMocks default added | yes |
| dev-debugging tool-guides.md:22 vitest | applied | `--inspect-brk --no-file-parallelism`. Ran on 5.1.2; the old flag errors | yes |
| dev-debugging tool-guides.md:25 --loader | applied | `--import tsx` | yes |
| dev-debugging tool-guides.md:15 inspect-wait | applied | 20.15+ / 22.2+ | partly: flag confirmed, version numbers from the ledger |
| dev-debugging async-debugging.md:127 clinic | applied | Replaced with `node --cpu-prof` | yes |
| dev-debugging python.md:46 --pdb-trace | applied | Removed | yes |
| dev-debugging python.md:3 versions | applied | 3.11+ | yes |
| dev-debugging node.md:3 versions | applied | Node 22+ | yes |
| dev-debugging vite-vitest.md:3 | applied | Vitest 4 and 5 | yes |
| dev-debugging node-backend.md:3 NestJS | changed | Marked as written for 11, with 12 current. The commands were not tested on 12 | version only |
| dev-debugging jvm.md:27 | changed | Oracle calls jstack experimental and unsupported. JDK 24 deprecated only jhsdb debugd | yes (jstack page and JDK 24 notes) |
| dev-debugging root-cause-phases.md:28 (brief) | applied | A unique constraint plus conflict handling is now the fix, and check-then-insert is the bad patch | no: reasoning only |
| dev-code-reviewer ai-assisted-review.md:82 | applied | Copilot exclusions live in GitHub settings | yes |
| dev-scaffolding monorepo-tooling.md:4 Nx | applied | 24.x | yes |
| dev-scaffolding monorepo-tooling.md:15 | applied | Install turbo and add turbo.json (003) | yes |
| dev-scaffolding monorepo-tooling.md:16 | applied | tasks | yes |
| dev-scaffolding monorepo-tooling.md:17 | applied | Self-hosted Nx cache packages deprecated, CVE-2025-36852 | yes |
| dev-scaffolding monorepo-tooling.md:44 | applied | --graph previews tasks only (003) | yes |
| dev-scaffolding api-docs.md:80 oasdiff | changed | `diff` has no --fail-on, so drift uses --fail-on-diff. `breaking` now compares with the base branch. Ran 1.46.0 | yes |
| dev-scaffolding api-docs.md:97 spectral | applied | @stoplight/spectral-cli. Ran 6.17.1 | yes |
| dev-scaffolding api-docs.md:9 versions | changed | Removed version numbers that change nothing | yes |
| dev-scaffolding api-docs.md:38 OpenAPI | changed | 3.1.x stays the safe choice, 3.2 only when every tool supports it | yes |
| ast-grep SKILL.md:5 languages | applied | 28, and the helper accepts hcl, markdown, zig | yes |
| ast-grep SKILL.md:82 install | applied | Fetches a pinned npm platform package into ~/.codexclaw/runtime. Live run passed on macOS arm64 | yes |
| ast-grep helper:20 docstring | applied | --rule | local file |
| ast-grep install.md:30 | applied | --locked. Removed the unverified winget line | yes |
| ast-grep patterns.md:68 | applied | Examples rerun on 0.44.0 and 0.51.4 | local run |
| repo-map repomap_class.py:221 pin | changed | Code and pins kept. SKILL.md states the pins and the reason | yes |
| repo-map SKILL.md:12 PageRank | changed | Goes further than the row: see below | local run |
| repo-map repomap_class.py:265 | applied | Both empty-input returns fixed. The CLI does not reach them | local file |

## Found beyond the ledger

- repo-map: PageRank never runs with the shipped requirements. networkx needs numpy and scipy, and a bare `except` hides the error. Text corrected, ranking code untouched.
- repo-map: without --chat-files, files cut by the budget differ between runs. Documented, not fixed.
- repo-map: `cxc map` refuses to run from an installed plugin. SKILL.md now gives the direct command.
- ast-grep helper: line and column were counted from 0. Fixed and tested.
- with_server.py: a server that printed more than the pipe holds never became ready. Fixed: output is discarded and the whole process group is stopped.
- python.md: asyncio.gather does not cancel the other awaitables. Fixed after a local run.
- qa: `awk 'length > COLS'` flagged every line because COLS was unset. Fixed.
- tool-guides.md: debugpy listened on 0.0.0.0. Now localhost.

## Files deleted (content folded into SKILL.md or pure routing)

dev-debugging/references/skill-boundaries.md, dev-code-reviewer/references/review-process.md,
dev-code-reviewer/references/external-review-evidence.md,
dev-scaffolding/references/external-scaffolding-evidence.md, qa/references/teardown-receipts.md

# Applied: devops

# Applied: devops slice (2026-12-26)

All paths are under skills/dev-devops/. "Opened" means the primary source was fetched in this session.

| Row | Result | Reason | Source opened |
|---|---|---|---|
| ci-cd-deploy.md:55-62 action majors | applied | checkout v7, buildx v4, login v4, build-push v7; every action.yml says node24. No text calls the old majors broken | yes |
| ci-cd-deploy.md:85 service input | applied | service_name; the workflow path no longer uses a subdirectory; caller grants packages: write | yes |
| ci-cd-deploy.md:104 pinning | applied | commit SHA first; tag or branch allowed; no digest syntax | yes |
| ci-cd-deploy.md:4 versions | changed | Argo CD 3.x, Rollouts 1.x; no patch numbers | yes |
| package-release.md:55-56, 92, 122 | changed | action majors, and Node 24: Node 22 ships npm 10.9.9, below the 11.5.1 that trusted publishing needs. --provenance removed because npm adds it | yes |
| package-release.md:93 setup-python | applied | v7; the example also never installed build | yes |
| iac.md:47, 72 and infrastructure-code-rules.md:7 locking | applied | use_lockfile = true. Terraform deprecated DynamoDB locking; OpenTofu says it has no plan to. The rules file is merged into iac.md | yes |
| iac.md:152-161 actions | changed | majors updated; the plan-comment inputs were also wrong (plan-file, JSON, no token) | yes |
| iac.md:4 versions | changed | minimums that support S3 lock files: OpenTofu 1.10, Terraform 1.11 | yes |
| kubernetes.md:4, 10 | applied | 1.35 to 1.38 supported on this date; Gateway API v1.5+ | yes |
| kubernetes-basics.md:14 | changed | one sentence on v1.6 and v1.7 in kubernetes.md; file merged. HTTPRoute retries in v1.7 taken from the ledger | partly |
| kubernetes.md:77 ReferenceGrant | applied | v1 is served in the v1.7.1 CRD; v1beta1 before v1.5 taken from the ledger | partly |
| kubernetes.md:218 VPA Auto | applied | Recreate and InPlaceOrRecreate; Auto is deprecated | yes |
| ml-infra.md:100 TorchServe | applied | README says no longer maintained | yes |
| ml-infra.md:103, 178 TF Lite | applied | LiteRT, old name kept in brackets | yes |
| edge-serverless.md:136 CPU | changed | paid default is 30 s and the maximum is 5 min | yes |
| edge-serverless.md:145-147 Next.js | changed | Proxy runs on Node.js; Vercel also deprecates runtime = "edge" from Next.js 16.3 | yes |
| docker.md:4 | changed | version number removed | local CLI |
| docker.md:20 Bun | applied | 1.5; tag exists on Docker Hub | yes |
| docker.md:52, 58, 141 Python | changed | 3.14; 3.13 is security-only | yes |
| docker.md:71 Go | changed | 1.27: go.dev lists 1.27.5. The ledger's 1.26 came from a local binary | yes |
| macos-system-approvals.md:33 | applied | --global-disable, old name kept | local man page |
| repo-bootstrap.md:23 (brief) | applied | now a failing check that prints the retarget command; no prefix, draft or comment. Read from enforce-pr-target.yml | yes |

## Errors found outside the ledger

| File | Correction | Source opened |
|---|---|---|
| sre-foundations.md | 14.4x burn empties a 28-day budget in about 2 days, not 2 hours; 6x pages, 1x over 3 days is the ticket | yes (Google SRE Workbook) |
| branch-lifecycle.md, local-gc.md | The dirty check ignored untracked files and then used worktree remove --force. Now counts untracked files, no --force; paths with spaces work | n/a, audit loop run |
| kubernetes.md | The Gateway example rejected its own cross-namespace route: added allowedRoutes. The ApplicationSet template lacked name, project and repoURL | allowedRoutes yes, ApplicationSet no |
| iac.md | The encryption example used an undeclared key provider; the drift job had no runner or init, and now uses the wrapper's exitcode output | yes |
| ci-cd-deploy.md | The environment protection YAML was not valid workflow syntax; only one required reviewer needs to approve | yes |
| edge-serverless.md | Lambda@Edge viewer timeout is 30 s, not 5 s | yes |
| ml-infra.md | KEDA removed metricName; a pod metric cannot wake a service scaled to zero | changelog |
| docker.md | distroless Debian 13; cosign attest lacked its key; the secret example mounted an .npmrc as a bare token | distroless and cosign yes |
| package-release.md | bun publish cannot create provenance | yes |

## Merged or deleted files

container-build-rules into docker, deployment-pipeline-rules into ci-cd-deploy, infrastructure-code-rules into iac, kubernetes-basics into kubernetes, sre-basics into sre-foundations. infrastructure-preflight and delivery-boundaries into SKILL.md. DEVOPS-AUTH-01 moved to SKILL.md. The unimplemented "cxc worktree gc" specification was removed from local-gc.md.

last-verified stays 2026-09-09: the ledger did not verify agent-pr-intake.md or most of repo-bootstrap.md, and neither did this pass.

# Applied: security

# Applied: security slice (2026-12-26)

Scope: plugins/codexclaw/skills/dev-security in the draft copy. Line numbers are those of the ledger.

| Row | Result | Reason | Source opened |
|---|---|---|---|
| agentic-ai-security.md:1,7-65 | applied | All ten entries rewritten: official title plus matching threat, failure and mitigation. Old exfiltration, output handling, monitoring and resource abuse content moved to ASI02, ASI05, ASI10 and ASI08 | yes, list and entry pages |
| llm-supply-chain.md:5,139 (003_audit) | applied | ASI references remapped to 01, 02, 04, 06 | yes |
| llm-supply-chain.md:58 | applied | datetime.now(timezone.utc) | yes |
| llm-supply-chain.md, new | added | OWASP published a 2026 LLM list that the ledger missed. All ten IDs mapped, with the year | yes |
| mcp-supply-chain.md:4 | applied | Date-based protocol revisions, current 2026-07-28 | yes |
| mcp-supply-chain.md:15-22,158 | applied | Official MCP01:2025 to MCP05:2025 titles with matching controls. The list is still a beta | yes |
| mcp-supply-chain.md:15-22, missing rows | applied | MCP06:2025 to MCP10:2025 added | yes |
| mcp-supply-chain.md:24 | applied | AST and ASI lists separated | yes |
| owasp-top10.md:10-37 | applied | SSRF added to A01, plus CSRF, which the 2025 list also places there | yes |
| owasp-top10.md:234,264 | applied | Official A08 and A09 titles | yes |
| owasp-top10.md:91-94 | changed | Current action SHAs and Node 26. Test and publish are separate jobs so only publish has id-token. Unpinned npx license-checker removed | yes |
| static-analysis.md:23 | applied | p/owasp-top-ten returns 200, p/owasp returns 404 | yes |
| static-analysis.md:59-64 | changed | CodeQL v4.39.7 by SHA, language matrix with build-mode | yes |
| static-analysis.md:73-81 | applied | Flat config, run with ESLint 10.17.0 and plugin 4.2.1 | yes |
| static-analysis.md:108-109,122,166 | applied | gitleaks git and dir, run with 8.30.1 | CLI help |
| static-analysis.md:146-153 | changed | Workflow uses pinned pipx tools, so setup-node and setup-python are not needed | yes |
| supply-chain-sbom.md:38 | changed | Newest version both sides support. CycloneDX 1.7 and SPDX 3.0 are current. npm 11 writes 1.5 and 2.3 | yes |
| supply-chain-sbom.md:99 | applied | poetry check --lock && poetry sync | yes, for sync |
| 05-security-review.md:67, 03-runtime-controls.md:43 | applied | dev-design section numbers removed. Stale section numbers of other skills removed too | local files |

## Found outside the ledger

| File | Fix | Evidence |
|---|---|---|
| static-analysis.md | Semgrep needs --error, otherwise findings exit 0 and the gate never fails | ran both, exit 0 and 1 |
| static-analysis.md | pip-audit without an argument audits the active environment. Name the requirements file or project | CLI help |
| static-analysis.md | CI called gitleaks without installing it. Uses the v8.30.1 container | image tag found |
| mcp-supply-chain.md | The docker example lacked -i, so a stdio server could not read input. It also exposed the secret in process arguments | docker and Codex docs |
| mcp-supply-chain.md | Codex example added (env_vars, enabled_tools). Claude Code uses mcpServers | both docs |
| supply-chain-sbom.md | SLSA level text was from an old version. Now 1.2 Build L1 to L3 | slsa.dev |
| supply-chain-sbom.md | Cosign signs a digest, not a tag | Cosign README |
| 04-agent-integrity.md | Package hallucination numbers corrected to at least 5.2% and 21.7% | arXiv 2406.10279 |
| language-quirks.md | Object.assign example replaces one prototype. Only a recursive merge reaches Object.prototype | ran in Node |
| agent-skill-integrity.md | Official AST titles, AST06 body now about sandboxing, and the file is linked from SKILL.md | project README |

Removed: references/01-threat-model.md (steps are in SKILL.md), and the IDs SEC-THREAT-01, SEC-ANTIPATTERN-01 and SEC-SKILL-INTEGRITY-01, which nothing else used.

# Applied: backend

# Applied: backend slice (dev-backend, dev-data, dev-architecture)

Date 2026-12-26. "Opened" means the cited primary source was opened again in this lane.

## Ledger rows

| Row | Decision | Reason | Opened |
|---|---|---|---|
| dev-architecture barrel-discipline.md:96 | changed | ESLint 10 dropped .eslintrc. The old no-restricted-imports pattern also misses ./auth (tested), so tested dependency-cruiser rules replace it | yes |
| dev-architecture barrel-discipline.md:40, 43, 46 | applied | webpack guide, plus an esbuild bundle that dropped unused export * modules. The same claim is fixed in 02-import-structure.md | yes |
| dev-architecture circular-dependencies.md:22 | applied | Flat config with eslint-plugin-import-x, rule tested on ESLint 10.17. Older setups stay supported | yes |
| dev-architecture circular-dependencies.md:34-35 | applied | importlab is archived. Replaced by import-linter, tested | yes |
| dev-architecture circular-dependencies.md:38 | applied | The grep could never match. Replaced by pylint cyclic-import, tested | no (POSIX page). Follows from grep -n output |
| dev-backend 01-backend-setup.md:35 | applied | Node 26 Active LTS, Node 24 maintenance | yes |
| dev-backend api-lifecycle.md:55 | applied | Header is RFC 9745 section 2 | yes |
| dev-backend api-lifecycle.md:62, 215 | applied | RFC 9110 | yes |
| dev-backend api-lifecycle.md:93 | changed | use() works on Express 4 and 5 and needs no wildcard. Tested on 5.3 | yes |
| dev-backend caching.md:138 | applied | Worded as poor advice, per 003 | yes |
| dev-backend llm-integration.md:4, 136, 141 (AI SDK) | applied | Output.object for v6+, generateObject kept for v5 | yes |
| dev-backend llm-integration.md:104, 145, 172 (models) | changed | Model IDs moved to configuration, with provider links and dated examples | yes |
| dev-backend llm-integration.md:101, 111, 141 (LangChain) | applied | with_structured_output and response_format | yes |
| dev-backend llm-integration.md:4, 115, 136 (LlamaIndex) | changed | Version removed. The AgentWorkflow signature was checked in source | yes |
| dev-backend llm-integration.md:81, 230 (Chroma) | applied | Filtering exists, and a server and Cloud exist | yes |
| dev-backend ml-serving.md:4 | changed | Versions removed, "read the installed version" instead | PyPI yes, CUDA page no |
| dev-backend ml-serving.md:42, 192 | applied | TGI archived 2026-03-21 | yes |
| dev-backend ml-serving.md:67 | changed | torch.export.load plus move_to_device_pass. .eval() raises on the loaded module (tested on CPU) | yes |
| dev-backend ml-serving.md:116 | applied | get_running_loop | yes |
| dev-backend mobile-api.md:81 | applied | UNREGISTERED, HTTP 404 | yes |
| dev-backend mobile-api.md:193 | applied | EncryptedSharedPreferences deprecated | yes |
| dev-backend observability.md:29, 51 | changed | The exporter reads OTEL_EXPORTER_OTLP_ENDPOINT itself. Passing it as url would skip /v1/traces | yes |
| dev-backend observability.md:232 | applied | FID removed | yes |
| dev-backend node.md:60 | applied | z.email(), Zod 3 form kept in a comment. Tested on 4.6.7 | yes |
| dev-backend python.md:33 | changed | Ruff infers the version from requires-python, so no fixed number | yes |
| dev-data 01-ingestion-pipelines.md:62 | changed | The ledger's license claim is wrong for the default package. PyPI dbt 2.0.20 is proprietary, dbt-oss is Apache 2.0, dbt-core is v1 | yes |
| dev-data governance.md:56 | changed | Split into the lookback (7024) and the 24-month records (7101) | yes |
| dev-data ml-pipeline.md:54, 57, 145 | applied | name= replaces artifact_path | yes |
| dev-data ml-pipeline.md:175 | changed | Version removed | yes |
| dev-data streaming.md:32 | applied | Java class name, librdkafka name, and the group.protocol=consumer case | yes |
| dev-data tools.md:31, 38 | applied | Polars 2 streams by default and does not keep order | yes |
| dev-data tools.md:101 | applied | .pl(). In DuckDB 2.0.1 .arrow() returns a RecordBatchReader (tested) | yes |

No ledger row was rejected. The dev-security rows belong to another lane.

## Found in this lane

| File | Change | Basis |
|---|---|---|
| circular-dependencies.md | dpdm --circular exits 0 on a cycle. The gate form uses --exit-code circular:1 | tested |
| circular-dependencies.md | pydeps --no-output --show-cycles printed nothing and exited 0 on a cycle. Removed | tested |
| circular-dependencies.md, dev-architecture SKILL.md | madge reports no cycle through path aliases without --ts-config | tested |
| 02-import-structure.md | "No cycle may exist" contradicted the baseline rule ARCH-CONFORMANCE-01 | internal |
| barrel-discipline.md | It banned the feature entry file that 02-import-structure.md allows | internal |
| api-lifecycle.md | 30 September 2026 is a Wednesday. oasdiff exits 0 without --fail-on. Sunset must not precede Deprecation | 003, tested, RFC 9745 section 4 |
| caching.md, 04-production-delivery.md | Example TTL and pool sizing contradicted the tables. Write-through is not atomic | internal |
| ml-serving.md | A failed batch left callers waiting forever. The GPU check moved to /ready | code reading |
| mobile-api.md | Night push needs separate prior consent (Article 50(3)). The hour used the server time zone. Failed offline changes were deleted | law.go.kr through a search summary only, time code tested |
| observability.md | Log fields trace_id and span_id. histogram_quantile needed rate and sum by (le). ESM loader flag | OTel docs opened, PromQL from knowledge |
| llm-integration.md | Native structured output first, instructor.from_provider, sanitizing does not stop prompt injection | provider docs and README opened |
| database.md | EXPLAIN ANALYZE executes, Seq Scan is not always bad, concurrent index builds. uuid-ossp removed because gen_random_uuid is built in | PostgreSQL docs opened |
| python.md, node.md | Session concurrency note, response shape in the test, requestId in the 500 body, unsupported Vitest speed claim removed | internal, Vitest page opened |
| 01-ingestion-pipelines.md | Staging models filtered nulls silently. Watermark overlap and reconciliation corrected | dbt staging guide opened |
| ml-pipeline.md | dvc pull downloads, dvc checkout only restores the cache | from knowledge |
| architecture.md, process-isolation.md, resilience.md | Private names and an outdated project skeleton removed | internal |
| references/core/security.md | Deleted. It was an unreferenced redirect | grep |
| dev-backend/scripts/ | Deleted. It was an older copy of dev-scaffolding/scripts/scaffold-audit.sh and nothing referenced it | diff, grep |

