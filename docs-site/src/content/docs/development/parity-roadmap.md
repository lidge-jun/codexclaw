---
title: Parity Roadmap
description: What is shipped, planned, and deferred in codexclaw, against cli-jaw / opencodex parity.
---

codexclaw labels every capability honestly. A <span class="cxc-badge cxc-badge--current">current</span>
feature is shipped and tested; <span class="cxc-badge cxc-badge--planned">planned</span> means the
design is decided but the runtime is not built; <span class="cxc-badge cxc-badge--deferred">deferred</span>
means intentionally postponed. The docs never describe a planned feature as if it shipped.

## Shipped (current)

| Area | Status |
|---|---|
| FSM legal-transition table + attest gate | <span class="cxc-badge cxc-badge--current">current</span> |
| `cxc orchestrate` CLI over the same file state | <span class="cxc-badge cxc-badge--current">current</span> |
| `status` / `reset` / `D` commands | <span class="cxc-badge cxc-badge--current">current</span> |
| `cxc loop status` and `cxc loop finish` over the native goal | <span class="cxc-badge cxc-badge--current">current</span> |
| `$cxc-loop` skill contract | <span class="cxc-badge cxc-badge--current">current</span> |
| Interview scan-evidence ledger + `I → P` soft-gate | <span class="cxc-badge cxc-badge--current">current</span> |
| Subagent role config + MCP tools | <span class="cxc-badge cxc-badge--current">current</span> |
| opencodex detect-only bridge | <span class="cxc-badge cxc-badge--current">current</span> |
| Interview questions, answers and scan rounds through `cxc scan record` | <span class="cxc-badge cxc-badge--current">current</span> |
| Research entry required at `P → A` | <span class="cxc-badge cxc-badge--current">current</span> |
| `cxc subagents` / `cxc provider` CLI | <span class="cxc-badge cxc-badge--current">current</span> |
| Background jobs with `cxc bg drain` | <span class="cxc-badge cxc-badge--current">current</span> |

## Retired

| Area | Reason |
|---|---|
| All lifecycle hooks and the chat `orchestrate` command | They ran on every command and timed out under load. See [No lifecycle hooks](/codexclaw/reference/hooks/) |

## Planned

| Area | Status | Notes |
|---|---|---|
| Developer docs SoT reconciliation | <span class="cxc-badge cxc-badge--planned">planned</span> | Docs scaffold exists; content reconciliation in progress (L11). |
| npm / npx packaging | <span class="cxc-badge cxc-badge--planned">planned</span> | Package is private; `dist/` unpublished (L20). |

## Deferred / non-goals

| Area | Status | Reason |
|---|---|---|
| codex-rs slash-command fork | <span class="cxc-badge cxc-badge--deferred">deferred</span> | Stay inside the plugin boundary. |
| cli-jaw server / employee model | <span class="cxc-badge cxc-badge--deferred">deferred</span> | codexclaw is a plugin, not a daemon. |
| jawcode runtime harness clone | <span class="cxc-badge cxc-badge--deferred">deferred</span> | Use skills, the CLI, the native goal and file state. |
| opencodex provider proxy / `ocx ensure` | <span class="cxc-badge cxc-badge--deferred">deferred</span> | Detect-only; provider work belongs to opencodex. |
| Filesystem-grep chat search | <span class="cxc-badge cxc-badge--deferred">deferred</span> | Native thread search is a runtime concern (chat-search retired). |

:::note[Source of truth]
This roadmap mirrors the maintainer ledgers under `devlog/_plan/mvp_hard/`. When a planned item
ships and is tested, both the ledger and this page move it to current together.
:::
