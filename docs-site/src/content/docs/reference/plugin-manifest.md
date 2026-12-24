---
title: Plugin Manifest
description: The codexclaw .codex-plugin/plugin.json manifest with skills, MCP and interface metadata.
---

codexclaw is declared by a single manifest at `plugins/codexclaw/.codex-plugin/plugin.json`. It
tells Codex which skills and MCP servers to load.

## Top-level fields

| Field | Value |
|---|---|
| `name` | `codexclaw` |
| `version` | Release version with `+codex.<stamp>` cachebuster metadata; read the current installed manifest for the exact value. |
| `repository` | `https://github.com/lidge-jun/codexclaw` |
| `homepage` | `https://lidge-jun.github.io/codexclaw/` |
| `license` | `MIT` — the payload includes `LICENSE`, `NOTICE.md` and upstream license notices. |
| `skills` | `./skills/` — the skill directory root. |
| `hooks` | `{}`. No lifecycle hook is registered (see [No lifecycle hooks](/codexclaw/reference/hooks/)). |
| `mcpServers` | `./.mcp.json` — the subagent-config MCP server. |

## Why `hooks` is an empty object

The empty object states that the plugin has no hook, so Codex does not look for a default hooks file.
The build, `cxc doctor` and the inventory check refuse any other value.

The payload contains nine component packages under `components/` and 30 skill folders under `skills/`, six of
them redirects from old names. The GUI is a separate workspace package under `plugins/codexclaw/gui/`.

## Interface metadata

The manifest's `interface` block drives how codexclaw appears in Codex:

| Field | Value |
|---|---|
| `displayName` | Codexclaw |
| `category` | Developer Tools |
| `websiteURL` | `https://lidge-jun.github.io/codexclaw/` |
| `capabilities` | Skills, Workflow, Subagents |
| `defaultPrompt` | Three prompts: "Plan this with codexclaw PABCD and use multi-model subagents."; "Run cxc map to get the shape of this repo before we dive in."; "Interview me first, then draft a diff-level plan." |

## Namespacing

Because the plugin is named `codexclaw`, plugin-native skill mentions take the form
`$codexclaw:cxc-dev`. The `$cxc-*` shorthand is the project's preferred name; how each form
resolves is covered in the [Skills guide](/codexclaw/guides/skills/).
