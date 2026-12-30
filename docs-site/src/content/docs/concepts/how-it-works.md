---
title: How It Works
description: How the codexclaw skills, MCP server and CLI work with the .codexclaw file state.
---

codexclaw is one plugin. Its manifest registers skills and an MCP server with Codex, and the payload
ships the `cxc` command. State lives mostly in the project under `.codexclaw/`.

```mermaid
flowchart LR
  A["Codex runtime"] --> B["codexclaw plugin manifest"]
  B --> C["Skills"]
  B --> E["MCP server"]
  B --> F["cxc CLI"]
  C -->|"the agent runs"| F
  F --> G[".codexclaw/sessions/&lt;id&gt;.json"]
  F --> H[".codexclaw/ledger.jsonl"]
  E --> I[".codexclaw/subagents.json"]
  J["optional opencodex"] --> K["detect-only provider status"]
  K --> F
  F --> L["component CLIs"]
  L --> M["optional loopback messenger bridge"]
```

## Skills

Skills carry the development discipline. Five skills are implicit-visible in the shipped
`agents/openai.yaml` files: `dev`, `pabcd`, `recall`, `loop`, and `dev-design`.
Everything else (`correct`, `search`, `interview`, `dev-backend`, `dev-testing`, `qa`, `repo-map`, `ast-grep`, ...) loads on
demand by explicit mention or `cxc-dev` routing. Name a skill to be sure it loads: since Codex 0.176 the model
sees skill names without their descriptions by default. See the [Skills guide](/codexclaw/guides/skills/).

## No lifecycle hooks

codexclaw registers no Codex lifecycle hook, so nothing runs around a command, an edit or a prompt.
Checks happen when a `cxc` command runs:

| Moment | Command | What it checks |
|---|---|---|
| Phase change | `cxc orchestrate <phase>` | Legal order, attestation, plan folder, research entry, audit verdict, source change, test receipt |
| Start of a goal turn | `cxc loop status` | Read-only. Prints the position and the next command |
| End of the loop | `cxc loop finish` | Every live work phase done, every criterion met with evidence, no open cycle |

Everything between those moments is guidance in the skills. The [hooks page](/codexclaw/reference/hooks/)
lists the automatic protections that ended.

## MCP server

The subagent-config MCP server exposes `subagents_get`, `subagents_set`, and `catalog_list`. It
reads and writes role → model/prompt config in `.codexclaw/subagents.json`. See the
[MCP Tools reference](/codexclaw/reference/api-mcp/).

## CLI

The `cxc` / `codexclaw` binary is a thin delegator over the compiled component CLIs:
`enable` / `disable` / `uninstall` / `status` / `config` route to config-guard, `doctor` / `reset` to
cxc-ops, `orchestrate` / `freeze` / `metric` / `divergence` / `loop` / `goalplan` to
pabcd-state, `chat` / `memory` to recall, `skill search` / `skill show` to skill-search, `map`
to the repo-map skill, `subagents` to subagent-config, `bg` to bg-wake, `provider` to provider-bridge,
`serve` / `service` to messenger-bridge, and `gui` to the Vite dashboard. See the
[Commands reference](/codexclaw/reference/commands/).

The CLI has two tiers for v0.1.1. The marketplace payload ships its own dispatcher at
`bin/cxc.mjs`, so every install can run `node "<pluginRoot>/bin/cxc.mjs" <command>`. Placing
`cxc` itself on `PATH` is a repo-checkout convenience (npm link or a shell alias).

## Components

Nine component packages provide the CLI, MCP, search, and bridge implementations. The
dashboard GUI is a separate workspace package.

| Component | Role |
|---|---|
| `bg-wake` | Background jobs: `cxc bg run`, `list`, `get`, `cancel` and `drain`. |
| `config-guard` | Enable/disable/status for declared Codex feature flags. |
| `cxc-ops` | `doctor` and scoped `.codexclaw/` reset helpers. |
| `pabcd-state` | IPABCD state machine, phase gates, durable goalplan, loop status and finish. |
| `provider-bridge` | Read-only `ocx` provider detection. |
| `subagent-config` | MCP tools and per-role model/prompt store. |
| `recall` | Read-only past chat/memory search over Codex-owned artifacts. |
| `messenger-bridge` | Optional loopback GUI/API relay from Telegram/Discord to stock `codex exec`. |
| `skill-search` | Remote dormant-skill search/show over jaw, hermes, clawhub, and GitHub sources. |

## File state

All durable state lives under the project `.codexclaw/` directory — session JSON, the append-only
transition ledger, the interview scan-evidence ledger, subagent config, and, when `cxc serve` is
opted in, `.codexclaw/bridge.db`. Recall also keeps a rebuildable user-level search cache under
`~/.codexclaw`. See the [State Model](/codexclaw/concepts/state-model/).
