# Changelog

All notable changes to codexclaw are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[semantic versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.7.0] - 2026-12-31

### Added

- **`dev-design` has eight rules for how an app behaves in use.** They cover what no capture shows: a field that takes text where it stands, a keyboard with a way out, one input at a time, search that opens in place, one header for all sheets, a budget for header actions, a new chat that is the same screen as a running one, and permission questions that are asked once. Each rule ends in a test on the running app. The sources are linked, and the text says where Apple and Material differ and which number is our own. See `references/build/interaction-craft.md`.
- **The skill sends an agent there.** For an app in which people type, search, chat, open sheets or grant permission, `SKILL.md` asks for the rules before building and for the tests afterwards, also for a small fix.
- **Defaults that cause these defects** in React Native, React Navigation, SwiftUI, UIKit, Compose and Flutter are listed in `references/stacks/mobile-native.md`.

### Changed

- **Nine older references of `dev-design` are shorter**, to stay inside the limit for reference text. Every named rule is kept. Repeated explanations, duplicate checklists and some template numbers for landing pages are gone. A tip to use `transition-all` and one to set group labels in 10 px contradicted the skill and were corrected.

### Not tested

- The rules were tried on web prototypes of one phone app, in a desktop browser. No phone, no on-screen keyboard and no native app was tested.

## [0.6.0] - 2026-12-31

### Added

- **Zero-dependency mechanical discipline CLI (`cxc lint`, `cxc correct`, `cxc pr-wait`)** shipped inside `plugins/codexclaw/` with zero `node_modules`:
  - `cxc lint --files|--check|--exports|--lower`: lexical comment/wrapper/re-export/test-slop/explicit-`any`/polling-loop linter, production-only unused-export and cycle/boundary checker, and shrink-only file/function/type-cycle baselines.
  - `cxc correct --check` and the new `cxc-correct` skill: 2-occurrence recurring-mistake promotion loop verified by 8 red/green correction fixture pairs (`CORR-001` through `CORR-008`).
  - `cxc pr-wait`: head-SHA-bound pull request readiness waiter with `--stable 2`, `mergeStateStatus` enforcement, and paginated GraphQL unresolved review-thread checks.
- **Dual-Policy Trusted Base CI & repository hardening**:
  - `.github/scripts/run-trusted-base-policy.mjs` evaluates candidate trees with base-branch policy first and runs candidate probes in isolated child processes with parent-only judging.
  - Structural per-job `ci.yml` and case-insensitive strict `tsconfig` anti-tamper in `.github/scripts/check-diff.mjs`, strict `npm run typecheck` across all 9 components and the GUI, 35/35 SHA-pinned GitHub Actions, 12/12 `persist-credentials: false`, `.github/CODEOWNERS`, and `.github/dependabot.yml` (3-day cooldown).
- **Reproducible skill routing and lift evaluation**: `plugins/codexclaw/scripts/run-skill-eval.mjs` and gate-verified `plugins/codexclaw/skills/evidence.json` (isolated Codex CLI 0.180.0 runs: 24/24 routing, 90% -> 100% workflow rubric, 58.34% -> 100% code-review defect recall).

### Changed

- **Skills trimmed from 25 to 23**: retired `dev-scaffolding` (folded into `dev-architecture` / `dev-backend`) and `lunasearch` (folded into `search/references/parallel-search.md`), added `correct`, enforced a hard `<= 7,900B` `SKILL.md` budget for Codex's 8 KB cutoff (`dev/SKILL.md` reduced from 11,267 B to 7,761 B), and narrowed implicit invocation to 5 eval-proven skills.
- **Compact PABCD planning & monotonic `workClass`**: `cxc plan init` defaults to a single `000_plan.md` (`--phases 0`, `--research inline|separate|skip`), `pabcd-state` persists monotonic `workClass` across transitions, and `plan-gate` fails closed on unfilled Markdown-formatted class placeholders.
- **Repository debloat & governance**: purged 1,366 obsolete historical devlogs (`73.38 MB -> 505 KB`, Markdown-only `1.0 MB` budget), applied the Orca 7-Whitelist test keep bar (`229 -> 126` test files, `-13,124` lines, `2,244` tests passing with 0 failures), and embedded the 5-layer pyramid, Orca 7-Whitelist, and 6 instruction-injection heuristics in `AGENTS.md` and core skills.

## [0.5.0] - 2026-12-27

### Skills

- **`dev-design` plans a page around one subject.** The subject goes on from scene to scene and really changes, made with any tool from 3D to code. Every scene is composed anew and is as finished as the opening. Pages of only still pictures and pictures that are only enlarged are avoided, and "one picture per section" is gone from the asset reference. The survey of the trade gives facts, and each version feels very different from the surveyed sites.
- **`dev-design` fixes the placement of all three openings in the plan.** Before anyone builds, the plan says for each where the title stands, how large it is, how it meets the subject and where sentence and action stand. The three differ clearly, and never do all three share the scale of the subject, a light or dark ground, or the medium. A title at the left with sentence and action stacked under it is used only if the brief asks for it. The bare openings are compared side by side before any polish. `scripts/placements.mjs` helps with that. On 54 recorded openings it named 17 such columns, 16 of them right, and missed 2.
- **Warnings of `check.mjs` are cleared by a person or by an agent that neither built nor coordinated the page.** A reason written into the page no longer removes the warning about a system face. It is printed with it.
- **`dev-design` has a finishing step.** The whole scroll stands on one sheet, the builder writes down what looks unfinished and repairs it, and an agent that did not build the page does the same. `scripts/scroll-sheet.mjs` makes the sheet and prints where the subject stands at every position. If time ends, fewer versions are handed over and the missing one is named.
- **`dev-design` chooses the typeface from a picture.** `scripts/type-sheet.mjs` sets the real headline in faces drawn at random from a public catalogue and in those you name, and reads from each file which characters it lacks. The reference `typeface.md` tells how to compare, where to look, how to subset and embed, and how to prove that no fallback is shown. Neither recommends a family. The ranking of Korean web fonts was removed.
- **`dev-design` has a guide for a subject that holds or travels through the scenes**, with code for the parts that go wrong. Phones, reduced motion and pages without script keep a finished picture in every scene.
- **`check.mjs` notices more.** A large headline in a face that the page never loads is a FAIL. A system face, an embedded face that no text uses, and a page whose only picture is a few simple SVG shapes are warnings.
- **`dev-design` tries rules for the first screen.** They did best in one small test, and their effect is not proven.

### Fixed

- **Blend modes for cut-outs** in `dev-design` were reversed: `screen` fits a dark page and `multiply` a light one.

## [0.4.0] - 2026-12-26

### Upgrade notes

- **Name the skill you want**, for example `$cxc-loop`. Since Codex 0.176 the model sees only skill names and locations by default, without the descriptions, so it may not pick a skill on its own.
- **Run `cxc subagents register architect` again** if you registered the architect before, then start a new Codex session. The old role file claimed a read-only sandbox that Codex ignores. An unmodified copy is replaced and a backup is kept. A copy you edited is left alone and reported.
- **Six old skill names are gone.** They only redirected and showed up as duplicates in the skill picker.

| Removed | Use |
|---|---|
| `cxc-orchestrate` | `cxc-pabcd` |
| `cxc-goalplan` | `cxc-loop` |
| `cxc-skill-hub` | `cxc-dev` |
| `cxc-dev-frontend` | `cxc-dev-design` |
| `cxc-dev-uiux-design` | `cxc-dev-design` |
| `cxc-dev-diagram-viewer` | `cxc-dev-visualizer` |

The commands `cxc orchestrate` and `cxc goalplan` still work.

### Skills

- **Shorter start.** Most skills now put the working steps in `SKILL.md` and open other files only when a step needs them.
- **Corrected facts.** Commands, versions and examples were checked against their sources in December 2026, among them GitHub Actions, Kubernetes, the OWASP lists, Vitest, k6 and AI libraries. Links to files and sections that no longer exist are fixed.
- **Subagents.** The text now says that a child inherits the sandbox of its parent and that read-only is an instruction. It also covers goal tools that Codex loads on demand, and Persistent mode.
- **`dev-design`** has a shorter route to the first build. `scripts/check.mjs` runs all of its checks with one command and lists what did not run.
- **`ast-grep`** can fetch its own binary, and its helper reports line and column counted from 1.

### Commands and models

- **`cxc map` works from an installed plugin.** It needed a repository checkout before. The same folder now gives the same map in every run. The claim that it ranks files with PageRank is removed, because the shipped packages never ran it.
- **Current models.** The V1/V2 status in the dashboard and the CLI, and the fallback list of the Discord bot, name the models in the Codex 0.180.0 catalog. To use another model, type `/model <id>` in Discord or run `cxc subagents set <role> --mode model --model <id>`.

### Dashboard and documentation site

- **Security fix.** The development dashboard (`cxc gui`) no longer accepts requests from other pages served on your own machine (another `localhost` port). Before, such a page could change its settings.
- The dashboard moved to React 19 and Vite 8, and the documentation site to Astro 7.5.

### Contributing

- The pull request checks run on `pull_request`, with fewer permissions. A pull request that does not target `dev` gets a failing check that explains how to change it.
- New `SECURITY.md` with a private way to report a vulnerability, and new `CONTRIBUTING.md`.

## [0.3.0] - 2026-12-25

### Upgrade notes

- **Restart Codex.** Sessions that were open during the upgrade keep the old hook list until they restart. The old hook commands exit without doing anything.
- **The first `cxc chat search` builds the recall index again**, once. On a large history this takes a while. The old `recall/index.sqlite` stays on disk for older builds, and you can delete it once none use it.
- **`P>A` needs a `research` field.** For a small change, add `"research":{"size":"skip","reason":"<why no research is needed>"}` to the attestation. Otherwise name the research record.
- **Saved subagent settings are no longer applied for you.** The settings stay on disk. The main agent reads them with `cxc subagents get <role>` and passes model, effort and prompt to each spawn. A forgotten setting means that the child inherits the session's model.

- **A cycle that 0.2.48 left open keeps its work phase.** If the old files do not say which one it is, the commands stop and ask you. Record the answer with `cxc loop cycle-work-phase --work-phase <id>`.

### Breaking changes

- **No lifecycle hooks.** The manifest declares `"hooks": {}` and Codex starts no codexclaw process for a command, edit, prompt, session start or stop. There is nothing to approve after an install.
- **The automatic protections ended with the hooks.** Among them are the blocks on memory writes, on deleting managed worktrees and on git writes outside the bound worktree, the denial of an early goal completion, the subagent recursion guard, and the stop caps. The [hooks page](https://lidge-jun.github.io/codexclaw/reference/hooks/) lists every one with what remains, and an optional permission profile.
- **Nothing appears or continues on its own.** Recall context, interview prompts and phase reminders are no longer injected. A finished background job no longer wakes the agent. Codex's native goal continues a loop.
- **Removed commands.** `orchestrate` typed as a chat command, `cxc hooks`, `cxc config interview`, `cxc memory allow-write`, `cxc evidence`, `cxc bg on|off|status` and the review-round command. `cxc bg on|off|status|removal` and `cxc memory allow-write` exit 1 and say what to use now. `CODEXCLAW_PABCD`, `pabcd.enabled` and `CODEXCLAW_RECALL_MAINTENANCE` have no effect.
- **`cxc freeze` verifies its session.** It refuses another session's id, and a plain terminal has to pass `--session cli` or the id of a session stored in that directory.
- **`P>A` refuses a plan without a `research` entry.** See Added.
- **A PR record no longer completes a loop.** Every work phase closes through D and every criterion needs evidence, which may be the PR URL.
- **`cxc loop init` protects open work.** It refuses to replace an open cycle or an unfinished plan. `--supersede "<reason>"` gives up an unfinished plan and records why. New plans cannot declare schema version 2 or later, because no command records the final review that those versions need.
- **`dev-design` dropped its ready-made looks.** 18 files of style menus, preset values and finished compositions are gone.

### Added

- **Loop commands.** `cxc loop status` prints the phase, the active work phase, the unmet criteria and the next command. `cxc loop finish` prints `LOOP DONE` only for a complete plan, and otherwise exits 1 with the reasons. Inside Codex, `cxc` commands that change state find and verify the session themselves, so `--session` can be omitted.
- **Research before the plan.** A standard plan sends two read-only lanes together, a deep one three or four. The record names each lane, the opened sources, the alternatives and the decisions that changed. Lanes are explorer subagents or, when installed, `aside exec` in the background. The check proves that a complete record exists. It cannot prove that a source was read or that a lane handle is real.
- **`cxc bg drain`.** It returns the finished jobs of the current session. Jobs of other sessions appear as a count, and only `--adopt` takes them.
- **Lane council.** `check-lane-packet.mjs --council` reviews a packet set before a fan-out, after [Quorum](https://github.com/tryquorum/quorum). It rejects an objective that another lane already has, and holds a near copy, a lane without an objective, and a lane whose text asks for merge, push, a PR, deploy, release, publish, send, destroy or pay without declaring it. It reads English and Korean. Exit 0 is pass, 2 is hold, 1 is invalid or rejected, and `--json` carries stable rule ids. Packets gain an optional `authority.outbound` list. The check is advisory, and the coordinator runs it (#338).
- **Interview records.** `cxc scan record --asked/--answer` stores the questions and replies that a hook used to capture.
- **Design process.** For a new page or an open layout, `dev-design` starts from one scene or fact of the product, compares three layouts with the usual one, studies one reference and goes through two to four critique rounds with an agent that did not build the page. App screens and small fixes have a shorter reading list.
- **Scroll guidance.** `scroll-interaction.md` covers the 2026 browser status, visible base states, reduced motion, anchors under sticky headers, performance and pinned sections. `motion.md` describes cutout clips. Scroll effects are optional.
- **SEO and AI search guidance.** `seo-baseline.md` is rewritten from 2026 vendor guidance and studies. It covers server-rendered facts, structured data, separate search and training crawlers, and IndexNow.
- **Design lint.** The new `seo-lint.mjs` checks metadata, structure, JSON-LD, crawler access and sitemaps. `ui-lint.mjs` checks scroll effects, and with `--render` it fails text that stays invisible with reduced motion or JavaScript off. FAIL is reserved for objective breakage.

### Changed

- **The architect is consulted only when needed**, for a plan that changes a contract, a stored data format, a security boundary or module ownership, or when you ask. It comes after the research. The independent audit is still required.
- **`cxc doctor`** reports the state of the recall index and no longer checks hook trust.

### Fixed

- **Recall index isolation.** The chat index now lives in `~/.codexclaw/recall/index-v3.sqlite`, one file per schema. Until now every build shared one file and replaced what another schema had written, so an older codexclaw or a sibling plugin could empty it. `cxc chat index --rebuild` refuses an index with a newer schema, and `cxc doctor` suggests a rebuild only for a damaged one. A `--no-refresh` search on an empty index falls back to the raw scan with a warning.
- **`--help` changes nothing.** `cxc reset --help` deleted the session state, and `plan init`, `state sync`, `state migrate`, `config set`, `service install`, `bg cancel` and other commands also ran with `--help`. Every `cxc` command now prints its usage instead, and refuses an unknown flag before it writes. `plan init` now accepts the `--slug` and `--date` flags that its help named.
- **Background job results.** A job that finished while its status was being read could be stored as failed. The exit code is now read again before a job is called failed.
- **Loop position.** The work phase of a cycle is fixed at `P>A`, so an open question no longer moves the cycle to another phase. `cxc orchestrate status` reports a damaged state file instead of a clean IDLE.
- **Design skill downstream.** `dev-design` no longer contains references that the noslopdesign sync rejects (#334).
- **Release dispatch.** The Release workflow waits up to 150 minutes for CI and Packed install lifecycle on the exact commit, instead of failing when dispatched right after the merge. A failed, cancelled or missing run still stops the release. Right before publishing, it reads the tag from origin again and stops if a pushed tag moved or was deleted, or if a dispatched version's tag already exists (#332).

## [0.2.48] - 2026-11-21

### Added

- **Work-tool and board slop.** `dev-design` gains FE-DENSITY-01 (32-40px rows, 12px gutters, 6-8px radius for dashboards and admin), FE-NEUTRAL-RAMP-01 (achromatic or cool grays in tools; warm greige only on request) and FE-BENTO-APP-01 (size-class modules sized by content, aligned column ends, one nesting level, one red class). `anti-slop.md` lists the matching tells. `ui-lint` warns on warm neutrals in table pages and, with `--render`, on median table rows above 44px.

## [0.2.47] - 2026-11-21

### Changed

- **dev-design merge.** `dev-frontend` and `dev-uiux-design` are merged into **`dev-design`** (`cxc-dev-design`), with direction, copy, build and audit modes. The old names remain as non-implicit redirect stubs. The subagent surface map sends frontend/uiux to `dev-design`. (#341)
- **Hero alignment.** FE-HERO-ALIGN-01: centered heroes by default; a left-aligned hero needs a counterweight; split 50:50. The anti-center ban is removed and FE-HERO-SPLIT-01 is narrowed to generic boxed screenshots.
- **Color and edges.** FE-COLOR-RESTRAINT-01 keeps controls neutral and puts color only in data and focus. FE-SIDE-ACCENT-01 bans one-sided accent bars. Hangul display tracking and the weight guidance are corrected from the 2026-11-21 survey and owner A/B tests.

### Added

- **dev-design references.** A copy module (process, registers, tells), slop consensus 2026, platform 2026 (Baseline features with guards) and agent action UX.
- **dev-design lint.** `scripts/ui-lint.mjs` and `scripts/copy-lint.mjs` are zero-dependency, with optional `--render` and honest NOT_RUN reporting. Fixtures and `test/design-lint.test.mjs` are included.
- **Korean spec lines.** Spec and fact lines (table cells, definitions, list items, captions) end in nouns ("512GB 이상 권장", "미지원"), never verb endings. `copy-lint` reports `copy-spec-ending-ko`.
- **dev-visualizer.** `scripts/look.mjs` is a render check at 390/1280 with a print pass. Also adds `reference/diagram-types.md` and the VIZ-BRAND-01 brand gate.

## [0.2.46] - 2026-10-31

### Fixed

- PreToolUse advisories reach the model again: the IDLE-EDIT advisory and the SHELL-SUBST-01 advisory of the git write guard, plus the friction gate when that hook is enabled (it lives under `hooks/_deprecated/` and is not installed by default). All three answered with `permissionDecision: "allow"` and no `updatedInput`, which Codex rejects as `PreToolUse hook returned unsupported permissionDecision:allow`: it marks the hook failed and discards the advice. The friction gate also put its advice in `permissionDecisionReason`, which Codex never shows on an allow. All three now send `additionalContext` with no decision, and the tool call runs as before. (#333, thanks @LilMGenius)

### Documentation

- The READMEs and NOTICE (repository and plugin payload) point at noslopdesign as the standalone downstream of the frontend skills and name the reference forms it rewrites. (#312)
- The state layout reference says the legacy-state warning covers only the ledger and goal plans, and points at the `cxc state migrate` dry run. (#305)

### Compatibility

- No hook declaration changed, so no hook retrust is needed beyond the usual install. Hosts that had the PreToolUse advisory hooks marked failed start receiving the advisories after the upgrade.

## [0.2.45] - 2026-10-28

### Added

- dev-uiux-design: an experience audit (evidence ids, personas, journeys, ideal state, a severity-ranked gap ledger and a handoff packet) and universal interface principles distilled from Apple's HIG without Apple-specific visuals. (#327)
- dev-frontend: a WCAG 2.2 AA owner with all 55 A/AA criteria, the six 2.2 additions, a Playwright axe script and verdict rules that forbid conformance claims from automated runs alone; a visual audit loop with a violation ledger, a verifier and pass rule per violation, before/after captures, a closure gate, a PR before/after section and cxc-loop routing. A KWCAG verdict is kept separate: KWCAG 2.2 builds on WCAG 2.1 with 33 inspection items, so it needs its own item list or an explicit mapping (FE-WCAG22-03). (#328)

### Fixed

- WCAG levels and thresholds stated wrongly in both skills: reduced motion labelled AA (it is AAA 2.3.3), large bold text at 18.5px (18.66px), Lighthouse score used as an accessibility pass, unconditional 3:1 borders, and target size without the 24px AA floor. Stale "SKILL.md §12/§14" references now link to the sections that hold those rules. (#329)

### Compatibility

- Skill and documentation changes only. No hook declaration, CLI command or component behavior changed, so no hook retrust is needed beyond the usual install.

## [0.2.44] - 2026-10-26

### Fixed

- IDLE Stop now releases on an open user decision when an unmet criterion waits on that decision. Stop counts a criterion as waiting only when a decision-waiting work phase lists it in `criteriaIds`, and no CLI could set that list, so a criterion added with `add-criterion` kept every Stop blocking with "Waiting on: work-phase … awaits decision …". `cxc loop link-criterion --session <id> --work-phase <id> --criterion <id>...` links criteria to an existing pending or in-progress phase; `loop add-work-phase --criterion <id>`, `loop ask --criterion <id>` (with `--work-phase`) and the steering `add-work-phase` op's `criteriaIds` link them when the phase or question is created. When every remaining phase waits but a criterion is unlinked, the Stop block names it and prints the link command. A linked criterion still has to be met with evidence for the E8 completion check; a `pr-record` waives it as before. (#314, #317)
- `cxc loop pr-record` refuses a checkout that holds no state for the session. The completion gate reads the record from the session's own checkout, so a record written from a fresh clone or another worktree reported success and was never read; the refusal names the missing state file and `--cwd`. (#316, #319)
- Version skew is now named instead of silent. A record carries the `cxcVersion` that wrote it; a completion denial that meets a record from a newer cxc (schema above 1) says which build wrote it, which build is running, and the update path (`codex plugin marketplace upgrade codexclaw`, re-approve the Modified hooks, open a new thread). An unknown `cxc loop` verb says the same, for skills newer than the installed CLI. A 0.2.42 install cannot learn this retroactively: its gate ignores `pr-record` records, and the README update section and the loop runtime reference say to upgrade that host. (#316, #319)
- A repository that forbids committing plans can now pass SOURCE-DELTA-01 on a docs-only roadmap cycle. `CODEXCLAW_PLANS_DIR` or config `state.plansDir` (absolute) moves only the devlog, and with it every plan unit, to `<plansDir>/<project id>` outside the checkout; `cxc devlog path --explain` names the source, and a destination inside the checkout or behind a symlink is ignored with a warning. On entry to B the session records the plan unit bound at P>A by canonical path and a digest of its numbered plan docs (other files, including codexclaw state under a broad unit, never count), and B>C accepts a changed digest like a changed source, on both the CLI and chat paths. The ledger row for that edge records `planDelta: { path, before, after }`, and a refusal names the unchanged plan unit. Plans hidden from git inside the checkout (local mode, an ignored symlink) count the same way. A repository that commits its plans behaves as before: a plan edit there is already a source change. (#315, #318)
- Follow-ups to the #315 plan delta: a plan unit counts as B>C evidence only when it is a direct child of a non-symlinked `<devlog>/_plan`; a unit that is itself a symlink (plans in an excluded scratch folder) still counts unless its target is a filesystem root or contains the checkout or the plan root. A C>B rework re-checks the attested unit and its target. An unrelated directory edited during B no longer passes SOURCE-DELTA-01. `cxc state migrate --apply` in external mode with `CODEXCLAW_PLANS_DIR` or `state.plansDir` now moves legacy plans into the configured plans directory instead of skipping every one as a symlink hazard, and skips them when the plans directory is itself a symlink. (#315, #320)
- The SOURCE-DELTA-01 refusal now names the plan unit as a way through. With a bound unit it says a changed bound plan unit counts as this B's work and that a read-only research cycle can write its result as a numbered doc (for example `040_survey.md`) in that unit's path instead of touching a tracked file; without one it says a unit counts only when it sits directly under `<devlog>/_plan`. Both the CLI and chat B>C paths use the same text. New tests pin the case from the report: a research doc added during B next to `000_plan.md` and `010_phase1.md`, in a `devlog/_plan` unit hidden by `.git/info/exclude` (repo mode) or by local mode, satisfies B>C on both paths, and a non-numbered `survey.md` does not. (#321, #322)

### Compatibility

- No hook declaration changed, so no hook retrust is needed beyond the usual install. Plan-unit evidence for SOURCE-DELTA-01 applies to cycles that enter B after the upgrade; a session already in B keeps its old baseline until it re-enters B.

## [0.2.43] - 2026-10-22

### Fixed

- Review follow-ups to the recall budget (#306, #308): an index that is already over budget now evicts before admitting new sessions, so the newest work is searchable right after `CODEXCLAW_RECALL_MAX_MB` is lowered; the trimmed-history search warning uses a session's last activity instead of its rollout creation date; `cxc chat index --compact --status` compacts instead of only reporting; the doctor `memory-footprint` check follows the configured recall budget, warns when its walk was cut off at the entry cap, and names a repair for the area that actually overflowed. (#309)
- The recall index budget is now enforced even when nobody searches. SessionStart launches one detached maintenance pass per 12 hours across all processes (stamp and create-exclusive lock under `recall/`, token handed to the child, stale after 30 minutes), only when an index exists; it waits 30 seconds off the startup path, then refreshes, evicts and compacts, and records before/after sizes. An idle machine does no memory work. `CODEXCLAW_RECALL_MAINTENANCE=off` disables it. On this machine the pass took an index from 15.2 MB to 5.9 MB under an 8 MB budget. (#308)
- Capped messages keep a head+tail window instead of only the head, so the last lines of a long tool output (where errors land) stay searchable. (#308)
- The recall index (`~/.codexclaw/recall/index.sqlite`) no longer grows without bound. One machine's index had reached 410 MB for 84 MB of text, and another 12 GB. It now stays under a byte budget, 48 MB by default (`CODEXCLAW_RECALL_MAX_MB`, minimum 4): stored messages are capped at 4 KB (tool output 1 KB, was 8 KB), a full index records older new sessions as metadata only, and above the budget the least recently active sessions lose their message text until the index is under 80 % of the budget. Freed pages go back to the filesystem (`auto_vacuum=INCREMENTAL`) and the WAL is truncated after each changing refresh. Trimmed sessions stay in the session list, `--scan` still searches them, and a search that reaches them says so. A refresh with nothing new writes nothing. Built from this machine's 844 MB of rollouts the index is 41 MB. (#306)
- Schema v3: the first `cxc chat search` or `cxc chat index` after upgrading replaces an older index by deleting and recreating the file under a lock (O(1); the injection history carries over). Hooks never migrate. `cxc chat index --rebuild` now deletes the file instead of leaving deleted rows inside it. (#306)
- SessionStart reports exhausted memory extraction jobs only when they failed in the last 7 days, so a standing pile (298 on one machine) no longer repeats into every session. `cxc memory status` still shows the whole pile, how much is recent, and how much is inert. (#306)
- The recall SessionStart envelope has a total cap of 2,400 characters (1,400 after compaction); optional status lines are clipped and dropped first, and the recall pointer always stays. (#306)
- A merged or green pull request now counts as the completion record. Work that had already merged with CI green could not complete its goal: SOURCE-DELTA-01 refused B>C because the checkout no longer differed, and GOAL-COMPLETE-GATE-01 then denied completion for the open cycle and the plan's stale receipts. `cxc loop pr-record --session <id> --pr <url>` checks the PR once with `gh` (merged, or open with every check finished and passing) and stores a session-scoped record. With it, the gate accepts completion despite an open cycle, unfinished work phases, unmet criteria or receipt checks, and B>C accepts an unchanged source when the record was made during that B. Unverified subagent work, unreadable state and a structurally broken plan still deny. Hooks read only the local record and never call the network. (#307)
- `cxc state sync` applies a file another machine edited or deleted (a devlog doc, a re-recorded receipt) when the local copy is still byte-for-byte the last synced version, re-checked right before the swap; a locally edited copy is a reported conflict and is never written. This also ends the stops a `core.autocrlf=true` clone caused by committing line-ending-only changes (#302).

### Added (memory)

- `cxc doctor` gains a `memory-footprint` check and `cxc memory status` a `codexclaw store` line (`footprint` and `lastMaintenance` in `--json`): bytes per area of `~/.codexclaw` (recall, projects, backups, skill-cache, sessions), warning above 100 MiB in total or when the recall area is past its budget. (#308)
- `cxc memory prune [--apply]` deletes exhausted stage-1 extraction jobs that finished over 90 days ago. The host never claims threads older than its `max_rollout_age_days` (at most 90), so these rows can never run again. Dry run by default; never younger than 90 days. (#306)
- `cxc chat index --compact` evicts down to the budget and compacts immediately. `cxc chat index --status` and `cxc memory status` (`recallIndex` in `--json`) report the index size on disk against its budget, and SessionStart says so in one line when an index is over budget. (#306)

### Documentation

- Skills, references and the new `structure/80_state_layout.md` describe where codexclaw keeps durable state: plan units under `cxc devlog path`, ledgers/goalplans/evidence under the durable directory `cxc state path` prints, the four modes, the project id, the evidence guard, and the enterprise migration commands (migration is manual). Copy-paste attest examples and the QA receipt command use placeholders for the resolved paths.

### Added

- State root resolver (`state-root.ts`). Durable codexclaw state — the transition ledger, goalplans, evidence, evidence attempts/markers and interview ledgers — now resolves per checkout to one of four modes: `repo` (today's `<cwd>/.codexclaw` and `devlog/`), `local` (same paths, hidden through `.git/info/exclude`), `external` (`~/.codexclaw/projects/<host__owner__repo-hash>/state` and `.../devlog`, shared by every worktree of the repository and kept when a worktree is removed) and `none` (durable writes skipped). `CODEXCLAW_STATE_MODE` and `CODEXCLAW_STATE_ROOT` override; the user config `~/.codexclaw/config.json` takes `state.mode`, `state.root`, `state.ownerAllowlist` and per-repository `state.projects`. Without configuration, repositories owned by `lidge-jun`, `goat-si` or `lidge-ai` stay in `repo` mode, other owners go `external`, git checkouts without an origin go `local`, and plain directories keep `repo`. Volatile state (sessions, caches, friction and render logs, bridge db) stays in the checkout.

### Changed

- The subagent evidence guard and test/QA receipts use the resolved evidence root. A receipt must still be a real, non-empty file inside that root, and the guard now also refuses a symlinked root or any symlinked directory between the root and the receipt.
- `cxc loop init` publishes the plan create-only, so two checkouts of one project cannot overwrite each other's new plan.
- In `local`, `external` and `none` modes `cxc config interview` writes `.codexclaw/codexclaw.json` instead of the committable root file, and a new `.codexclaw/` gets a self-ignoring `.gitignore`.
- `cxc reset` leaves shared external state alone and lists it.
- `cxc plan init` scaffolds units under the resolved devlog (`cxc devlog path`) and prints the absolute `planUnit` to attest when the devlog is outside the checkout; in an explicitly repo-mode repository whose owner is not allowlisted it warns before writing `devlog/`.

### Added (CLI)

- `cxc state path [--json]` and `cxc devlog path [--explain|--json]` print the resolved mode, the reason, and the durable, devlog and volatile directories.
- `cxc state sync [--dry-run]` syncs an external state base that is its own private git repository: snapshot commit, fetch, merge in a temporary worktree (`*.jsonl merge=union`), apply to the live files additively (missing ledger lines appended, new files created exclusively, goalplan files swapped under the goalplan write lock), then push. It never forces, and any other difference stops it before the branch moves.
- `cxc state migrate [--apply]` moves a checkout's legacy `.codexclaw` durable state and `devlog/` into the external layout: dry run by default, identical files count as done, ledgers union-merge, other differences are kept as conflicts, symlinks and git-tracked files are skipped, and it refuses while a session in the checkout is mid-cycle.

### Fixed

- On Windows the state resolver resolved the same repository to two project ids when one path used an 8.3 short name (`RUNNER~1`); it now uses the native realpath.

### Compatibility

- No hook declaration changed, so no hook retrust is needed beyond the usual install. The first `cxc chat search` or `cxc chat index` after upgrading recreates the recall index once (schema v3); after that, SessionStart may start the detached maintenance pass described above, which `CODEXCLAW_RECALL_MAINTENANCE=off` disables. Repositories owned outside the allowlist resolve durable state to `external` mode; `cxc state migrate` moves legacy state and is never run automatically.

## [0.2.42] - 2026-10-09

### Added

- A prompt layering standard (`structure/70_prompt_architecture.md`): six layers from guard code to references, a placement test for any rule, one owner per rule, and size budgets per layer. `scripts/check-prompt-architecture.mjs` runs inside `gate.mjs` and fails on an over-budget description or router, a broken skill link or `#anchor`, or a rule ID defined in two files. Skills already over budget are recorded at their exact size in `prompt-architecture-baseline.json` and may only shrink.

### Changed

- The three core skills are routers again: `cxc-dev` 32.8 → 12.3 KB, `cxc-loop` 11.2 → 4.5 KB, `cxc-pabcd` 12.3 → 5.4 KB. Each rule has one owner; the others point to it. Hosted-CI evidence rules moved to `dev/references/hosted-ci-evidence.md`, PABCD state files to `phase-control.md`, and dated incident notes (including PR #287's observations) to the devlog. Core references shrank 22% (`stacked-prs.md` 28.9 → 16.3 KB, `delegation.md` 28.7 → 19.8 KB, `dispatch-surfaces.md` 21.0 → 14.2 KB); host limits now live in one envelope in `lane-dispatch.md`.
- The SessionStart dispatch card is 1,162 → 380 B: it states the collaboration family and the alias map and points to the resolver cell, which moved to `delegation.md` (a test keeps the two identical). SessionStart now totals 1,655 B in a plain repo and 2,051 B in a managed worktree.
- Every skill now meets the layering budgets. Catalog descriptions say when to use the skill and nothing else (all 29: 11.6 KB → 4.5 KB, longest 228 chars). Sixteen routers (`dev-frontend` 36 KB → 4 KB, `dev-testing` 30 KB → 4.3 KB, `dev-uiux-design` 28 KB → 3.8 KB and so on) keep routing and the rules every use needs and move their procedures verbatim into references of the same skill, each with a row saying when to read it; all SKILL.md files together 448 KB → 110 KB. Deprecated stubs are pointers. The gate baseline now only lists the reader-documents copy that dev-visualizer must keep, and no skill is eligible for a size exception.
- `delegation.md` adds neutral review packets (a reviewer gets the brief and rubric, not an earlier verdict) and separate failure classes for delegated calls (transport, capacity, timeout, child failure), taken from the pstack comparison.
- Always-on prompt text is much shorter. Each SessionStart, UserPromptSubmit and PreToolUse message now carries the current fact, one cue and a pointer to the skill that owns the rule; guard decisions, markers, dedupe keys and caps are unchanged. Measured through the real hook commands: SessionStart 6,640 → 2,437 B in a plain repo (8,192 → 2,833 B in a managed worktree; the remaining 1,162 B dispatch card moves next), a loop request 3,926 → 400 B, the first prompt after compaction 2,408 → 439 B, recall intent 367 → 125 B. Healthy provider-bridge status is now silent.
- `cxc loop` mutations (`init`, `add-work-phase`, `add-criterion`, task and criterion updates) print a one-line receipt instead of the whole plan (about 2.6 KB → 200 B with a long objective); `cxc loop show` and `validate` still print the full plan. Scripts that parsed the old output should call `show`.
- DISPATCH-FORK-LANE-01: when `create_thread` children start with reduced permission, the dispatch docs now describe a same-directory `fork_thread` as the thread route for an independent lane. The fork kept full access on the maintainer's host, but it shares the coordinator's checkout, so the lane creates its own worktree, pins it with `cxc session source`, and passes it as every workdir. The docs also record a `fork_thread` worktree fork that created its worktree but never registered a task, and why routing that lane another way cannot duplicate work, unlike a queued `create_thread`.

### Compatibility

- No hook file, handler or guard decision changed, so no hook retrust is needed beyond the usual install. Scripts that parsed the full plan printed by `cxc loop add-*` or `init` should call `cxc loop show`. Skill text moved: agents that relied on long SKILL.md bodies now read the references their router names.

## [0.2.41] - 2026-10-06

### Added

- WORKTREE-GUARD-04: when a session has bound a source worktree with `cxc session source`, the PreToolUse guard denies git writes (commit, cherry-pick, merge, rebase, reset, checkout/switch, am, revert, push, pull, branch -D/-f/-m) whose repository is another worktree of the same repository, usually the main checkout. The deny names both roots. Unrelated repositories, read-only git and `--abort`/`--quit` stay allowed (#284).
- SHELL-SUBST-01: a backtick or `$(...)` that the shell will execute, including one inside a `sh/bash/zsh -c` payload, is denied when it runs a git write or `gh pr merge/close`, `gh issue close`, `gh release delete` or `gh repo delete`. This applies with or without a binding. Single quotes and quoted heredocs are treated as literal. Other backticks inside double quotes get an advisory (#284).
- `cxc-dev` DEV-SHELL-TEXT-01: generated text such as Markdown, plans and PR bodies goes through `apply_patch`, files, `<<'EOF'` or `--body-file`, never through shell quoting.

### Compatibility

- Both checks run inside the existing `worktree-guard-pretool` hook. Its JSON is unchanged, so this upgrade adds no hook and needs no new trust approval (31 hooks).
- Codex hook payloads do not include exec_command's `workdir`. In a bound session, a git write needs the directory in the command, as `git -C <source> ...` or `cd <source> && ...`. The deny message says so.

### Verification

- 3745 tests, 0 failures (hosted ubuntu CI on #285, 76 platform skips). The new `git-write-guard.test.ts` covers the incident command, nested and `-c` substitutions, quoted heredocs and a real linked-worktree binding. `gate.mjs`, inventory and `check-versions.mjs 0.2.41` pass.

## [0.2.40] - 2026-09-29

### Added

- Codex Desktop sometimes starts threads created by `create_thread` with on-request approvals even when the user's config is full access (openai/codex #33282). A SessionStart advisory now tells the model and the user when an agent-created thread starts that way. An opt-in PermissionRequest hook (`permissions.agentCreatedThreadAutoAllow: true` in `~/.codexclaw/config.json`, off by default) answers those threads' approval prompts, including one-time network requests, only when the user's top-level `config.toml` sets `approval_policy = "never"` and `sandbox_mode = "danger-full-access"`; it never changes the thread's sandbox, never denies, and ignores project-local config. Two new hooks (31 total) need trust approval after upgrade.
- Dispatch guidance: for bounded worktree lanes a full-access coordinator can create a managed worktree and hand a subagent that path as its shell `workdir`, which keeps the coordinator's permission; workers may keep an optional `PROGRESS.md` checkpoint so a replacement can resume from files (#265, guidance only).
- `CODEXCLAW_PABCD=off` (or `on`) and project `codexclaw.json` `{"pabcd": {"enabled": false}}` turn the PABCD hook policy off while keeping the worktree, memory-write, automation-ownership and apply_patch lint guards and recall active. A recognized environment value wins over the project file in both directions (#252).
- When codexclaw creates a project's `.codexclaw` folder, it also writes `.codexclaw/.gitignore` so session state, ledgers and evidence stay out of git; user-authored `rules/*.md` stay committable unless an ancestor ignore rule hides the folder. Existing `.codexclaw` folders are never modified. Lazy creation of session state is deferred (#255, partial).
- Dispatch packets can declare each verifier's write effects (`verifierEffects`), and a pure `verifierPreflight(packet)` reports which verifiers need an isolated copy: under a shared-read packet only a verifier declared read-only runs in the shared tree. Nothing executes a command (#277).
- Interview assumptions carry their source, confidence, consequence if wrong and a status (`proposed`, `open`, `user_confirmed`, `user_rejected`); confirmed and rejected entries need an answer reference, and the plan keeps open assumptions apart from confirmed requirements and rejected ones (INTERVIEW-ASSUME-01, guidance only, #275).

### Changed

- Goalplans can record pending user decisions: `cxc loop ask --session <id> --id <q> --question <text> [--recommendation <text>] [--work-phase <id>]...` links a question the agent already asked to the phases that wait on it, and `cxc loop decide --session <id> --id <q> --answer <text>` records the answer. Linked phases are not runnable while the decision is open; unrelated phases stay ready. When every remaining phase and unmet criterion waits on an open decision, the Stop hook lets an IDLE turn end instead of asking to start another phase; the goal stays active and cannot be completed early. Old plans load unchanged (#262). `cxc loop ask` also takes a repeatable `--option <text>`; when options are given the recommendation must be one of them, the answer stays free text, and `ready --json` and `show` list them.
- The absolute Stop continuation cap (24) now counts per genuine user turn instead of per session, and the release prints one notice per turn (#254).

### Fixed

- A dispatch receipt satisfies its packet only when every required verifier command has a matching result with exit 0 and, when commands are required, no result names another command. Receipts can report `verifierResults[]`; a single legacy `verifierResult` for a multi-command packet reports incomplete (#276).
- Ordinary words (for example "interview", "keep going until", "끝까지 진행해", quoted or fenced examples) no longer inject PABCD phase directives or arm the loop; hints need an explicit codexclaw request such as `cxc-pabcd` or `cxc-loop` (#250).
- The SubagentStop evidence gate no longer blocks Codex's built-in `worker` outside an active PABCD build or check cycle; registered `executor` stays gated while PABCD is on (#251).
- An active native goal without a bound goalplan no longer blocks Stop at IDLE (#253).

### Compatibility

- `receiptSatisfiesPacket` is stricter (#276): a receipt whose one result names a different command than the packet's, even cosmetically (`npm run test` vs `npm test`), no longer satisfies; extra passing checks belong in `commandsRun`. `validateReceipt` now checks the verifier result shapes and `validatePacket` rejects blank or non-string verifier commands.
- Builds older than 0.2.40 drop a goalplan decision's `options` if they rewrite the plan; no schema-version bump signals the new key.
- The two hooks added in this release (31 total) need trust approval after upgrade.

### Verification

- 3737 tests, 0 failures (`npm test`); `gate.mjs`, inventory and `platform-smoke.mjs` pass. Hosted CI and the packed-install lifecycle passed on every merged pull request (#269-#272, #278-#280).

## [0.2.39] - 2026-09-24

### Added

- SessionStart injects a subagent dispatch card. When the collab family is unresolved,
  it gives one Code Mode cell that finds the unique `spawn_agent` helper, identifies V1
  or V2 from companion tools and spawns (V2 with `task_name` and `fork_turns: "none"`),
  stopping before any call if the helper or family is ambiguous. `CODEXCLAW_SPAWN_V1=1`
  prints the exact `tools.multi_agent_v1__*` calls as an override. A dated alias map
  (deepseek, swe2, kimi, sol, luna) is marked verified or unverified against the local
  Codex catalog; full model ids pass through unchanged (#243).
- `subagents_get` returns `spawnArgs` per role and `staleModel` (true, false or null
  with a `staleReason`) from a catalog read bounded to 5 s (#243).

### Fixed

- The subagent-config MCP stdio server handles requests in order and finishes queued
  replies before exiting at stdin EOF.

### Compatibility

- `subagents_get` may take up to 5 s longer while it probes the catalog. The response
  envelope is unchanged; it only gains fields.

### Verification

- 3,609 tests measured locally on macOS; the release run and hosted CI remeasure them.
- The card's resolver cell, run verbatim in a V1 Code Mode session, spawned the
  DeepSeek alias in one cell. V2 is covered by a tool harness only.

## [0.2.38] - 2026-09-24

This is the first published release that contains the 0.2.37 changes: the native
desktop acceptance guidance, the macOS system approvals reference and the `desktop`
criterion surface. 0.2.37 was prepared on main but never published; its section below
still describes those changes.

### Fixed

- The paged-report exporter accepts a complete staged PDF from a headless Chrome that
  writes the file but never exits. It waits until the stage keeps a `%PDF-` header, a
  `%%EOF` trailer and an unchanged size and mtime for 1.5 s, kills the owned process
  tree, and counts the pass only when that kill caused the exit and the stage did not
  change. A child that survives the post-kill grace fails the pass without keeping the
  exporter alive. The text summary now prints each FAIL, BLOCKED and NOT_RUN reason (#240).

### Added

- Paged-report QA warns (P2) when a non-Korean document keeps Hangul or a Korean-format
  date in `@page` content, and reports an SVG label crossed by a connector painted
  after it (P2), using a bounded DOM pass on the final HTML. A failure of that pass is a
  nonblocking note (#241).
- QA validates `artifact-identity.json` for desktop artifact verdicts (bundle tree
  digest, executable, archive, signing, toolchain and goalplan `criterionIds`) and binds
  those files into a typed `artifactManifest` in the QA receipt. A schemaVersion 2+
  final gate requires an identity entry for each non-native desktop criterion (#239).
- `cxc loop add-criterion --surface desktop --presented native` marks a criterion
  proven by inspecting a native surface. At Check it gets a soft, fail-open advisory
  that clears on an explicit native app observation or a viewed declared screenshot (#239).
- `skills/dev-devops/scripts/verify-lipo-command.mjs` judges a candidate lipo command
  by running it against the artifact and a verified thin negative control (#239).

### Changed

- `cxc loop` and `cxc goalplan` validate flags per verb. Unknown, misspelled and
  misplaced flags (including `--surface` outside `add-criterion`), stray positionals,
  missing values and repeated singleton flags fail before anything is written. Every
  value flag also accepts `--flag=value` (#239).
- The paged-report template sizes its contents label column from content, marks the
  running-header literals for translation, and draws chart grid lines before labels.
  DIAGRAM-LAYOUT-01 states that labels paint after the lines they sit on (#241).

### Compatibility

- Scripts that passed a flag a verb ignored, or a space-separated value starting with
  `--`, now fail; use the verb's own flags and `--flag=value`.
- On schemaVersion 2+ plans with a recorded final gate, a QA receipt from 0.2.37 or
  older has no `artifactManifest` and fails the gate while a non-native desktop
  criterion exists. Default v1 plans are unaffected.
- Builds older than 0.2.38 drop `presented` on read and erase it on their next write.

### Decided

- #191: codexclaw does not override the native memory quota guard from a detect-only
  routing signal. The decision and the upstream boundary are recorded in
  `devlog/_plan/260924_issue_sweep_0238/003_issue_191_decision.md`.

### Verification

- 3,599 tests measured locally on macOS; the release run and hosted CI remeasure them.
- Independent plan audits and implementation reviews for every work phase; real
  Chrome and real macOS lipo smoke runs locally.

## [0.2.37] - 2026-09-23

### Added

- A native desktop acceptance reference under dev-devops, reached from the cxc-dev
  routing table: separate UI, runtime, packaging and distribution verdicts, required
  versus achieved evidence levels, ordinary CI versus the release path, baseline
  classes, artifact identity, Tauri/Rust/Swift boundary, WidgetKit, sidecar and
  universal binary checks, menu-bar popup scenarios and a no-local-execution path (#232).
- A macOS system approvals reference: which privacy, Gatekeeper, login item and keychain
  approvals only a person may give, forbidden bypasses, allowed checks, and how to record
  and later close needs_human rows.
- A `desktop` goalplan criterion surface, set with `cxc loop add-criterion --surface desktop`.

### Changed

- `cxc loop init` refuses `--surface` instead of silently storing the default; the
  `--surface=<value>` form is parsed, and a following flag is no longer taken as the value.
- cxc-qa, visual QA, the Check phase and the skill catalog name desktop GUI alongside web,
  TUI, CLI and API.

### Compatibility

- `desktop` is a classification unless a final gate is recorded. Validation on
  schemaVersion 2+ plans with a final gate, and the final-gate spawn guard on any plan with
  a recorded finalGate, make the QA receipt mandatory, as for `web` and `tui`.
- Builds older than 0.2.37 drop `desktop` on read and erase it on their next write. Every
  host that edits such a plan needs 0.2.37 or newer.

### Verification

- 3,528 tests measured locally, 3,525 passed, three platform/environment skips, zero
  failures. Independent plan audit, implementation review and content review completed.
- Render observation for native changes, artifact identity inside receipts and an
  automated tool-usage oracle for `lipo` remain open follow-up work.

## [0.2.36] - 2026-09-22

### Added

- Metadata-only hook invocation observations, separated from stored trust in doctor,
  with session/actor and payload freshness checks. Invocation does not imply handler success.
- A scoped heartbeat ownership guard for native automation tool calls. Foreign,
  ambiguous and child mutations are denied; views remain available. Host-wide
  atomic ownership enforcement remains outside this plugin's coverage (#213).
- Explicit pending lane packets retain provisional creation evidence and refuse
  guessed canonical addresses. Native clientThreadId resolution remains open (#209).

### Fixed

- Lane packet CLI option ordering, missing values and conflicting modes are rejected
  consistently. Legacy dispatch/bound packets remain supported.
- Memory status identifies its jobs-DB observation scope and leaves effective extraction
  routing and startup guard decisions explicitly unknown (#191). No quota bypass is applied.
- Integration tests isolate native Codex homes as well as Codexclaw state.

### Verification

- 3,522 tests measured locally, 3,519 passed, three platform/environment skips,
  zero failures. Independent design and implementation reviews completed.
- Installed hook activation and host-boundary fixes remain separate from unit-test proof.

## [0.2.35] - 2026-09-22

### Fixed

- V1 subagents can carry logical architect roles without an unsupported native
  agent_type field or repeated exception approvals; supported native roles keep
  their own validation. Includes the independently verified #228 compatibility fix.
- PDF checks fail closed on absent tools, process failure and timeout. Every page
  geometry is checked; failed generation preserves previous output and cleans the
  owned process tree. Automated checks remain separate from publication readiness.
- Research gaps bind exact question IDs, source citations resolve to visible notes,
  and translated quotations retain their original wording.

### Added

- Portable research intake and explicit skill/package/source provenance, with
  optional injected retrieval and a network-free source-only route.
- Paired Korean/English genre examples, locale/semantic validation and explicit
  A4/Letter output, plus analytical recipe/instance validation and exact tables.
- Codexclaw-first maintenance and verified Aside downstream port/closure workflow.

### Changed

- Simple static HTML/SVG edits retain source-only review throughout the references;
  saving a file does not trigger a mandatory render or report pipeline.
- Verification: 3,480 tests measured, including 235 focused visualizer checks.
  Hosted platform CI and packed-install checks verify the release revision.

## [0.2.34] - 2026-09-20

Visual verification now costs what the artifact can actually lose.

### Changed

- `cxc-dev-visualizer` replaces the flat render obligation with VIZ-VERIFY-SCALE-01,
  four tiers keyed to how the artifact can fail. An inline visual or a host-rendered
  diagram ships after rereading its source, and so does a small static HTML/SVG page in
  ordinary flow with no runtime data, library or export. A computed result — marks drawn
  from data, connector geometry derived from rendered bounds, a runtime library or
  webfont, an input that changes the output — still earns the full pass, and so does
  anything that leaves the conversation as a file. `DIAGRAM-RENDER-VERIFY-01` keeps its
  ID and procedure and now names the tiers that call for it.
- Two invariants keep the relief honest: an unrun check is never written up as a passed
  one, and a reported or observed defect promotes the artifact to the rendered tier for
  every further fix.
- `DIAGRAM-A11Y-01` splits the same way. The composition decisions — names, heading
  order, text alternatives, non-color meaning, contrast, reduced motion — still apply to
  the smallest inline visual; only the separate inspection pass moves to the tiers that
  already render.

## [0.2.33] - 2026-09-20

A dispatched lane may now run its own loop, and the packet that says so is checkable.

### Added

- `cxc-loop` gains `references/lane-dispatch.md`: the packet a coordinator hands a lane,
  the separate merge grant, and the measured host envelope. LANE-LOOP-AUTH-01 — a leaf
  never opens a goal, a dispatched task owns one and loops when its packet grants the
  objective, criteria and completion condition. LANE-PACKET-01 — the `create_thread`
  prompt is the entire channel, so a packet carries scope, base, branch, authority and
  reporting. LANE-MERGE-GRANT-01 — merge is a separate sentence and may only land the
  lane's own branch.
- `scripts/check-lane-packet.mjs` decides those cases instead of asserting prose: a loop
  without criteria, a merge without its grant, a merge naming another lane's branch, a
  provisional id used as an address, push/PR authority, and write scopes that overlap
  across a packet set after `.` and `..` are normalized. Packets have declared
  `dispatch` and `bound` modes, because a packet cannot carry an address that creation
  has not returned yet.
- `scripts/check-host-bounds.mjs` plus `test/fixtures/host-thread-bounds.json` record the
  measured surface — `wait_threads` 1-8 targets and 0-120000 ms, `read_thread` 1-10 turns
  and 0-20000 chars, `list_threads` 1-50, `get_handoff_status` 0-60000 ms, worktree
  retention 15, the default six-subagent session cap — and re-derive each from `app.asar`
  and the `codex-rs` sources. An absent artifact reports NOT RUN and never PASS.
- `dispatch-surfaces.md` gains DISPATCH-FANOUT-CAP-01: branches are the cheap axis — no
  host-wide task cap was found — while subagents fail outright past six per session.

### Changed

- `cxc-loop` scopes its leaf rule to leaves and states the lane case positively. The old
  wording read as universal and left a dispatched task with no permission to run its own
  cycle, which is why one session did all the looping.

### Known limitations

- The validator enforces packets; it does not police the skill text. Deleting the prose
  authorization fails no test, and closing that would mean enforcing the packet at the
  orchestration boundary.
- Measured absences are recorded as absences: no cap was found on referenced tasks and no
  model-visible resolver was found for a queued lane's `clientThreadId` (#209).

## [0.2.32] - 2026-09-20

Verification depth becomes a choice, and the visualizer says where it came from.

### Changed

- The report receipt is an assurance level the caller states, not a fixed tax on
  every document. `scripts/quality-gate.mjs` takes a profile: `draft` requires
  nothing, `standard` requires `pdf-parse`, `text-integrity` and `pagination`,
  and `publication` keeps all seven checks. Pass it as `--profile` or as
  `"profile"` in the receipt; the argument wins. An unnamed profile stays
  `publication`, and an unknown name fails rather than falling back to something
  cheaper. A lighter profile reduces what is required and never invents a pass —
  the result carries its `profile` and an `omitted` list naming every publication
  check that did not complete, and a FAIL or REVIEW finding still propagates from a
  check outside the profile (REPORT-ASSURANCE-01, 11 tests).

### Documentation

- `dev-visualizer` records its origin and its limits. The standalone
  `aside-visualizer` repository stays Aside's own; codexclaw keeps the ported skill
  rather than running that roadmap or holding a second copy of it. VIZ-SCOPE-01: the
  skill builds and verifies the artifact its calling task asked for and does not open
  repositories of its own, install itself, publish or export unasked, or start its own
  loop. The three READMEs carry the same boundary and stop advertising the retired
  `dev-diagram-viewer` name.

## [0.2.31] - 2026-09-19

Closes the last two issues from the 2026-09-19 sweep.

### Added

- The publication contract foundation is back in the skill:
  `reference/report-pipeline.md`, `reference/page-role-catalog.md`,
  `scripts/report-contract.mjs`, `scripts/quality-gate.mjs` and
  `assets/report-model.example.json`, with 41 tests. Recovered as a purely additive
  change: the exporter imports none of it, so no runtime path moved. The exporter
  migration stays separate, with its selection table and acceptance matrix in
  `devlog/_plan/260919_issue_sweep/062_wp7b_recovery_matrix.md`.
- A versioned research handoff on that model (`REPORT-RESEARCH-01`): route, source
  boundary, source and output languages kept separate, questions mapped to claim ids,
  and gaps. Validated only when supplied, so a legacy document stays valid and is never
  reported research-complete. Three rules earn their place — a `source-only` route may
  not carry a discovered source, a load-bearing claim may not rest only on
  snippet-derived sources because snippets are leads, and an unanswered question must
  appear in `gaps` rather than vanish. `researchReceipt` records route, contract and
  skill versions, and completed versus omitted checks; an omitted check never renders as
  a pass (#199).
- `REPORT-STORY-00`: genre selects the report structure. A decision memo ends at the
  decision, a research synthesis at what is unresolved, a history at what is contested,
  a reference at the definitions — where a topic label is correct rather than a defect.
  Review criteria are about content rather than length, and a document with no numbers
  in it can pass all of them (#200).

### Changed

- The universal one-argument, claim-heading and closing-ask mandates are scoped to the
  genres that want them, across `report-writing.md`, `SKILL.md`,
  `report-pipeline.md` and its `editorial-review` receipt row. The canonical
  `cxc-dev` `references/reader-documents.md` was edited alongside the visualizer's
  portable copy so the two stay synchronized (#200).

### Known limitations

- #191 remains open. The host quota guard gates on authentication while extraction is
  routed by provider; closing it needs a host-supported control that does not exist.
- The visualizer exporter migration is not done. It changes exit semantics and has its
  own acceptance matrix; see `062_wp7b_recovery_matrix.md`.

## [0.2.30] - 2026-09-19

Ships the work that landed after the 0.2.29 promotion. No new code beyond what those
pull requests already merged.

### Added

- `cxc memory requeue` returns dead-lettered extraction jobs to the host's retry queue.
  Dry run unless `--apply`, restricted to rows still matching `status='error'` with no
  retries left, re-checked inside the write transaction so a job the host has picked up
  is never clobbered, and preserving `last_error` and both watermarks. Transient causes
  are the default selection; context-window failures need `--include-context-window`,
  because an input that did not fit will not fit on a retry either (#188).
- A lane manifest and a cross-task merge handoff for parallel worktree lanes, with
  `scripts/check-lane-manifest.mjs` to validate one. Issue references must name their
  repository, and two active lanes may share an issue only when each names a different
  scope. The manifest is coordination evidence, not a lock (#184).
- `dev-visualizer/reference/reader-documents.md`, a portable restatement of the reader
  contract that names its canonical owner, and
  `dev-visualizer/reference/print-provenance.md`, dated and scoped summaries replacing
  three unshipped ledger pointers (#182, #183).

### Fixed

- `dev-visualizer` resolved nine references outside its own directory, so the skill
  worked in this repository and broke the moment it was copied on its own. All nine now
  resolve in-root, enforced by a test that runs against an isolated single-skill copy
  (#183, #182).

### Known limitations

- #199, #200 remain open. See
  `devlog/_plan/260919_issue_sweep/062_wp7b_recovery_matrix.md` for the selection table
  and acceptance matrix the recovery needs.
- #191 remains open. The host quota guard's authentication/routing mismatch is untouched.

## [0.2.29] - 2026-09-19

### Added

- `cxc memory status` reports the host memory extraction pipeline: per-kind job
  counts, jobs that exhausted their retries bucketed by cause, and the newest
  success. It names the store it read, because the host supports more than one
  memories schema and can dual-write, and reports `unsupported` on an unfamiliar
  schema rather than guessing. It deliberately publishes no eligible-backlog
  number: host eligibility depends on source, age, idle time, memory mode and
  current-thread exclusion, none of which are visible to a reader (#187).
- SessionStart emits one bounded line when extraction is stale or jobs have
  exhausted their retries, and stays silent otherwise. An unreadable store also
  stays silent rather than implying the project has no memories (#185).
- `cxc-dev` §3 gains DEV-CI-EVIDENCE-01: five ways hosted CI reports nothing
  while looking green, the identifying facts required before claiming it passed,
  and the route for reading a completed job's log while its workflow is still
  running. The escape-sequence flag is documented as version-conditional
  (#195, #197).
- `cxc-pabcd` `references/dispatch-surfaces.md` gains DISPATCH-LANE-ID-01,
  DISPATCH-WAKE-01 and DISPATCH-POLL-BUDGET-01; `references/delegation.md` gains
  DISPATCH-CONSUME-ONCE-01 and DISPATCH-PROMOTE-01 (#189, #192, #193, #194, #198).

### Changed

- `dev` is protected from deletion by a repository ruleset. The cleanup script
  already listed `dev` among protected branches; the exposure was configuration,
  since `delete_branch_on_merge` was enabled with no rule covering the branch, so
  GitHub deleted it whenever a promotion merged. The release guide now states the
  pre-merge check, the post-merge recheck, and that merging does not start a
  release — `release.yml` triggers only on `workflow_dispatch` with `version` and
  `expected_sha`, or a `v*` tag (#175).
- `cxc-dev` §8 widens from token budget to resource budget: parallel lanes and
  the task observing them share one external allowance, so polling competes with
  the work being polled (#194).

### Fixed

- The `apply_patch` comment lint applied its code patterns to every added line
  without knowing the target file, so ordinary English matched the cast pattern
  and prose was denied — including the bug report describing it. Added lines now
  carry their target, set by the native file directives and unified headers and
  reset at each boundary, and prose targets skip the code patterns. Source files
  stay linted wherever they live, and all three patterns were fixed rather than
  only the reported one (#196).
- The `hook-trust` doctor check downgraded a stale recorded hash to a warning and
  reported that hooks still run. The host excludes both untrusted and modified
  hooks from execution unless trust is bypassed, so operators were told a guard
  was live when it was not. Both now fail, with separate counts and repairs
  preserved, and the evidence states that execution itself was not verified (#186).
- `buildCwdContext` returned an empty string for a project with no history and for
  an index that could not be read, so a broken index presented as an empty
  project. The outcome is now distinguished; an empty project still injects
  nothing (#190).
- `export-paged-report.mjs` handed a destination inside a missing directory to
  Chromium, whose failure named the browser for a filesystem problem. The output
  directory is prepared first, and a regular file occupying that path fails
  naming the directory. `--qa-only` creates nothing (#181).

### Known limitations

- #199, #200 remain open. They must extend the publication report model that
  exists on an unmerged branch, and recovering it is a runtime migration of
  roughly 1,150 lines that changes exporter exit semantics. Deferred deliberately
  rather than rushed; see `devlog/_plan/260919_issue_sweep/061_wp7_recovery_decision.md`.
- #188 remains open. 35 of the 52 retry-exhausted memory jobs failed on context
  window, and a plain requeue repeats that failure unchanged.
- #191 remains open. The authentication/routing mismatch in the host quota guard
  is real and untouched here; the bypass proposed in the issue does not work,
  because the guard rejects a reached limit before the threshold arithmetic.
- #182, #183, #184 remain open.

### Changed (phase control)

- Formal P now requires an architect proposal, a main-owned executable plan and
  reflection by the same architect before independent audit. C0/C1 fast paths and
  explicit user limits keep their existing precedence; this adds guidance, not a
  runtime gate.

### Fixed (dispatch and retirement)

- Native V2 spawn hooks preserve canonical Fernet-shaped task messages without
  appending plaintext skill affordances or leaf guards. Structural validation
  rejects malformed lookalikes; omission notices identify the guards that could
  not be attached. Ciphertext recognition does not authenticate the message.

- Subagent waiting guidance instructed coordinators to retire workers after
  about three empty waits, even when analysis could still be progressing.
  `waiting.md` now requires evidence of progress or stagnation, preserves
  unavailable observations, and uses non-interrupting checkpoints. Delegation
  and DISPATCH-RETIRE-01 clarify actual shutdown checks and managed recovery;
  cancellation or exhausted limits grant no retry or replacement. Progress
  assessment remains agent-followed (#178).
- Managed dispatch now accepts explicit `task_failed` reports for confirmed
  stagnation or unusable final output. A recorded stopped child, task evidence
  and reconciliation are required before the existing bounded handoff can run.
  Provider errors keep their existing classification; cancellation and permission
  denials cannot be overridden by a task-failure label (#178).

## [0.2.28] - 2026-09-14

### Fixed

- `cxc-loop` `references/durable-goalplan.md` documented mandatory goalplan
  registration without documenting the command that performs it. `add-criterion`
  was absent from the CLI surface list while the schema advertised `criteria[]`
  field names, so the natural first call — `--id c1 --scenario ... --expected-evidence ...`
  — failed with `--criterion "<scenario>" is required`, and `update_goal
  {status:"complete"}` stayed hook-denied behind GOAL-COMPLETE-GATE-01. The real
  signature is now listed (`--criterion <text> [--surface logic|web|tui]`), `init`
  shows its repeatable `[--criterion <text>]...` form, and a duplicate scenario
  text is documented as a rejection (#170).
- Criterion ids are generated, not chosen. `meet-criterion --id <id>` read as if
  the caller picks the id the way `add-work-phase --id wp1` does, so an agent that
  assumed `c1` at registration would later record no evidence for a criterion it
  believed it met. The reference now states that ids are assigned as `c-1`,
  `c-2`, ... (max existing `c-N` + 1, in registration order) and are read back from
  `cxc loop show` or the goalplan file. `criteria[]` also regains its missing
  `surface` field, with per-field provenance: `scenario` and `surface` are
  CLI-settable, `id` and `status` are derived, `expectedEvidence` has no
  `add-criterion` flag, and `capturedEvidence` comes from `meet-criterion
  --evidence` (#171).
- DISPATCH-SURFACE-01 was correct in substance but ordered so that an orchestrator
  over-rotated to threads for every unit of work. Four STRICT blocks pushed toward
  threads while the correcting sentence — in-lane subagents cannot collide because
  the worktrees differ — sat in the last paragraph of
  `cxc-pabcd` `references/dispatch-surfaces.md`. The composition rule now sits
  inside the invariant itself: a **lane** is thread work, a **worker inside a lane**
  is subagent work. DISPATCH-ROUTE-01 gained the matching route line, `cxc-loop`
  `SKILL.md` mirrors the clause, and `structure/20_pabcd_dispatch_doctrine.md`
  gains the worker row in its translation table (#172).

### Added

- DELEGATE-MODEL-LIST-01 (STRICT) in `cxc-pabcd` `references/delegation.md`: the
  model-override list advertised by the host `spawn_agent` description is a hint,
  not an allowlist, and is known to be incomplete. A user-named model is passed
  through as given; only a real spawn rejection is evidence of unavailability; a
  genuine failure is reported rather than silently substituted. Measured
  2026-09-14: `spawn_agent({ model: "devin/swe-2" })` spawned and ran to a final
  message while the advertised list omitted that model, which had previously caused
  a requested worker ratio to be re-planned around threads (#173).


## [0.2.27] - 2026-09-13

### Added

- Logic-analysis methodology in `cxc-dev-debugging`: new `references/logic-analysis.md`
  covers comprehending unknown systems (closed apps, AI tools, undocumented APIs,
  unfamiliar codebases) when no defect is being fixed — the logic-analysis loop
  (isolate → inventory the callable surface → hypothesize from names/strings/errors →
  observe static AND dynamic → mutate one variable → prove the model by writing a
  client), a technique routing table, the honest human-lab boundary, and an
  anti-give-up escalation ladder whose core rule is that "I can't analyze this" is a
  skipped loop, not a limit. Distilled from three reverse-engineering courses with
  cited evidence in `devlog/_plan/260913_logic_analysis_skill/`. `SKILL.md` gains the
  trigger metadata, boundary route, a compact Logic Analysis section, and the
  references-table row (414 → 431 lines). `cxc-dev` §2 and its surface routing table
  now point comprehension-without-a-defect requests at the same reference, and
  `cxc-search` Korean Intent Guard rule 1 classifies "figure out how this system
  works" (로직 파악, 뜯어봐) as logic analysis rather than a web lookup.

## [0.2.26] - 2026-09-13

### Added

- Dispatch-surface taxonomy: `cxc-pabcd` `references/dispatch-surfaces.md` separates
  a **subagent** (`spawn_agent`, a leaf in the parent's own working directory, no
  goal, no FSM) from a **thread** (`create_thread`, a separate Codex task that gets
  its own checkout only with `environment: worktree`). DISPATCH-SURFACE-01,
  DISPATCH-SHARED-TREE-01, DISPATCH-ROUTE-01 and DISPATCH-AUTHORITY-01 carry the
  measured evidence: a probe subagent reported the parent's `pwd`, branch and HEAD,
  and its file appeared in the parent's `git status`, while `codex-rs` assigns the
  parent turn's cwd to the child on both spawn paths and creates no worktree. The
  routing decision and its authority clause also sit in the always-read bodies of
  `cxc-loop`, `cxc-pabcd` and the SessionStart PR pointer, because a rule reachable
  only through a conditional link is never read by the agent that needs it.
- `cxc-dev` DEV-STACK-08: lane-parallel stacks with an owner-authorized tip-only CI
  gate — lane grouping by file domain, `[skip ci]` on non-tip heads, merge commits
  rather than squashes for a lane tip so every link reports `MERGED`, the
  `git merge-base --is-ancestor` invariant that auto-close depends on, top-down
  merging for chained children, and wave ordering. DEV-STACK-01/03/04/07 gained
  cross-references so it cannot silently override them.

### Fixed

- `subagent-config` declared the V2 spawn tool as `create_task`, which exists in
  neither collab family — both register `spawn_agent`, and V2 differs by namespace
  (`collaboration`) and by requiring `task_name`. The capability is now
  `followup_task`, a real V2-only signal, and `detectSpawnSurface` can decide from a
  live tool list while keeping `v2` as the no-evidence default and the exact
  `CODEXCLAW_SPAWN_V1` override. This corrects a declaration; live spawn detection
  remains `isV2SpawnInput`/`isCollaborationToolName`.
- `delegation.md`'s two-bullet V1/V2 note became a detection rule plus labelled V1,
  V2 and thread-surface tables, calling out the two silent failure modes of
  assuming V1 semantics on V2: the no-content mailbox, and `wait_agent` having no
  `targets` argument there.
- The leaf-guard and scope blocks injected into every spawned child, and the
  `explorer`/`reviewer`/`executor`/`architect` role prompts, now state that the
  child shares the parent's working directory and must not run branch-level git
  commands.

- `cxc-dev-visualizer` (renamed from `cxc-dev-diagram-viewer`, old folder redirects):
  `reference/report-writing.md` with the REPORT-* rules for multi-page reports
  (storyline that reads in sequence, claim headings, a summary page that decides
  alone, one register, numbered and sourced exhibits, cover/contents/appendix/notice
  anatomy, issuer naming, polish that keeps numbers), `assets/paged-report.html`
  (A4 skeleton set as a publication with fictional data) and
  `scripts/export-paged-report.mjs` (Chromium print, second pass that fills contents
  page numbers, layout QA, `--qa-only` for any PDF). `document-pdf.md` gains
  REPORT-PRINT-01/QA-01, the measured Chromium paged-media support table and a
  klreq/jlreq/clreq CSS recipe; `visual-design.md` gains REPORT-DESIGN-01 and the
  REPORT-VIZ-01 print legibility floor.
- `cxc-dev` DEV-PRIVACY-01 (client and personal material stay outside the repository,
  pre-push identifier self-check) and a FAMILY-SLOP-01 pointer for prose and
  page-design reflexes; READER-DOC-05 reads rendered pages; `kwrite` CAT-11 and the
  number/polarity/causation revert rule; `dev-uiux-design` document defaults line;
  pabcd check lists paged output as a render artifact.

- Agent-swarm repository hygiene in `cxc-dev-devops`: `references/repo-bootstrap.md`
  (ruleset-first setup, merge settings, PR limits, labels), `references/agent-pr-intake.md`
  (identity tiers, draft-first, supersede procedure, weak/medium/strong policy options
  with sources), `references/local-gc.md` (worktree/branch GC conventions and the
  `cxc worktree gc` contract); rule IDs `DEVOPS-BRANCH-NAMESPACE-01`,
  `DEVOPS-REPO-BOOTSTRAP-01`, `DEVOPS-AGENT-INTAKE-01`, `DEVOPS-LOCAL-GC-01` and
  their sub-rules.

### Changed

- Architect now dispatches as the independent native `architect` role, with its
  own CXC model/effort/prompt settings and read-only role configuration. It no longer
  uses an explorer alias. Existing installations must explicitly run
  `cxc subagents register architect`, start a fresh Codex session and verify the
  role is exposed before first use; otherwise the host rejects the unknown role.
  Registration preserves custom files, backs up managed updates and pins no model.
  The shared registrar retains `register executor` compatibility. Installing the
  plugin alone does not register either role.

### Fixed

- `branch-lifecycle.md` keep rules now match the shipped OpenCodex closed-PR planner
  (ten keep reasons in evaluation order, including disposable namespace,
  unknown-head-sha and branch-moved-since-close from lidge-jun/opencodex `59d9bc95f`)
  and state that PR state, not ancestry, is merge truth under squash merging.

### Changed

- Make executor the canonical implementation dispatch role. Add explicit, non-overwriting
  `cxc subagents register executor` setup; preserve legacy worker model routing and exit
  evidence checks. Start a new session after registration and re-approve changed hooks.

## [0.2.24] - 2026-09-08

### Added

- Reader-facing document structure: `cxc-dev` `references/reader-documents.md`
  (READER-DOC-01..05) — reader contract, answer first (SCQA / 두괄식), claim-shaped
  descending sections, evidence separated into an anchored appendix, fresh-reader
  check — routed from `cxc-dev-diagram-viewer`, `cxc-pabcd` plan/check/D,
  `cxc-dev-scaffolding` implementation-log and `cxc-kwrite`.
- Deep research protocol: `cxc-search` `references/deep-research.md`
  (SEARCH-DEEP-01..06) with query families, gap matrix, budgets and stop rules,
  claim-to-source ledger, `report-source.md`, artifact delivery and an Aside
  browser lane; triggers 딥리서치 / 심층 조사 / deep-research; aligned with the host
  deep-research skill.

### Fixed

- Bind a native session to a same-repository source worktree with `cxc session
  source <path>`. Phase delta checks, test commands, receipts and final validation
  follow that tree while native session identity and evidence storage stay put.
  `session current --json` exposes a bound source snapshot for QA/review producers.
  Refuse missing/switched source roots instead of accepting them as implementation.
  (#84, thisisjun786). Canonicalize binding paths with `realpathSync.native` so Windows
  8.3 short-name temp directories bind, and strip inherited Git routing variables from
  source capture and the receipt command so a receipt never describes another tree.

## [0.2.23] - 2026-09-08

### Changed

- Extend `cxc-dev-diagram-viewer` to compose visual documents, HTML reports,
  editable SVG, interactive explanations and PDF deliverables. Preserve explicit
  formats and the current host rendering contract.
- Add audience-specific design recipes, Korean typography, print pagination,
  offline interaction and output verification guidance, with an original report
  example and a dated source/license ledger.

## [0.2.22] - 2026-09-07

### Fixed

- Let spawn-hook stdout drain before exiting so large piped JSON retains the full
  message and configured subagent model/effort. Includes source and shipped-CLI
  regression coverage. Thanks to @thisisjun786 for PR #80.

## [0.2.21] - 2026-09-07

### Fixed

- Recover missing root-session FSM state with `cxc session current` and explicit
  `cxc session bind`, corroborating native identity and cwd without borrowing a
  parent session or replaying hooks. Existing state is preserved; incompatible
  native metadata and subagent identities are refused.
- Report missing session state instead of fabricated IDLE, and prefer verified
  native identity over newest-file selection for implicit terminal status.
- Document binding recovery separately from hook execution and Stop-continuation.

## [0.2.20] - 2026-09-06

### Changed

- Default to ordinary pull requests and manual branch chains. GitHub native stacks
  now require a clear, strong request for that feature in the current task; do not
  proactively suggest or create them. Align the dev/DevOps guidance and the actual
  SessionStart and compact-recovery hints while preserving existing-stack safety.

## [0.2.19] - 2026-09-06

### Changed

- Keep messages to independent tasks default-off. Contact now requires an explicit
  user request or necessary coordination of a confirmed blocking CI/merge collision,
  with host permission and wake checks. Routine progress notices and unsolicited
  follow-ups stay in the current task; read-only context and authorized subagents
  remain available.

## [0.2.16] — 2026-08-30

A new plan you can actually finish.

### Fixed

- **A new goalplan can be completed again.** `buildGoalplan()` declared the newest
  schema, so every plan `cxc loop init` created claimed v3 — and every version at or
  above 2 requires an approved `finalGate` that no shipped verb can produce, because
  `review-round open` hardcodes `purpose: "plan_audit"` and never parses a lane. The
  result was a permanent validation failure on every fresh plan and a
  `GOAL-COMPLETE-GATE-01` denial for all of them. New plans now declare
  `DEFAULT_NEW_SCHEMA_VERSION` (1), whose rules a user can actually discharge; the
  stricter schema is available on request via `buildGoalplan({schemaVersion})` or
  `cxc loop init --schema-version <n>`, clamped to the range this build can read. The
  gate itself is unchanged: a plan that declares 2 or 3 still fails without an approved
  gate.

- **The published tests badge is checked against the suite that ran.** The README badge
  had said 2,026 since the suite passed that mark, and the release gate — which binds
  the published number to the measured one — refused 0.2.16 for it. Skills and hooks
  could never drift this way because both are counted from the payload; a test total
  only exists once a suite has run, so nothing compared it. `inventory.mjs --check`
  now takes an optional `--tests <measured-total>`, and CI passes the total from the
  `npm test` run it already performs, so this drift fails on a pull request instead of
  at the release gate three versions later.

- **The suite-summary parser no longer depends on the shell's locale.** Both workflows
  read how many tests ran with `grep -Eo '^. tests [0-9]+'`. `node --test` prefixes that
  line with `ℹ`, three UTF-8 bytes that `^.` only spans in a UTF-8 locale — so under the
  C locale of Git bash on the windows runners the pattern matched nothing and the step
  failed on a suite that had passed with `fail 0`. Both workflows now anchor on the value
  instead of the glyph, report an unparseable summary explicitly rather than dying inside
  the pipeline, and a new test runs every extracted pattern under both locales.

- **The `finalGate` reason stops naming a flag that does not exist.** It told the reader
  to run `cxc review-round open --lane final_gate`, which no parser accepts, so the round
  opened as a plan audit and was then refused for being one. The reason now states that
  no command in this build opens a final-gate round, and reports the schema version it
  actually saw instead of always saying 2.

## [0.2.15] — 2026-08-30

A plan that knew what order to work in.

### Added

- **goalplan carries a dependency graph.** `GoalplanTask` and `GoalplanWorkPhase` now
  take `dependsOn`, and tasks record an `outcome` when they close. Schema v3 writes and
  preserves both; v1/v2 plans keep their sequential-cursor meaning exactly, so nothing on
  disk has to move. The reviver refuses a future schema version rather than guessing at it.

- **Work is picked by readiness, not declaration order.** `effectiveActiveWorkPhaseId()`,
  `nextOpenTask()`, and `advanceWorkPhase()` all honour `dependsOn`, so a phase or task
  whose prerequisites are unfinished is not offered as the next thing to do. The Stop
  guidance lists what is ready and what each blocked item is waiting for.

- **`cxc loop ready`, `add-task`, `complete-task`, `meet-criterion`, and
  `add-work-phase --depends-on`** — registering a dependency and asking what is runnable
  right now are both first-class CLI operations.

- **A broken graph is rejected before anything trusts it.** Dangling references, self
  references, and cycles fail at registration and at `validateGoalplan()`, and the
  goal-gate refuses to certify a plan that carries one. A deadlocked graph reports which
  phase is blocked instead of silently offering no work.

- **`cxc config`** surfaces the managed keys and the interview policy, and **`cxc doctor`**
  gained a standing check for the declared Codex features.

### Fixed

- **The subagent evidence gate no longer traps a read-only child.** Past the retry cap the
  gate records an unresolved verdict and releases the child; `GOAL-COMPLETE-GATE-01` holds
  `update_goal {status:"complete"}` until that verdict is settled. Verification moves to
  the parent, which is the only actor that can act on it.

- **D-close is idempotent under a shared write lock.** Both the CLI and the chat path take
  the goalplan lock and leave a durable recovery marker, so a retry after a committed plan
  write closes the fixed phase once instead of advancing twice. A resume trusts the marker
  over the file it is repairing, fails closed on an unreadable marker, and treats a
  finished successor as settled rather than lost.

- **`config-guard` self-heals declared Codex features on SessionStart** and reverts per key
  instead of refusing on whole-file drift. A soft feature-flag failure is now visible
  rather than silent.

- **The C→D gate honours a receipt's `generatedPaths`**, so a check that regenerates its
  own artifacts by design is no longer read as the source changing under it.

- **`cxc evidence resolve` reports every missing argument at once** instead of one per run.

### Changed

- The ledger records dependency events, so the order work actually ran in is auditable
  after the fact.
- `cxc-loop` and `cxc-qa` skills document the dependency-aware surface, and `cxc-dev-devops`
  gained branch and worktree lifecycle rules.

## [0.2.14] — 2026-08-26

A gate that could never be satisfied, and therefore never stopped asking.

### Fixed

- **The SubagentStop evidence gate no longer traps a read-only subagent.** A child
  dispatched read-only cannot create a receipt under the parent's
  `.codexclaw/evidence/`, so the receipt check failed forever. Past `MAX_ATTEMPTS` the
  gate returned `decision:"block"` on every subsequent stop with no terminal release —
  a real transcript shows 15+ identical escalation blocks against a child that had
  already finished its work correctly.

  The retry budget is now terminal. At the cap the gate records an unresolved verdict
  against the session and releases the child, and `GOAL-COMPLETE-GATE-01` denies
  `update_goal {status:"complete"}` until that verdict is settled with a valid receipt.
  Verification is not waived; it moves to the parent, which is the only actor that can
  act on it. `update_goal {status:"blocked"}` remains the honest escape hatch.

### Added

- **`cxc evidence resolve --session <id> --agent <id> [--turn <id>] --receipt <path>`** —
  settles an unresolved verdict. The receipt is validated through the same evidence-root
  contract the gate uses, the resolution is ledgered, and there is deliberately no
  override flag: a CLI flag cannot authenticate a human, and the agent being held back
  must not be able to erase its own verdict.
- **`withSessionLock`** — serialized read-modify-write for session state. `writeState`
  publishes atomically but does not serialize, so concurrent subagent stops could
  silently erase each other's verdict.

### Changed

- `docs/security-hardening.md`, the dispatch doctrine (new `EVIDENCE-TERMINAL-01`), the
  hooks reference, and the QA skill now describe the shipped behavior: fail-closed on
  the verdict, bounded on the control flow. Read-only lanes belong on
  `agent_type:"explorer"`, which the gate never touches.

## [0.2.13] — 2026-08-25

Three gates that obstructed the agents following them, and the operational
lessons from a release train that got several of these wrong first.

### Fixed

- **The attest gate rejected what its own documentation taught.** `coerceAttest`
  requires `from`/`to` before any other check, and the "Required attest keys"
  table in `cxc-pabcd` — the table agents copy — named neither, nor `planUnit`,
  `workPhaseId`, or `testReceiptPath`. A goalplan-bound `P>A` therefore cost
  three separate refusals, one turn each. `attest JSON missing valid from/to`
  appears 50+ times across four repos since 2026-08-13.

  The table now names every key each edge requires, with copy-paste objects. The
  refusal names the real edge instead of restating the problem: `to` is the verb,
  `from` is the session's phase, and only that edge's extra keys are listed. An
  illegal edge gets its legal routes and no example, because every example would
  be rejected.

  Same family, found while inventorying: the goal-idle block emitted `evidence`
  where the schema says `did` — silently, since `IDLE>P` is ungated;
  `review-round`, `plan`, `metric` and `divergence` rejected `--help`; and
  `cxc freeze --help` ran the freeze and wrote `freeze.json`, exiting 0.

- **Interview readiness was unreachable.** `isInterviewReady` demanded level
  `max` on all four dimensions, and no shipped writer could produce it —
  `deriveLevel` tops out at `high` and `--dim <d>=max` is rejected. Every
  interview either dead-ended or spent an attested override, which made the
  override's ledger row meaningless: it recorded "bypassed the gate" for the
  thorough interview and the skipped one alike.

  Simply accepting `high` would have been worse — four `--known` flags reach
  all-`high` in one command. So the gate now asks the append-only Q&A ledger where
  a level came from: a dimension counts when a question was asked, answered, and
  attributed with `--map`. `max` still satisfies readiness as a deliberate
  assertion, and the override survives as the exception it was designed to be.

  Not breaking: an interview that passes today still passes. Worth knowing on
  upgrade — a session already sitting at all-`high` becomes shape-ready, so
  `flags.interview`, `cxc freeze`, and the human `orchestrate p` free-pass will
  now treat it as ready. The agent CLI path still requires the ledger backing.
  This unsticks interviews that were stranded; it does not close any that were open.

### Added

- **`DEVOPS-*` freeze-gate rules** in `cxc-dev-devops` §2.8 and its references:
  pin a readiness report to the SHA its gates describe; never excuse a red gate
  inside the report it failed; unresolved review threads on merged PRs block GO;
  a gate with no implementing phase is a wish. Plus the evidence mechanics —
  replay CI's real partition, prove "environmental" with a baseline triple, do
  not change the verification instrument while certifying with it, re-read the
  head before claiming exact-head evidence.

### Changed

- **The flaky-test policy is elimination-first and has one owner.**
  `dev-testing` said a flake is a bug and also said "quarantine if blocking";
  the router and its reference both claimed the protocol, with different
  strength. `references/ci-pipeline.md` §5 is now canonical `TEST-FLAKE-*`:
  re-running to green is not a fix, quarantine needs test name, owner, deadline
  and suspected cause recorded together, and "environmental" needs proof.

## [0.2.12] — 2026-08-22

Three bugs filed against codexclaw, all of them cases where the tool obstructed
an agent that was following its own instructions.

### Fixed

- **`loop`, `scan` and `receipt` had no `--help` (#47).** The top-level help
  points at those commands, and following that pointer failed — `--help` was
  reported as an unknown verb, and `cxc --version` as an unknown command.
  `orchestrate` was fixed for this long ago; its siblings never were.

  The individual error messages were fine. The problem was that discovery was
  only available through failure: arming a goalplan took six consecutive
  rejections to assemble one correct command. The `loop` usage now spells out the
  steer batch shape, which is the one nobody can guess.

  Also from that issue: `scan record` now accepts `--cwd`, which `orchestrate`
  already documented.

- **The same `--session` id resolved to two different FSMs (#48).** Session files
  live under the process cwd, so a thread whose cwd is one tree while its work is
  in another silently interviews one FSM and orchestrates the other. `status` now
  warns when the id exists elsewhere and names the paths, instead of reporting
  `IDLE` for a cycle that is live next door. Detection only — the other tree is
  never read or written. `loop show` also accepts `--session` and resolves the
  slug the session already carries.

- **Two gates forced the forgery they existed to prevent (#49).** `receipt test`
  refused a receipt whenever the check dirtied the tree, including when the dirty
  files were the artifacts the check exists to rebuild — so the reported
  workaround was a no-op existence check, a receipt that certifies nothing.
  `--generated <path>` now declares expected rewrites; everything undeclared is
  still refused.

  `orchestrate D` refused a goalplan whose work-phases were all done, because
  "complete" and "empty" produced the same internal result. The workaround was to
  write a finished phase back to `in_progress` purely to pass the gate. D now
  closes over a complete plan and the refusal names which real cause applies.

## [0.2.11] — 2026-08-22

### Fixed

- **codexclaw told Windows agents to run a command that cannot work.** Every
  agent-facing surface handed out inline `--attest '<json>'`. PowerShell strips
  the quotes from a single-quoted argument, and escaping them ends the quoted
  span so the value splits at its first space — and every gated edge requires a
  `did` narrative, which always contains spaces. There is no inline spelling
  that works, so an agent following the instruction concludes the FSM is broken.

  Two surfaces (`--help` and the Stop next-command) were already platform-aware,
  which is what made the rest easy to overlook. Now fixed:

  - the arming mandate injected at **prompt time**, which handed a failing
    command to every agent starting loop work before it had run anything
  - the goal-continuation Stop block, a sibling of the surface already fixed
  - the `P -> A` plan-unit rejection, on the most-traveled gated edge
  - the interview-override rejection, reached exactly when an agent is stuck
  - the `pabcd`, `loop` and `interview` skills, which taught the inline form
    as the grammar

  Windows now gets the write-then-attest recipe: `'<json>' | Set-Content
  -Encoding utf8 .codexclaw/attest.json` then `--attest-file`. POSIX output is
  unchanged, pinned by a literal snapshot test.

### Changed

- `handleUserPromptSubmit`, `handleStop` and `buildGoalIdleBlock` take an
  injected `platform`, so Linux CI exercises the win32 branches rather than
  leaving them untested.
- A continuation test asserted `/--attest/`, which is a prefix of
  `--attest-file` and therefore passed on Windows no matter what the code did.
  It now pins the POSIX form, with a sibling case for win32.

## [0.2.10] — 2026-08-22

### Added

- **A release guide.** The promotion path from `dev` to `main`, what the release
  gate actually checks, and two traps that only show up once: a failed release
  leaves a tag a repository ruleset forbids reusing, and a change to the
  target-branch workflow cannot vouch for its own promotion because
  `pull_request_target` always runs the base branch's copy.

### Changed

- **The build-test guide said "Node 22+".** CI pins 24, and Node 22 does not strip
  TypeScript types without a flag, so `npm test` under it fails on every file at
  once with `ERR_UNKNOWN_FILE_EXTENSION` - a version mismatch that reads like a
  catastrophically broken tree. The guide now names the version, the symptom, what
  the two CI lanes cover, and the defect classes that only appear on a real
  installation rather than a runner.

### Fixed

- **A test harness turned a failed port bind into a routing bug.** The bridge
  server harness fell back to port 0 when `address()` came back unusable, so the
  failure surfaced several assertions later as `fetch failed: bad port`. It throws
  at the bind now, naming what happened.

## [0.2.9] — 2026-08-22

### Changed

- **Two POSIX-only test cases now report as skips instead of silent passes.** They
  bailed with a bare `if (process.platform === "win32") return`, which reports "ok"
  while asserting nothing - the same pattern removed from the pabcd-state and
  cxc-ops suites in 0.2.7. Neither can genuinely run on Windows: process groups and
  a signal-0 liveness probe are POSIX concepts (Windows kills a tree with
  `taskkill /T`, which is covered separately), and Windows has no Unix permission
  bits, so `chmod` cannot build the world-readable file the refusal test needs.

### Fixed

- **A CRLF equivalence test compared a clock.** It invoked the CLI twice and
  compared the outputs verbatim, but the dispatch text embeds a launch id built
  from a second-resolution timestamp, so any pair of calls straddling a second
  boundary differed by one digit and failed for a reason unrelated to line
  endings. It passed locally on both platforms because the two calls usually land
  in the same second; a loaded CI runner is where the boundary gets crossed. The
  launch line is now asserted by shape and normalized before the comparison.

## [0.2.8] — 2026-08-22

### Fixed

- **`cxc receipt test` could not run `npm` on Windows (#40).** The receipt runner
  handed user argv to a shell-less `spawnSync`, so bare `npm` was `ENOENT`
  (PATHEXT resolution is a shell behavior `spawnSync` does not perform) and an
  explicit `npm.cmd` was `EINVAL` (Node refuses shell-less `.cmd` spawns after
  the CVE-2024-27980 hardening). That matters more than a normal CLI papercut:
  `orchestrate C -> D` requires a `testReceiptPath` and names this command as the
  way to produce one, so the documented path to close a work-phase did not work
  on Windows for the most common test command there is.

  The runner now resolves through the shared `win-exec` helper, which routes only
  `.cmd`/`.bat` through a caret-escaped `ComSpec` line and spawns a resolved
  `.exe` directly. `shell: true` was deliberately not used: the command is
  user-supplied, and Node does not escape cmd metacharacters in that mode, so a
  path containing `&` or `^` would become an injection. `shell: false` still
  holds, and the recorded command stays the argv you typed.

- **A Windows PATH was split with the host's separator.** `resolveWindowsCommand`
  used `node:path`'s `delimiter`, which follows the platform it runs on. When the
  win32-only resolution walk was exercised from a Linux runner that is `:`, so a
  `;`-separated Windows PATH collapsed into a single bogus directory entry and
  resolved nothing. The separator is literal now, and a test asserts that the four
  copies of the helper stay byte-identical so they cannot drift apart silently.

## [0.2.7] — 2026-08-22

### Fixed

- **`cxc hooks retrust` could not verify its own write on Windows (#33).** The
  post-write `codex features list` check spawned a bare `codex` with no shell,
  which fails two different ways on a Codex-desktop host: the first PATH match is
  the Store-packaged `WindowsApps\...\codex.EXE`, which is readable, is not a
  reparse point, and still fails `CreateProcess` with `EPERM`; and the npm shim
  beside it is `codex.CMD`, which Node refuses to spawn shell-less after the
  CVE-2024-27980 hardening (`EINVAL`). Verification failed for reasons that had
  nothing to do with the config, so a correct write was rolled back every time.

  The command is now resolved before it is spawned: an explicit `CODEX_BIN` wins,
  then a PATH/PATHEXT walk that skips `WindowsApps` entries, then a `cmd.exe`
  hop with caret-escaped arguments (the only route that starts a Store-aliased
  `codex`). The injected runner seam is unchanged.

- **`cxc doctor` now names the recovery command for untrusted hooks (#33).** On a
  fresh Windows install no `[hooks.state.*]` entry exists yet, so every hook read
  `actual=(none)` with no next step printed. Writing those entries is the host
  Codex binary's job, performed when the user approves the plugin's hooks;
  codexclaw does not forge them, because that would silently bypass the trust
  prompt. Doctor now distinguishes never-trusted from drifted and prints the exact
  `cxc hooks retrust` invocation for each case, including `--bootstrap-ok` only
  when the entries genuinely do not exist yet.

- **The GUI dashboard could resolve your entire home directory as the project
  root.** `resolveProjectRoot` accepted any ancestor holding a `.codexclaw/`
  directory, and `~/.codexclaw` is codexclaw's own global store (recall index,
  skill cache). Any start directory outside a repository therefore walked to the
  filesystem root and answered with `~`, so dashboard reads and writes landed in
  the global store. The home directory is now excluded from that marker, compared
  case-insensitively on Windows where `c:\users\me` and `C:\Users\me` are the
  same directory.

- **Symlink-refusal tests could not run on a stock Windows checkout (#32).**
  Creating a symlink needs Developer Mode or elevation, so the tests died on the
  `symlinkSync` that BUILT their hostile input, never reaching the guard under
  test. Several sibling suites hid the same problem behind a bare
  `if (process.platform === "win32") return`, which passes the whole case while
  asserting nothing. A shared capability probe now gates only the link-creating
  half, and directory cases use junctions - which need no elevation and still
  report `isSymbolicLink()` - so most of these guards are genuinely exercised on
  Windows now. Only the three cases that require a link to a FILE report a skip,
  with the reason stated.

- **The `enforce-target` check blocked the release path it documents.** Every PR
  had to target `dev`, with no exemption for the `dev` -> `main` promotion, so the
  release PR was prefixed `[WRONG BRANCH]` and told to retarget itself to the
  branch it was being promoted from. Same-repository promotions are now exempt;
  a fork branch merely named `dev` is not. The check also failed outright when
  `convertPullRequestToDraft` came back `FORBIDDEN`, which the default token is
  not always granted - a refused draft is now a warning, and a refused
  ready-for-review restoration is reported instead of being announced as success.

- **A photo-only Telegram turn raced a fixed sleep in CI.** The test waited 30ms
  for a getFile + download + agent round-trip, which is enough on an idle machine
  and not on a loaded Windows runner, so the `windows-latest` cell failed
  intermittently on an assertion about work that simply had not finished. It now
  polls for the observable outcome and fails with a named cause on timeout.

## [0.2.6] — 2026-08-18

### Changed

- **The plan-audit round no longer blocks `A>B` (LEAN-REVIEW-01).** The gate
  required a verdict only the `SubagentStop` observer could write, so every reason
  that hook did not fire became a cycle that could never leave A: a matcher that
  missed the runtime's role vocabulary, a reviewer whose closing lines did not
  parse, a reinstall that moved `PLUGIN_ROOT` out from under a live session. The
  documented escape was to feed the hook a hand-written payload — a gate whose
  normal recovery is forging its own input is not a gate.

  The round is now opt-in and the honesty moved to where it can be enforced: no
  round, or a round still in flight, advances on the attest; a round carrying a
  RECORDED verdict is binding, and still refuses an attest that contradicts the
  reviewer, an approval spent across a re-plan, or one spent on a plan whose files
  changed after approval. Verification belongs to whichever phase needs it —
  subagent review lanes at B and C are the intended shape, not A-only review.

### Fixed

- **`cxc doctor` now reports when the installed payload moved (STALE-ROOT-01).**
  `codex plugin add` keeps exactly one version directory per plugin, so a reinstall
  DELETES the path a running session already resolved `${PLUGIN_ROOT}` to. Every
  hook in that session then exits with "Cannot find module" and reports nothing —
  a hook that cannot start also cannot complain. Four reinstalls in one day each
  silently disarmed the sessions that predated them.

  The installer is not ours to change, so doctor names the condition instead of
  hiding it: an `install-root` check FAILs when this payload's version is not the
  installed one, and says the only thing that actually works — restart Codex.

- **hook-trust counted "nothing verified" as PASS.** `diagnoseHookTrust` skips a
  handler it cannot hash, so an empty result set reported `0 hook hash(es)` and a
  green check. It is now a WARN that says nothing was verified. The doctor fixture
  was itself an example: its hook file was `{}`, so the suite had been asserting
  PASS over zero examined handlers.

## [0.2.5] — 2026-08-18

### Fixed

- **A subagent spawned on the v1 surface was given a link to a skill instead of
  the skill.** The spawn hook rewrote `$cxc-dev` into a
  `[$cxc-dev](skill://…/SKILL.md)` link and stopped there, because inlining the
  SKILL.md body was gated on the V2 spawn shape. The reasoning was that upstream
  resolves a mention on v1 and only V2 needs the body carried in the message.
  Upstream does not resolve it — to a child, that link is just text in the
  prompt, and nothing expands it.

  Measured across 120 real v1 children in a single session: 120 received the
  link, 0 received a body, and 51 never opened the file at all. Roughly half of
  every delegated task ran without a line of the discipline it was dispatched
  with, which is what "the subagent answers are useless" actually was.

  Inlining is what delivers a skill, so it is no longer conditional on the
  surface. The "repair a mention, never invent one" rule is unchanged:
  `inlineSkillBodies` returns the message untouched when nothing leaf-safe was
  mentioned, so a spawn that asked for no skills is byte-identical on both
  surfaces. Two older assertions had pinned the caller's text as the TAIL of the
  rewritten v1 message; the attached body now follows it, so both assert
  containment plus the presence of the body.

## [0.2.4] — 2026-08-18

### Fixed

- **A reviewer's verdict never reached the observer, so plan audits could not
  close.** The `SubagentStop` hook was registered with the matcher
  `^(explorer)?$`, which admits only `""` and `"explorer"`. codex-rs normalises a
  child spawned without a role to the agent_type `default`, and every
  `multi_agent_v1` spawn is such a child — that tool's schema has no
  `agent_type` argument at all, so a dispatch cannot label its reviewer. Handler
  selection dropped the event before the hook command was ever spawned.

  0.2.3 aimed one step past this. It read the same symptom as "the v1 payload
  reaches us blank" and widened the matcher to accept a blank type; the payload is
  not blank, it says `default`, so the observer stayed unreachable and the round
  stayed `in_flight` with `A>B` refused. One session spent eight audit rounds on
  it, closing each by hand.

  The failure was silent by construction: the code that records why a verdict was
  dropped lives inside the observer, so a hook that never ran could not explain
  itself. The matcher is now `.*` — the worker exclusion already lives in the
  observer, so the receipt gate and this observer still cannot race over one
  child. A negative lookahead is not available (the runtime's regex engine rejects
  look-around), and enumerating role names would break again the next time the
  runtime adds one. Tests bind the matcher to the runtime's real role vocabulary.

- **The hook dispatcher assigned the observer's result to an undeclared `out`.**
  That throws `ReferenceError` in an ESM module. The observer's write had already
  landed (the call is evaluated before the assignment) and the surrounding catch
  swallowed the throw, so nothing surfaced — but every statement after it was
  skipped, and any real dispatcher error was masked the same way.

- **Drops before the round was identified said nothing.** 0.2.3 made every refusal
  past that point explain itself, which left the earlier ones as the remaining
  blind spot. A child that exits without a parseable sign-off while a plan-audit
  round is in flight, or one naming a launch id nobody minted, now writes a
  diagnostic line to the goalplan ledger. Both stay fail-open.

## [0.2.3] — 2026-08-17

### Fixed

- **A re-plan could strand an audit round forever.** Reported as "the gate
  recorded a verdict but cannot read it": the round was genuinely approved,
  verdict and all, while the session's `planEpoch` had gone null — so the `A>B`
  binding check compared two different plans and refused a cycle that had done
  everything asked of it.

  The observer picked its round by cursor while the gate picked the highest one,
  so a sign-off could land on a round the gate was not watching. It now looks the
  round up by the launch id the sign-off carries; a verdict names its own round,
  and making the observer guess which one is "active" is what let an answer land
  nowhere. `recordVerdict` goes through the same lookup, since fixing only the
  observer would have left the write path guessing.

  Supersession is decided before the CAS now. A verdict arriving for a round that
  has been rolled past is stale, not a second verdict on a live one, and ordering
  rather than status decides it. A re-plan also closes the rounds it invalidates,
  reading the old epoch from the rounds rather than from state — that edge is
  entered from P, and state read at P has already dropped the A-only binding.

  Chat `P>A` mints a plan binding like the CLI does. Only the CLI was wired, so a
  cycle entered from chat reached A with nothing bound and the audit refused to
  open before it could start. The checks are the CLI's rather than a looser copy:
  without the plan-gate and work-phase checks, an attest naming any directory with
  numbered docs would bind through chat what the CLI turns away.

  Underneath all three, the observer used to drop a verdict without a word — which
  is why this took a session to find rather than a minute. Every refusal past the
  point where the round is identified now says why, in the goalplan ledger, and
  stays fail-open: a note that cannot be written must not break a subagent's exit.

## [0.2.2] — 2026-08-15

### Fixed

- **The audit and check edges could be crossed without an audit or a check.**
  0.2.1 closed the three gates around them; these are the two edges themselves,
  and `A>B` was the worst of the four — 124 of 323 crossings under a second, 38%.

  `REVIEW-BINDING-01` — the verdict is written by a SubagentStop observer when a
  reviewer subagent actually ends its turn, and by nothing else. An open/close CLI
  pair was designed first and discarded: closing a round with a verdict you supply
  is the same self-attestation, spelled with two commands. So there is no close
  verb. A round binds to the session, the work-phase, the plan unit `P>A`
  validated, and a nonce minted on that edge — without the nonce, re-planning
  through `A>P` and back leaves an older approval indistinguishable from a current
  one. Sign-off is read only from the closing two lines of the reviewer's final
  message; the child transcript is never scanned, since a `LAUNCH`/`VERDICT`
  example inside the dispatch packet would otherwise sign off on itself.

  `CHECK-BINDING-01` — `C>D` first requires an `exitCode` at all (it was optional,
  so `checkOutput: "passed"` cleared the edge with nothing to say how the check
  ended), and then, on a bound session, a receipt produced by `cxc receipt test`.
  That producer runs the command and records what happened, so the number is
  observed rather than chosen. Identity is captured before and after the run: a
  command that rewrites tracked files produces no receipt, because a check cannot
  certify the tree it just changed. Receipts carry the session and a check epoch,
  so one from an earlier check of the same tree cannot be spent again.

  The shared receipt parser keeps its acceptance rules exactly as they were —
  tightening `kind: "test"` there would have invalidated every existing final-gate
  receipt, since final-gate calls the same function. Only the return shape widened;
  the extra requirements live in `check-gate.ts`, on the one edge that needs them.

  Both gates run before any write, so a refusal leaves state, the PABCD ledger and
  the goalplan untouched. Chat `orchestrate b` remains a human free-pass, as the
  phase contract has always said.

  What this does not do: neither gate authenticates provenance. A dummy reviewer
  that returns PASS is accepted, and a hand-written receipt still parses. They
  refuse the absent, the stale and the reused — not the forged.

### Changed

- Hooks 21 → 22. The new one observes explorer subagent exits and never blocks;
  the worker receipt gate is untouched.

## [0.2.1] — 2026-08-15

### Fixed

- **PABCD cycles could be recorded without happening.** Reported as "five or six
  cycles done as one or two, everything built in B, the audit skipped entirely."
  The first hypothesis was missing hooks; all 21 are registered and the installed
  cache is diff-identical to the repo, so that was wrong. Reading
  `.codexclaw/ledger.jsonl` instead: across 990 gated edges, `A>B` clears in under
  a second 124 times out of 323 (38%), 70 runs show two or more gated edges
  clearing in the same second, and the rate is rising — 20% in June, 23% in July,
  27% in August.

  Three gates now refuse the shapes behind it.

  `CYCLE-COMPLETION-01` — a work-phase can no longer be closed while its tasks are
  open. `advanceWorkPhase()` marked a phase done without reading its tasks and
  `remainingWorkPhases()` only checks phase status, so one D-close could retire a
  phase holding five unfinished units with nothing to show for it. The preflight
  runs before any write, so a refusal leaves state, the PABCD ledger and the
  goalplan untouched, and a bound session whose goalplan cannot be read is
  refused rather than waved through.

  `TRIGGER-AUTHORITY-01` — natural language can enter a cycle from IDLE but can no
  longer move one that is running. A phrase like "구현해" used to write `phase`
  directly, with no adjacency check, no attest and no ledger row, so IDLE jumped
  to B leaving no trace the ledger could show. The loop-arm branch now also runs
  before the trigger branch: "pabcd 여러 번 돌려서 구현해" reads as both, and the
  prompt that most clearly asks for a loop was getting a BUILD directive.

  `SOURCE-DELTA-01` — `B>C` is refused when the source is byte-identical to what it
  was on entry to B, since B is the implementation phase. Reuses
  `captureSourceIdentity()` rather than adding another tree hash. Advisory by
  design: committing work made in P also moves HEAD and passes, and a shared
  worktree attributes another session's edits to this one.

  Two things worth recording. The gate refused the very cycle that built it,
  because the work had been committed before entering B — the same shape observed
  one cycle earlier when nothing stopped it. And the first source-delta test
  failed because writing session state under `.codexclaw/` registered as a tree
  change, so the gate counted its own machinery as implementation work.

  What this does not do: cycle count is set by how many work-phases the roadmap
  lock registers, and no runtime gate can supply that after the fact. These gates
  hold the declared completion conditions and make violations visible.

### Added

- **Enforcement for the release gates.** Two repository rulesets:
  `protect-release-tags` (`v*`: no deletion, no update, no non-fast-forward) and
  `protect-main` (no deletion, no force-push, and eight required GitHub Actions
  contexts). Until now every gate shipped in 0.2.0-beta.1 was an early warning:
  `gh api rulesets` returned `[]`, so nothing stopped a direct push to `main` or a
  moved tag.

  Proven by refusal rather than by reading the configuration back — an unchecked
  commit pushed to a protected branch was rejected with *"8 of 8 required status
  checks are expected"*, and force-push and deletion were rejected by name.

  Scope, stated precisely: rulesets protect refs, not the Releases API, so
  `gh release create` by hand still skips the release gate. What it buys is that a
  published tag can no longer be re-pointed or deleted, which is what 050's rollback
  policy depends on. A repository admin can still edit a ruleset — the cleanup step
  in `devlog/_plan/260815_release_train_production/060_enforcement_layer.md` does
  exactly that, on purpose, so the residual is demonstrated instead of described.

## [0.2.0] - 2026-08-15

The first stable release since 0.1.0, and the first this project can point at and
say what is actually in it.

0.2.0-beta.1 shipped the release train but stayed a prerelease, so the releases
page still advertised 0.1.0 — 25 skills, 12 hooks, 801 tests — as the current
version. This release is that payload, verified and labelled honestly.

### Added

- **Scoped receipt requirements.** A release receipt now declares the release line
  it becomes mandatory in, so the nine MLB 1.0 tracks no longer block a 0.2.x
  release while still blocking the entire 1.0 line — including `1.0.0-rc.1`,
  because an rc of 1.0 owes 1.0 evidence.
- `cxc release classify`, one SemVer parser shared with the release workflow.
- `check-versions.mjs`: the published archive cannot claim a version other than the
  one being released.

### Fixed

- **An empty receipt array verified as ready.** The gate only inspected receipts
  that happened to exist, so a 1.0.0 candidate with `receipts: []` passed. The
  canonical set is now required, and omissions, duplicates and unknown names are
  rejected.
- **`requiredFrom` could have been self-authenticated.** `--candidate` accepts
  arbitrary JSON, so a manifest could have claimed its own evidence was out of
  scope. The canonical policy in code is authoritative and a disagreeing manifest
  is rejected.
- **The workflow's prerelease test was a substring match.** `case $VERSION in *-*)`
  classified the stable `1.0.0+build-with-hyphen` as a prerelease.
- **`--allow-deferred` no longer waives anything.** It would have cancelled out the
  scoping rule: an rc classified `prerelease` would have been handed the flag and
  skipped its due receipts. Exemption comes from scope alone; the flag survives only
  as manifest provenance.

### Notes

- Contents are identical in substance to 0.2.0-beta.1 plus the gate corrections
  above. Everything in that release ships here under an honest stable label.
- `v0.1.0` and `v0.2.0-beta.1` remain published and unmodified; both tags are
  protected by `protect-release-tags`.
## [0.2.0-beta.1] - 2026-08-15

The first release cut by the release train rather than by hand, and the first to
carry the runtime hardening merged as `dac77cc7` on 2026-08-09.

### Added

- **Inventory source of truth.** `plugins/codexclaw/scripts/inventory.mjs` derives
  the shipped skill/hook/component inventory from the payload and gates on SET
  equality in both directions. The previous gate compared cardinality only, so an
  equal-count manifest substitution passed while published docs drifted to 18
  hooks and 25 skills. `inventory.json` stores identities only — no counts, no
  commit SHA — so a number cannot be edited independently of the list it
  summarizes.
- **An executable release gate.** `cxc release init|receipt|platform|tests|
  inventory|verify` assembles a candidate manifest and refuses publication when a
  receipt is missing, stale, or captured on another commit. Schema v2 adds
  `capturedSha`/`capturedAt`, `testSuite`, `inventoryHash`, and `publishedCounts` —
  the last binds the published test badge to the measured suite, so a release
  cannot ship a fresh green run beside a stale public number.
- **A release train.** `release.yml` (tag or dispatch) measures, builds, reads
  exact-SHA CI conclusions, records receipts, verifies fail-closed, publishes with
  a payload archive plus `SHA256SUMS` and the candidate manifest, then re-reads the
  release to confirm the assets exist.
- **Packed-install lifecycle CI.** `packed-install.yml` proves the installed
  product, not just the source tree: an artifact lane (build, dist freshness,
  archive, dispatcher smoke with `cxc` absent from PATH) and a real `codex` lane
  (clean `CODEX_HOME`, `marketplace add --ref <sha>`, retrust, doctor, downgrade to
  v0.1.0, upgrade back with an asserted version change, remove, residue check).
- **macOS CI.** The primary development platform was previously untested.

### Fixed

- Every published inventory number now matches the payload: 28 skills, 21 hooks,
  8 components, 1,659 tests. The READMEs claimed 1,213 tests, the Korean and
  Chinese ones claimed 18 hooks and 27 skills, and the docs site claimed 25 skills.
- The three managed-worktree hooks shipped in the manifest but appeared in no
  published hook table.
- `cxc-ultraresearch` was advertised as a shipping skill across the docs site,
  `structure/INDEX.md` and the skill-hub catalog. It has not shipped since the
  protocol was absorbed into `cxc-search` Tier 3.
- Dead `devlog/_plan/mvp_*` references in `structure/INDEX.md`, and the missing
  `skill-search` component section.
- Committed `cxc-ops` build output had drifted behind source.

### Notes

- PR #1 was squash-merged as `dac77cc7`; the PR head `8f2efab` is not in `main`
  ancestry because GitHub rewrote it. That hardening ships publicly for the first
  time here.
- Marked a prerelease: the packed-install lane is new, and the MLB 1.0 receipts are
  recorded as deferred in the published candidate manifest rather than quietly
  omitted.
## [0.1.0] - 2026-07-06

First public release. 25 skills, 12 hooks, 801 tests.

[Unreleased]: https://github.com/lidge-jun/codexclaw/compare/v0.2.24...HEAD
[0.2.0]: https://github.com/lidge-jun/codexclaw/compare/v0.2.0-beta.1...v0.2.0
[0.2.0-beta.1]: https://github.com/lidge-jun/codexclaw/compare/v0.1.0...v0.2.0-beta.1
[0.1.0]: https://github.com/lidge-jun/codexclaw/releases/tag/v0.1.0
# Changelog

## 0.2.7 (2026-08-22)

Windows/Linux cross-platform optimization campaign (11 PABCD cycles,
devlog/_plan/260821_win-linux-optimization). Closes #29, #30, #31.

- attest gates batch every missing field into one rejection; new --attest-file
  for PowerShell (BOM-tolerant); reviewer agent_type wording corrected (#31)
- plan init no longer doubles a supplied YYMMDD prefix and preserves underscores;
  decade docs use 3-digit numbering (#30)
- loop criteria are registrable: init --criteria persists, add-criterion and
  add-work-phase verbs steer additively; goalplan loader names the exact failing
  field instead of "no plan found" (#29)
- scouting bundle: homedir-safe redaction, case- and 8.3-aware path matching
  (P0 security fixes); doctor version regex repaired
- win-exec command ladder across bin, cxc-ops, skill-search, messenger-bridge:
  PATHEXT x PATH resolution, ComSpec route for .cmd/.bat, Store-stub 9009
  handling, venv Scripts\python.exe on win32, taskkill tree kill
- filesystem-based WSL residency detection (no wsl.exe subprocess) surfaced in
  doctor check 9 and the steering lock tier note
- CRLF-tolerant parsing via splitLines copies in six packages; hook-bench runs
  from a real tmpdir; .gitattributes eol policy
- worktree guard covers Remove-Item/ri/del/erase/rd with rmdir semantics
  preserved; UNC errors normalize to one signature
- hooks: lazy-load terminal-only verb modules (-22% win32 overhead, measured)
- CI: platform-smoke real-subprocess verifier, WSL lane (drvfs + ext4),
  autocrlf=true matrix cell, receipts upload
