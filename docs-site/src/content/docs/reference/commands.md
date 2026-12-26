---
title: Commands
description: The cxc / codexclaw commands and their arguments.
---

The `cxc` and `codexclaw` binaries are the same thin delegator over the compiled component CLIs.
The live dispatch set is `enable`, `disable`, `uninstall`, `status`, `orchestrate`, `freeze`,
`metric`, `divergence`, `loop`, `goalplan`, `plan`, `scan`, `receipt`, `release`, `session`, `state`, `devlog`,
`config`, `doctor`, `reset`, `bg`, `subagents`, `map`, `provider`, `chat`, `memory`, `skill`, `gui`, `serve`,
and `service`.

Inside Codex, omit `--session`. The commands that change PABCD state verify the session through
`CODEX_THREAD_ID` and refuse another session's id. In a plain terminal, pass `--session cli`.

:::caution[Two CLI tiers]
For v0.1.1 the plugin payload ships its own dispatcher at `bin/cxc.mjs`, so every marketplace
install has a working terminal surface: `node "<pluginRoot>/bin/cxc.mjs" <command>`. A PATH-level `cxc` / `codexclaw` binary remains a repo-checkout convenience
(npm link or a shell alias to `bin/codexclaw.mjs`). The payload dispatcher excludes `gui`
(repo-checkout-only) and prints a pointer instead.
:::

Every command takes `--help` or `-h`, prints its usage and changes nothing. A flag that a command does not know is
refused before anything is written. For `cxc bg run` and `cxc receipt test`, the words after `--` belong to the command
that they run.

## Live commands

| Command | Delegates to | Purpose |
|---|---|---|
| `cxc enable` | config-guard | Turn on the Codex feature flags codexclaw declares, back up `config.toml`, and write the install manifest. (Skills and MCP are registered by `plugin.json`, not by this command.) |
| `cxc disable` / `cxc uninstall` | config-guard | Revert exactly what codexclaw turned on, per flag and per managed key. |
| `cxc status` | config-guard | Report the live enabled-state of the declared feature flags. |
| `cxc orchestrate <verb>` | pabcd-state | Drive PABCD phase state (see below). |
| `cxc freeze` | pabcd-state | Freeze the interview plan and surface the goal-activation handoff. |
| `cxc metric <verb>` | pabcd-state | Record/show true-objective metrics for emergence-harness loops. |
| `cxc divergence <verb>` | pabcd-state | Record divergence mode and grounded candidate archive entries. |
| `cxc loop <verb>` | pabcd-state | Manage the project-local durable goalplan, show the loop position (`status`) and check completion (`finish`). See below. |
| `cxc goalplan <verb>` | pabcd-state | Deprecated alias for `cxc loop <verb>`. |
| `cxc plan init <slug>` | pabcd-state | Scaffold the `devlog/_plan` unit the P→A plan gate verifies. |
| `cxc scan record` | pabcd-state | Record interview questions, answers and contradiction-scan rounds (see below). |
| `cxc doctor` | cxc-ops | Check the plugin files, feature flags, session state and recall index, with a repair command for each problem. |
| `cxc reset` | cxc-ops | Clean up codexclaw operational state. |
| `cxc receipt test -- <command>` | pabcd-state | Run a check in phase C and record its result for `C → D`. |
| `cxc session current` / `bind` / `source <worktree>` | pabcd-state | Show or bind the verified session, or bind a linked source worktree. |
| `cxc state path` / `sync` / `migrate`, `cxc devlog path` | pabcd-state | Show, sync or move the durable state, and print where plans go. |
| `cxc config list` / `get` / `set` / `unset` | config-guard | Read or change the few `config.toml` keys codexclaw manages. |
| `cxc bg <verb>` | bg-wake | Run background jobs and collect their results (see below). |
| `cxc gui` | gui | Start the local dashboard (Vite). |
| `cxc subagents` | subagent-config | Read/write per-role subagent model and prompt config. |
| `cxc map` | repo-map | List the files of a folder with the symbols they define, from the `repo-map` skill. |
| `cxc provider` | provider-bridge | Show read-only opencodex (`ocx`) provider status (detect mode). |
| `cxc chat search` / `cxc chat index` | recall | Search or index read-only Codex rollout history under `CODEX_HOME` / `~/.codex`. |
| `cxc memory search` | recall | Search read-only Codex memory artifacts under `CODEX_HOME` / `~/.codex`. |
| `cxc memory status [--json] [--home PATH]` | recall | Read job-history counts and explicitly unknown extraction route/startup guard; no quota bypass or backlog inference. |
| `cxc skill search` / `cxc skill show` | skill-search | Search or show remote dormant skills from jaw, hermes, clawhub, or GitHub sources. |
| `cxc serve` | messenger-bridge | Start the opt-in loopback dashboard/API/messenger bridge on `127.0.0.1`. |
| `cxc service` | messenger-bridge | Install, uninstall, or inspect the macOS launchd service for `cxc serve`. |

:::note
The former hyphenated `chat-search` wrapper is not a live command. Recall is exposed as
`cxc chat search`, `cxc chat index`, and `cxc memory search`.
:::

## reset sub-grammar

```
cxc reset [--state|--generated|--goalplans|--all]
```

`cxc reset` deletes files at once. Without a flag it resets the session state, the same as `--state`.

## orchestrate sub-grammar

```
cxc orchestrate <I|P|A|B|C|D|status|reset> [--session <id>] [--cwd <path>] [--json] [--attest '<json>' | --attest-file <path>]
```

| Verb | Meaning |
|---|---|
| `I` | Enter the Interview phase. |
| `P` `A` `B` `C` `D` | Advance the PABCD cycle (each transition after `P` needs `--attest`). |
| `status` | Print the current phase and flags. |
| `reset` | Return the phase to `IDLE`. |

`status` and `reset` here are **phase-control** commands, distinct from the top-level
`cxc status` (config-guard) and `cxc reset` (cxc-ops).

### Attest shape

```jsonc
{ "from": "P", "to": "A", "did": "...", "planUnit": "devlog/_plan/260714_slug",
  "research": { "size": "skip", "reason": "..." } }   // or { "size": "standard", "record": "001_research.md" }
{ "from": "A", "to": "B", "did": "...", "auditOutput": "<verdict tail>", "auditVerdict": "pass" }
{ "from": "B", "to": "C", "did": "..." }
{ "from": "C", "to": "D", "did": "...", "checkOutput": "<test/build tail>", "exitCode": 0 }
```

With a bound goalplan every one of these edges also needs `workPhaseId`, and `C → D` needs `testReceiptPath`. On
Windows use `--attest-file`. See [PABCD Workflow](/codexclaw/guides/pabcd/).

## metric sub-grammar

```
cxc metric record --session <id> --name <metric> --value <number> [--source operator-entered|evaluate.sh] [--work-phase <id>] [--json]
cxc metric ingest --session <id> [--source evaluate.sh] [--work-phase <id>] [--json] < output.txt
cxc metric show --session <id> [--json]
cxc metric kind --session <id> [satisfy|maximize] [--json]
```

`metric ingest` reads `METRIC name=value` lines from stdin. Remote judge scores are
operator-entered; local harness output should use `source=evaluate.sh`.

## divergence sub-grammar

```
cxc divergence mode --session <id> on|off [--cwd <owner-root>] [--collapse P|D] [--reason <text>]
cxc divergence candidate add --session <id> [--cwd <owner-root>] --kind strong-1|add-1|alternative --title <text> --rationale <text> --source <url> [--source <url>...]
cxc divergence candidate list --session <id> [--cwd <owner-root>] [--json]
```

Use `--cwd <owner-root>` when recording from a child worktree so the owner worktree
keeps the single candidate archive.

`candidate add` also accepts `--status proposed|built|checked|kept|discarded`,
`--change-class parameter-tweak|branch-toggle|state-space-redesign|evaluator-change`,
`--killed-at-phase P|A|B|C|D`, `--worktree <path>`, and `--json`.

## freeze sub-grammar

```
cxc freeze [--dry-run] [--session <id>] [--cwd <path>]
```

`--dry-run` verifies the session like a real run and writes nothing.

## scan sub-grammar

```
cxc scan record [--session <id>] [--cwd <path>] [--contradictions N] [--high N]
                [--asked <questionId>=<question>]... [--answer <questionId>=<reply>]...
                [--derive] [--map <questionId>=<dimension>]...
                [--dim <dimension>=<level>]... [--known <dimension>=<text>]...
                [--unknown <dimension>=<text>]... [--confidence <dimension>=<0..1>]...
```

`scan record` records one interview contradiction-scan round. It performs both halves of the
recording contract: it appends a `scan_completed` event to the per-session interview ledger
(`.codexclaw/interviews/<id>.jsonl`) and increments the tracker's `scanRounds` /
`lastScanRoundId` counters via session state. Recorded rounds are what the I→P readiness gate
reads, so scans count toward the gate without an override.

`--asked` records a question put to the user and `--answer` the reply. `--derive` with `--map` counts an answered
question for a readiness dimension. The record does not prove that the user said it.

## loop / goalplan sub-grammar

```
cxc loop init --objective <text> [--session <id>] [--criterion <text>]... [--supersede <reason>] [--schema-version 1] [--cwd <path>]
cxc loop show (--slug <slug> | --objective <text> | --session <id>) [--cwd <path>]
cxc loop validate (--slug <slug> | --objective <text> | --session <id>) [--cwd <path>]
cxc loop steer [--session <id>] --batch-json <path-or-json> [--cwd <path>]
cxc loop add-criterion [--session <id>] --criterion <text> [--surface logic|web|tui|desktop] [--presented native] [--cwd <path>]
cxc loop add-work-phase [--session <id>] --id <id> --title <text> [--depends-on <id>]... [--criterion <criterion-id>]... [--cwd <path>]
cxc loop ready (--slug <slug> | --objective <text> | --session <id>) [--json] [--cwd <path>]
cxc loop add-task [--session <id>] --work-phase <id> --id <id> --title <text> [--depends-on <task-id>]... [--cwd <path>]
cxc loop complete-task [--session <id>] --work-phase <id> --id <id> --outcome <text> [--cwd <path>]
cxc loop meet-criterion [--session <id>] --id <id> --evidence <text> [--cwd <path>]
cxc loop ask [--session <id>] --id <id> --question <text> [--recommendation <text>] [--option <text>]... [--work-phase <id>]... [--criterion <criterion-id>]... [--cwd <path>]
cxc loop decide [--session <id>] --id <id> --answer <text> [--cwd <path>]
cxc loop link-criterion [--session <id>] --work-phase <id> --criterion <criterion-id>... [--cwd <path>]
cxc loop cycle-work-phase [--session <id>] --work-phase <id> [--cwd <path>]
cxc loop pr-record [--session <id>] --pr <url|number> [--cwd <path>]
cxc loop finish [--session <id>] [--cwd <path>]
cxc loop status [--session <id>] [--cwd <path>]
cxc loop --help
```

`status` is read-only and prints the next command. `finish` prints one line that starts with `LOOP DONE` for a complete
plan, and otherwise exits 1 with the reasons. `init` refuses to replace an open cycle or an unfinished plan.
`--supersede` gives up an unfinished plan and records the reason. `pr-record` lets `B → C` accept a change that
already landed as a pull request, and does not count towards completion. `cycle-work-phase` records the work phase
of a cycle that an older version opened, when `status` shows it as unknown and the user has named it.

Unknown flags, stray positionals, missing values, and flags on the wrong verb are rejected before dispatch. Every value flag also accepts `--flag=value`; use that form for a value that starts with `--`.
`cxc goalplan <verb>` is a deprecated alias that dispatches to the same component and parser.

## bg sub-grammar

```
cxc bg run [--note "..."] -- <command...>
cxc bg list [--json]
cxc bg get <id> [--tail N]
cxc bg cancel <id>
cxc bg drain [--session <id>] [--cwd <dir>] [--adopt] [--json]
```

Jobs belong to the folder where `bg run` was called. `drain` hands over the finished jobs of the current session, up
to five per call, and marks them delivered. Jobs of other sessions appear as a count. `--adopt` takes them and labels
them `(adopted)`, so use it only when their session is over or was your own subagent. `--cwd` names the folder that
holds the session state, for a linked worktree. Nothing wakes the agent when a job ends.

## map sub-grammar

```
cxc map [path] [--map-tokens N|--budget N] [--chat-files <path>...] [--mentioned-idents <name>...] [--verbose]
```

`map` runs the `repo-map` skill's vendored tree-sitter mapper. It is a stateless
overview command for unfamiliar repositories and degrades to an install hint when Python
dependencies are missing. Files rank equally unless `--chat-files` or `--mentioned-idents` puts some first.

## skill sub-grammar

```
cxc skill search "<query>" [--source jaw|hermes|clawhub|gh|all] [--limit N] [--json] [--refresh]
cxc skill show <id> [--source jaw|hermes|clawhub] [--json] [--refresh]
```

`skill` delegates to the `skill-search` component for remote dormant-skill search/show. It caches
catalog fetches under the user-level codexclaw cache and can serve stale cache entries if a remote
source is unavailable.

## recall sub-grammar

```
cxc chat search "<query>" [--days N] [--cwd PATH] [--role user|assistant|tool] [--source main|subagent|all]
                         [--limit N] [--context N] [--any] [--all] [--no-tools]
                         [--recent] [--rank] [--scan] [--no-refresh] [--json] [--full] [--home PATH]
cxc chat index [--rebuild] [--compact] [--status] [--json] [--home PATH] [--index-path PATH]
cxc memory search "<query>" [--days N] [--limit N] [--any] [--no-synonyms]
                          [--cwd PATH] [--cwd-only PATH] [--no-chat] [--json] [--home PATH]
cxc memory requeue [--apply] [--include-context-window] [--kind K] [--limit N] [--retries N] [--json] [--home PATH]
cxc memory prune [--apply] [--older-than-days N] [--json] [--home PATH]
```

`--rank` names the default relevance order. Memory `--days` defaults to 0 (full
history); chat `--days` defaults to 7. `cxc enable` turns on
`memories.dedicated_tools` so the native `memories.search` / `read` / `list` /
`add_ad_hoc_note` tools appear. codexclaw does not block the write tool. The
skills tell the agent to use it only when the user asks.

The chat index is `~/.codexclaw/recall/index-v3.sqlite`, one file per index schema. The first search builds it, and
opening an index never replaces a file with another schema. `--rebuild` refuses one with a newer schema. An empty
index with `--no-refresh` falls back to the raw scan with a warning. The old shared `index.sqlite` is left alone.

The search commands do not write Codex data. The index stays under a 48 MB budget
(`CODEXCLAW_RECALL_MAX_MB`) by trimming the least recently active sessions, and `--scan` still searches those. Two
commands write the Codex memory database, and only with `--apply`. `cxc memory requeue` returns failed extraction jobs to
the queue, and `cxc memory prune` deletes exhausted jobs older than 90 days, which the host can never run again.

`cxc chat search` ranks by relevance: a BM25 lane and a trigram lane are fused with
reciprocal rank fusion, and freshness breaks ties among comparable matches. `--recent`
restores plain newest-first ordering. The raw scan path (`--scan`) has no lane scores and
is always newest-first.

## subagents sub-grammar

```
cxc subagents
cxc subagents register <architect|executor>
cxc subagents get <explorer|reviewer|executor|architect>
cxc subagents set <explorer|reviewer|executor|architect> --mode default|model [--model <id>]
                  [--effort <level>|--clear-effort] [--prompt <text>|--clear-prompt]
cxc subagents reset <role>
cxc subagents trust-token
```

Add `--global` at the end of `get`, `set` or `reset` for user defaults. These settings reach a child only when the main
agent reads and passes them.

## serve / service sub-grammar

```
cxc serve [--port <n>] [--cwd <path>]
cxc service install [--port <n>]
cxc service uninstall
cxc service status
```

`serve` / `service` are the messenger bridge's opt-in loopback surface: a local
`127.0.0.1` dashboard/API server plus messenger adapters that relay to stock `codex exec`.
They are not an external orchestrator server.


## Memory status observation scope

`cxc memory status` reads the native jobs database without changing it. The JSON
fields `effectiveExtractionRoute` and `startupGuardDecision` remain `unknown`:
a successful job or a quota-like error cannot prove the current startup guard.
`observationSource: "jobs-db"` names the collector, not successful database access;
read `state` and `detail` for availability. Existing recall/chat fallback remains
independent of native memory generation. Provider-bridge's default provider does
not establish the provider or account used for a memory extraction.
