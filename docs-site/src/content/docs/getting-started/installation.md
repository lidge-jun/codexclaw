---
title: Installation
description: Install codexclaw as a Codex plugin from the marketplace, a local checkout or a PATH-level command.
---

codexclaw installs through standard Codex plugin surfaces. There are three install tracks; pick
the one that matches how you obtained the plugin.

## Prerequisites

- OpenAI Codex (CLI, TUI, or App) with plugin support.
- Node.js 22+ (the components run under `node`).
- Optional: [opencodex](https://github.com/lidge-jun/opencodex) (`ocx`) if you want the
  provider bridge to detect routed models.

## Track 1 — Marketplace / codexclaw plugin install

Add the codexclaw marketplace, then install the plugin from that marketplace:

```bash
codex plugin marketplace add https://github.com/lidge-jun/codexclaw
codex plugin add codexclaw@codexclaw
```

The marketplace install registers the plugin manifest with Codex, including its skills and MCP
server. codexclaw registers [no lifecycle hook](/codexclaw/reference/hooks/), so there is nothing
to approve.

codexclaw needs a few Codex feature flags. `cxc doctor` lists them under `features` and prints the
exact command for any that is off. `cxc enable` turns all of them on and records what it changed, so
`cxc disable` can restore it. The question-choice UI (`request_user_input`) in Default mode depends on
one of these flags. The tool list is fixed when a session starts, so a flag takes effect in the next
session.

It also ships the CLI: the payload includes a dispatcher at `bin/cxc.mjs`, so every install has
a working terminal surface without any extra step:

```bash
node "<pluginRoot>/bin/cxc.mjs" doctor
```

`<pluginRoot>` is the installed plugin folder,
`~/.codex/plugins/cache/codexclaw/codexclaw/<version>`. (`gui` and `map` stay repo-checkout-only; the
dispatcher prints a pointer for those.)

Update and uninstall use the same marketplace surface:

```bash
codex plugin marketplace upgrade codexclaw   # update
codex plugin remove codexclaw@codexclaw      # uninstall
```

Restart Codex after an upgrade. A session that was open during the upgrade keeps its old hook list
until then. The first `cxc chat search` after upgrading from 0.2.48 or older builds a new recall index
once, which takes a while on a large history.

**What works immediately:** restart Codex and drive everything from chat. Try "Show me the PABCD
status", or "Interview me first, then draft a diff-level plan."
A PATH-level `cxc` binary (Track 3) is a convenience, not a prerequisite.

## Track 2 — Local dogfood with a dev install

For active development, install the working checkout as a real plugin copy from a local
marketplace rooted at the repo:

```bash
scripts/dev-install.sh
```

The script builds the components, points the `codexclaw` marketplace at your checkout, and reinstalls
the plugin. Re-run it after each change and open a new thread. See
[Dogfood & Dev Install](/codexclaw/development/dogfood-dev-install/) for the full loop and why the
old symlink track was retired.

## Track 3 — PATH-level `cxc` from a source checkout

This track is a convenience: it puts a literal `cxc` command on your `PATH` and unlocks the two
repo-checkout-only verbs (`gui` and `map`). If you cloned the repo directly and have not linked
a global `cxc`, activate through the bundled entry point:

```bash
node bin/codexclaw.mjs enable
```

Once a global `cxc` / `codexclaw` bin is on your `PATH` (npm link or a shell alias to
`bin/codexclaw.mjs`), use `cxc enable` instead.

:::caution[npm / npx distribution is planned, not shipped]
The root package is currently private and `dist/` is not published, so `npx codexclaw` is not yet
a supported install path. Use a source checkout or the dev install until packaging lands
(tracked as L20 on the [parity roadmap](/codexclaw/development/parity-roadmap/)).
:::

## Verify

Marketplace install: the plugin shows up in `codex plugin list`. From a source checkout with
the CLI activated:

```bash
cxc doctor
```

`doctor` reports component health and, when present, opencodex (`ocx`) detection status. See
[First Run](/codexclaw/getting-started/first-run/) for what to expect on the first session.
