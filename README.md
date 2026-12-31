**English** | [한국어](README.ko.md) | [中文](README.zh.md)

<p align="center">
  <img src="docs-site/public/logo.png" alt="codexclaw" width="140" />
</p>

<h1 align="center">codexclaw</h1>

<p align="center">
  Development discipline and multi-model subagents for <strong>OpenAI Codex</strong>,<br>
  packaged as a single plugin.
</p>

<p align="center">
  <a href="https://github.com/lidge-jun/codexclaw/actions/workflows/ci.yml"><img src="https://github.com/lidge-jun/codexclaw/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/tests-2%2C244-brightgreen" alt="2,244 tests">
  <img src="https://img.shields.io/badge/skills-23-blue" alt="23 skills">
  <img src="https://img.shields.io/badge/hooks-0-blue" alt="0 hooks">
  <a href="https://lidge-jun.github.io/codexclaw/"><img src="https://img.shields.io/badge/docs-codexclaw-black" alt="Documentation"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT"></a>
</p>

Workflow inspiration: [OMO / oh-my-openagent](https://github.com/code-yeongyu/oh-my-openagent). Some components are adapted from historical MIT-licensed LazyCodex/OMO; [credits, pinned sources and modifications](NOTICE.md). CodexClaw is a separate, unofficial project.

---

codexclaw turns the Codex runtime into a disciplined development environment. It does not ship its own agent harness — it layers skills, a command-line tool and components directly on `codex`, adding structured workflows, coding discipline, and multi-model orchestration that the base runtime doesn't provide.

## Features

**Dev Skill Family** — 10 surface-specific routers (`dev-architecture`, `dev-backend`, `dev-design`, `dev-testing`, `dev-security`, `dev-debugging`, `dev-data`, `dev-devops`, `dev-code-reviewer`, `dev-visualizer`) governed by a canonical parent (`dev`). Every router inherits the parent's rule classes, verification gate, and safety rules. Name a skill, for example `$cxc-dev`, to be sure it loads: since Codex 0.176 the model sees only skill names and locations by default, without the descriptions.

**PABCD Workflow** — Plan / Audit / Build / Check / Done, implemented as a file-backed FSM with attestation-gated transitions. Phases advance through `cxc orchestrate` commands; each transition carries structured evidence. A durable goalplan ledger tracks work phases, success criteria, and captured proof across multiple cycles.

```
IDLE ── P ── A ── B ── C ── D ── IDLE
       │    │    │
      gate  gate gate
       └────┴────┴──── I (Interview, context preserved)
```

**Research-first loop** — ask for `$cxc-loop` and the agent keeps working through PABCD cycles until the goal is complete. It researches before it plans. A standard plan sends two read-only research lanes together, a deep one three or four, and a small revertible fix states in one sentence why it skips research. Lanes are low-cost explorer subagents or, when installed, Aside in the background. `P>A` refuses a plan without that research entry. It checks that the record exists and is complete, and cannot tell whether a source was really read. See the [research gate](plugins/codexclaw/skills/pabcd/references/research-gate.md).

Codex's native goal starts the next turn. `cxc loop status` prints the current phase, the unmet criteria and the next command, also after compaction. `cxc loop finish` prints `LOOP DONE` only when every work phase is done and every criterion has evidence. Nothing blocks an agent that ends the goal without running it.

**Design process** — for a new page, `dev-design` first surveys the trade for facts and then goes to a very different feeling. It plans the whole page the way a film is composed, with scrolling to play it: one subject goes on from scene to scene and really changes, and every scene is composed anew. The typeface is chosen from one picture that shows the real headline in several real faces. Before anyone builds, the plan fixes for each of three versions where title, sentence and action stand, in three clearly different ways. The bare openings are compared side by side before any polish. Then each version is finished as an opening with its next scene. All of them are kept, and a person chooses. Finishing is a step of its own: the whole scroll on one sheet, a written list of what looks unfinished, repairs, and a second look by an agent that did not build the page. Lint runs last, and whoever made the page cannot clear its warnings. Small fixes skip this.

**Apps in use** — for an app, `dev-design` has eight rules for what happens when a person taps, types and goes back: fields, keyboard, chat and search, sheets, headers, the first message and permission prompts. Each ends in a test on the running app, and the sources are linked ([interaction craft](plugins/codexclaw/skills/dev-design/references/build/interaction-craft.md)).

**Background jobs** — `cxc bg run -- <command>` starts a job and `cxc bg drain` collects the finished results of the current session. A finished job wakes nobody. Results of other sessions in the same folder are only counted, and `--adopt` takes them.

**Multi-Model Subagents** — role-based dispatch (explorer / reviewer / executor / architect) with per-role model and prompt overrides. Configuration persists across sessions. The main agent reads it with `cxc subagents get <role>` and passes it to each spawn. A local GUI (Vite + React) provides visual config and, when opencodex is detected, a provider link bar. (Dashboard: build from a repo checkout for now; bundled in a follow-up release.)

An architect is consulted only when a plan changes a contract others depend on, a stored data format, a security boundary or module ownership, or when you ask for one. It comes after the research and sees the plan again only if main changed or rejected one of its decisions. Main owns the plan, and an independent reviewer still audits it. This is agent-followed guidance, not runtime enforcement. See the [planning lifecycle](plugins/codexclaw/skills/pabcd/references/phase-plan.md).

Architect follows the live spawn schema. When native `agent_type: "architect"` is exposed, use it. On V1 without an `agent_type` field, use `CXC-ROLE: architect` in the supported message or text item, attach `dev` and `dev-architecture`, and state the read-only task constraints. This logical role needs no exception approval or registration; it does not claim a native read-only sandbox. A typed schema missing architect still needs authorized `cxc subagents register architect`, a fresh session and a live-schema check, without aliasing explorer/reviewer. Registration is never performed by dispatch. Design consultation and independent audit remain separate.

Subagent settings resolve **per role: project → global → original session**. Open **Global Settings** to edit user defaults in `$CODEXCLAW_HOME/subagents.json` (default `~/.codexclaw/subagents.json`). The existing **Subagents** page edits `<project>/.codexclaw/subagents.json`: each model dropdown offers **Main model**, **Global settings**, and individual models. Global settings follows the entire role's defaults, including effort and prompt; choose a main/direct model to customize that project role. Existing explicit project entries and `effort: null` retain their meaning. Main model changes only the model source; session effort separately inherits the original session's effort.

The shared catalog reads OCX's enabled models with the non-mutating `ocx models live --json`, refreshes after a short cache lifetime, and supports **Refresh models**. Disabled or pending models are excluded. If OCX is absent it reads the configured Codex catalog (`model_catalog_json`, with `CODEX_MODELS_CACHE_PATH` override). An unavailable source yields an explicit error or labeled last-known list, never a fabricated four-model roster. The dashboard restricts effort choices to the model's advertised supported values; CLI/MCP validation still validates wire values only, not model-specific compatibility.

CLI list/get/set/reset accept trailing `--global`. MCP `subagents_get`/`subagents_set` and GET `/api/subagents?scope=global` / POST `scope: "global"` share the same store. `inherit: true` removes the selected scope's entire role override; `effort: null` only clears effort. The former unpublished `$CODEX_HOME/codexclaw/subagents.json` path is read only if the canonical file is absent and `CODEXCLAW_HOME` is not explicitly set. The first explicit global edit/reset preserves its other roles in the canonical file and leaves the old file untouched.



**Recall** — searches past Codex conversations and the memory store from disk artifacts before asking the user, so context survives session boundaries and compaction. The chat index is `~/.codexclaw/recall/index-v3.sqlite`, one file per index format, so an older codexclaw cannot empty it. The first search builds it.

**Repo Map** — `cxc map <dir>` parses a folder with tree-sitter and lists its files with the symbols they define, so the agent can choose what to read before deep `rg` dives. (Needs `uv`, or Python 3 with the packages from [requirements.txt](plugins/codexclaw/skills/repo-map/scripts/requirements.txt).)

**Skill Search** — `cxc skill search <query>` discovers dormant skills across cli-jaw-skills (primary), ClawHub, and Hermes catalogs. `cxc skill show <id>` loads them on demand.

## Install

2 lines to install. No build step, no npm install, no config edits.

```bash
codex plugin marketplace add https://github.com/lidge-jun/codexclaw
codex plugin add codexclaw@codexclaw
```

Then restart Codex. codexclaw registers [no lifecycle hooks](https://lidge-jun.github.io/codexclaw/reference/hooks/), so there is nothing to approve. The automatic blocks of earlier versions ended with the hooks, and that page lists each one with what remains. Everything runs from chat, and the terminal surface ships too — the payload includes its own `cxc` dispatcher, so agent-driven `cxc orchestrate` commands work on every install:

- "Show me the PABCD status."
- "Interview me first, then draft a diff-level plan."
- "Plan this with codexclaw PABCD and use multi-model subagents."

### Where codexclaw keeps plans and ledgers (optional)

In repositories whose origin owner is not on your allowlist, codexclaw keeps its plan units, ledgers, goalplans and evidence outside the checkout, in `~/.codexclaw/projects/<host__owner__repo-hash>/`, so nothing codexclaw-related becomes committable there and the record survives worktree removal. `cxc state path` shows the mode and directories for the current checkout and `cxc devlog path` prints where plan units go. Set the allowlist, a different root, or a per-repository mode in `$CODEXCLAW_HOME/config.json`:

```json
{"state":{"ownerAllowlist":["your-github-user"],"root":"/abs/path/private-state","projects":{"github.com/acme/app":"external"}}}
```

`CODEXCLAW_STATE_MODE` (`repo`, `local`, `external`, `none`) and `CODEXCLAW_STATE_ROOT` override it. If the root is a private git repository, `cxc state sync` pulls, commits and pushes it without forcing. A repository that forbids committing plans can keep only its plans outside the checkout with `CODEXCLAW_PLANS_DIR` or `state.plansDir` (absolute); plan edits there still satisfy the B>C source check. Details: `structure/80_state_layout.md`.

To move an existing enterprise checkout's in-repo state (`devlog/` and the durable part of `.codexclaw/`) out of the repository, close any running PABCD cycle to IDLE, then from the checkout:

```bash
cxc state path              # expect "mode: external" and the target directories
cxc state migrate           # dry run: lists every move, union-merge, conflict and skip
cxc state migrate --apply   # moves; conflicts keep both copies, tracked files stay put
```

If the checkout resolves to `repo` mode, run the migrate commands with `CODEXCLAW_STATE_MODE=external` in front, or set `state.projects["github.com/<owner>/<repo>"]` to `"external"` first.

<details>
<summary><b>Update / uninstall / optional CLI</b></summary>

```bash
codex plugin marketplace upgrade codexclaw   # update
codex plugin remove codexclaw@codexclaw      # uninstall
```

Restart Codex after an upgrade. A session that was open during the upgrade keeps its old hook list until then.
Upgrading to 0.1.1+ also delivers the payload CLI (`bin/cxc.mjs`); existing installs must upgrade (or re-add) to receive new top-level directories.
Then open a new thread: skills and the CLI load when a session starts. `cxc --version` prints the running build. Skills can come from a newer machine than the installed CLI (a GOAT thread started elsewhere), so a skill may name a verb the installed CLI lacks: `cxc loop pr-record` needs 0.2.43+, and a 0.2.42 CLI ignores the records it writes. Upgrade that host; builds after 0.2.43 name their version and this command when they meet a verb or record newer than themselves.

The CLI has two tiers. Every install ships the payload dispatcher — no PATH setup needed. When `cxc` isn't on PATH, run it like this:

```bash
node "<plugin-root>/bin/cxc.mjs" orchestrate status
```

Inside Codex, omit `--session`. In a plain terminal, pass `--session cli` to `orchestrate`, `loop` and the other PABCD commands.

A PATH-level `cxc` is an optional convenience from a repository checkout (also unlocks `cxc gui`):

```bash
git clone https://github.com/lidge-jun/codexclaw
alias cxc='node /path/to/codexclaw/bin/codexclaw.mjs'   # or: npm link
```

</details>

## Development install (dogfooding)

To change codexclaw while running it inside Codex, install your working checkout as a **real
plugin copy** from a local marketplace rooted at the repo:

```bash
scripts/dev-install.sh
```

That is the whole setup. The script points the `codexclaw` marketplace at your checkout itself,
including when a published git marketplace already holds that name — adding it by hand would fail
with `marketplace 'codexclaw' is already added from a different source`.

A git-source marketplace pins a commit, so a checkout under active development has to use the
local source — otherwise Codex keeps loading the pinned snapshot no matter what you edit.

### Why not symlinks

An earlier `scripts/dev-symlink.sh` replaced each child of the plugin cache version directory with a
symlink into the repo, so edits were live with no reinstall. Codex does not resolve those
symlinked entries reliably and the plugin can silently fail to load, so that track is retired.
When `dev-install.sh` finds any symlink left in the plugin cache it clears the whole cache
directory and reinstalls from scratch.

### What the install actually does

`codex plugin add codexclaw@codexclaw` copies the payload into
`~/.codex/plugins/cache/codexclaw/codexclaw/<version>/` and **prunes files that no longer exist in
the source**. A same-version reinstall is therefore a true resync rather than a no-op, which is why
re-running the script is the whole update loop and the manifest version never needs bumping.

| Command | Effect |
|---|---|
| `scripts/dev-install.sh` | build components, repoint the marketplace if it drifted, clear stale symlinks, reinstall, prune old version dirs, run doctor |
| `scripts/dev-install.sh --no-build` | the same without `npm run build`, for skill or docs-only edits |
| `scripts/dev-install.sh --status` | report source, manifest version, marketplace root, cache roots and symlink count; change nothing |

### The update loop

Edit -> `scripts/dev-install.sh` -> **open a new Codex thread**. Skills and MCP tools are read
when a session starts, so the thread you are in does not pick up the change.

### Verifying the install

```bash
VER=$(python3 -c "import json;print(json.load(open('plugins/codexclaw/.codex-plugin/plugin.json'))['version'])")
CACHE=~/.codex/plugins/cache/codexclaw/codexclaw

diff -rq plugins/codexclaw "$CACHE/$VER"   # installed payload matches the checkout
find "$CACHE" -type l | wc -l              # expect 0 — no symlinks survived
node "$CACHE/$VER/bin/cxc.mjs" doctor       # expect: overall: PASS
```

To go back to the published track, remove the local marketplace and re-add the git URL:

```bash
codex plugin remove codexclaw@codexclaw
codex plugin marketplace remove codexclaw
codex plugin marketplace add https://github.com/lidge-jun/codexclaw
```

## Architecture

```
plugins/codexclaw/
│
├── bin/cxc.mjs                  payload CLI dispatcher (ships with every install)
│
├── skills/                      23 skill folders
│   ├── dev/                     canonical parent — work classifier, routing, verification gate
│   ├── dev-*/                   11 surface routers (architecture → visualizer)
│   ├── pabcd/                   PABCD workflow phases + attestation
│   ├── loop/                    durable goalplan + completion check
│   ├── interview/               IPABCD requirements discovery
│   ├── search/                  web search + evidence routing ladder
│   ├── recall/                  past-session + memory store search
│   └── repo-map/                tree-sitter structure map
│
├── components/                  9 isolated feature modules (src + dist)
│   ├── pabcd-state/             FSM engine, session files, orchestrate CLI, attest gates
│   ├── subagent-config/         per-role model/prompt store + MCP surface
│   ├── recall/                  disk-artifact search across sessions + memory
│   ├── skill-search/            remote catalog query (jaw / clawhub / hermes)
│   ├── provider-bridge/         read-only opencodex detection
│   ├── messenger-bridge/        Telegram/Discord adapter (cxc serve)
│   ├── bg-wake/                 background jobs (cxc bg)
│   ├── config-guard/            plugin enable/disable/status
│   └── cxc-ops/                 doctor + reset utilities
│
└── gui/                         local dashboard (Vite + React, build from source)
```

_The PATH-level `cxc` entry (`bin/codexclaw.mjs` + `cli/` workspace) lives at the repository root; the payload's `bin/cxc.mjs` dispatcher covers the same verbs (minus `gui`) on marketplace installs._

## Dev Skill Family

Every coding task is classified (C0-C5) before process depth is chosen. The parent `dev` skill routes to surface-specific routers based on what's being changed:

| Surface | Router | Also loads |
|---------|--------|------------|
| Backend / API | `dev-backend` | `dev-security` for auth |
| Frontend / UI / design | `dev-design` | direction, copy, build and audit modes in one skill |
| Database / data | `dev-data` | `dev-backend` for migrations |
| Tests / QA | `dev-testing` | `dev-design` for browser QA |
| Security | `dev-security` | surface-specific router |
| Architecture | `dev-architecture` | boundaries and module layout |
| Debugging | `dev-debugging` | surface-specific router |
| DevOps / infra | `dev-devops` | `dev-security` for credentials |
| Code review | `dev-code-reviewer` | `dev-security` + `dev-testing` |
| Diagrams, visual documents, HTML/SVG reports and PDF composition | `dev-visualizer` | Available document-format owner for export |

Each router carries its own modular references (loaded on demand, never preloaded) and inherits the parent's verification gate, rule classes, and safety rules.

**Design skill downstream.** `dev-design` references are mirrored to [noslopdesign](https://github.com/lidge-jun/noslopdesign) as `noslop-design` by a fixed rule table ([rules.mjs](https://github.com/lidge-jun/noslopdesign/blob/main/scripts/lib/rules.mjs)). Inside `dev-design`, cross-skill references should use `dev-design` (bare or `cxc-`-prefixed), `` `dev-backend` ``, `` `dev-testing` ``, `` `dev-security` ``, `` `dev-devops` `` and `` `dev` §0.2 `` / `§0.4`; links into `loop`, `qa`, `dev-visualizer` or `kwrite` need a matching rewrite there. Keep `Source:` and `Adapted from` lines at line start and do not rename the folder. Forms outside this list are mostly caught by its leftover check, which blocks that repo's weekly sync and opens an issue there.

**Visualizer maintenance — codexclaw first, Aside follows.** Shared fixes are implemented and verified here before they are ported to `aside-visualizer`; an Aside issue closes only after the downstream port is merged and its acceptance criteria are verified. Preserve Aside’s host adapters and standalone/no-Chrome paths. See the [port workflow](plugins/codexclaw/skills/dev-visualizer/reference/port-maintenance.md). This is a maintenance direction, not permission for independent action: ordinary artifact requests do not authorize repository work, installation, publication or a separate loop. Pick a `draft`, `standard` or `publication` assurance profile for the requested artifact.

## CLI

```bash
cxc orchestrate P|A|B|C|D|status|reset   # PABCD phase control
cxc loop status                           # current position and next command
cxc loop finish                           # LOOP DONE, or the reasons it is not
cxc loop <verb>                           # durable goalplan: init/show/validate/steer/ready and more
cxc scan record                           # record interview questions, answers and scan rounds
cxc bg run|list|get|cancel|drain          # background jobs
cxc map <dir>                             # tree-sitter structure map
cxc skill search <query>                  # remote skill discovery
cxc skill show <id>                       # load a discovered skill
cxc help                                  # command reference
```

On marketplace installs without a PATH-level `cxc`, the same verbs run as `node "<plugin-root>/bin/cxc.mjs" <verb>`.

## Ecosystem

codexclaw is the reference implementation. The methodology and skills are ported (agent-neutral, no plugin dependency) to:

| Repo | Role |
|------|------|
| [pabcd_initiative](https://github.com/lidge-jun/pabcd_initiative) | Methodology spec + docs-site + agent-neutral skill set |
| [cli-jaw](https://github.com/lidge-ai/cli-jaw) | Boss/employee agent harness with skills_ref submodule |
| [ima2-gen](https://github.com/lidge-ai/ima2-gen) | Image generation tool with ima2-front/ima2-uiux skills |
| [noslopdesign](https://github.com/lidge-jun/noslopdesign) | Standalone `dev-design` as `noslop-design` (0.3; `noslop-frontend` / `noslop-uiux` are redirects), synced weekly from here |

## Documentation

Plugin documentation: **[lidge-jun.github.io/codexclaw](https://lidge-jun.github.io/codexclaw/)**

Development install and the dogfood loop: **[Dogfood & Dev Install](https://lidge-jun.github.io/codexclaw/development/dogfood-dev-install/)**

Runtime trust boundaries and resource limits: **[docs/security-hardening.md](docs/security-hardening.md)**

Methodology and research provenance: **[lidge-jun.github.io/pabcd_initiative](https://lidge-jun.github.io/pabcd_initiative/)** — skill architecture, delegation economy, loop contracts, devlog records, and the arXiv-backed claim ledger.

## Contributing

Pull requests target the `dev` integration branch; `main` moves by maintainer promotion and carries releases.

Setup, checks and commit rules: [CONTRIBUTING.md](CONTRIBUTING.md). Report a security problem as described in [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). Copyright, upstream provenance and third-party scope: [NOTICE.md](NOTICE.md).

Third-party: RepoMapper (MIT, Pete Davis) and Aider tree-sitter queries (Apache-2.0). See [`NOTICE.md`](plugins/codexclaw/skills/repo-map/scripts/NOTICE.md).
