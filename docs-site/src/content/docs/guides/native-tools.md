---
title: Native Tools
description: How codexclaw skills route to Codex's native capabilities — browser use, computer use, deferred collab tools, imagegen, view_image, and update_plan.
---

codexclaw's discipline is only half the story — the Codex runtime already ships powerful
native surfaces, and the skills now route to them by exact tool id. The verified
inventory lives in `structure/60_native_capabilities.md` (re-verified per Codex release).

## The two collab surfaces

The model catalog selects the surface. In the catalog bundled with Codex 0.180.0 every GPT-6 model, Luna included,
selects V2, and only the older `gpt-5.6-luna` selects V1. A provider such as opencodex can supply its own catalog.
`features.multi_agent_v2` decides for models without a catalog value, and V1 is its default. The chosen
surface pins on the session's first turn. V1 collab tools
(`multi_agent_v1.spawn_agent` / `wait_agent` / `send_input` / `resume_agent` /
`close_agent`) are deferred behind `tool_search`; V2 tools are direct. If
`spawn_agent` is not visible, run `tool_search` for it first.

V1 expands skill mentions natively. A V2 message does not, so the main agent gives a V2 child the full path of
each `SKILL.md` it must read. The main agent also passes the saved model and effort and tells the child that it is a
leaf. codexclaw changes no spawn call. See [Subagents](/codexclaw/guides/subagents/).

## Browse-use ladder (owned by `cxc-search`)

Proof-of-source escalates through named tools, stopping at the first rung that yields
primary evidence:

**agbrowse is the primary surface** while it resolves; the native tools are its
fallback tier:

1. `agbrowse fetch --json --browser never` — scripted HTTP proof; the mandatory first
   attempt (its JSON envelope is the evidence artifact)
2. agbrowse CDP — one-shot `fetch --browser auto` for JS/blocked pages, or an
   interactive session (`start --headed` → `navigate` → `snapshot --interactive` →
   `click eN` → `stop`) when steps must act on the page
   **If an agbrowse command fails (connection refused, no browser, etc.), run
   `agbrowse start` first to launch the local Chrome session, then retry.**
3. Native fallback — `browser:control-in-app-browser` (JS/PDF/visual) and
   `chrome:control-chrome` (conversational real-profile CDP), used when agbrowse is
   unresolvable or cannot complete the flow (state why)
4. `computer-use:computer-use` — GUI-only last resort (per-app approval)

Every interactive rung follows the verification loop: inspect → act → re-inspect, with
screenshot + `view_image` fallback when DOM inspection fails.

## Computer-use QA (owned by `cxc-dev-testing`)

Playwright owns deterministic suites; the native tools own exploratory QA — "does this
change work in the real UI right now". Drive the flow, capture screenshots, read them
back with `view_image`, and attach them as PABCD C-phase evidence. Promote flows that
must stay guarded into Playwright.

## Other natives now wired into skills

| Tool | Where it's used |
|---|---|
| `update_plan` | `cxc-pabcd` PLAN-TRACK-01 — mirror plan items, keep statuses live through B |
| `imagegen` | `cxc-dev-design` — real bitmap assets instead of placeholders |
| `view_image` | design reads, screenshot evidence, blocked-source captures |
| `multi_tool_use.parallel` | `cxc-lunasearch` / `cxc-search` Tier-3 parallel lanes |
| `list_available_plugins_to_install` / `request_plugin_install` | `cxc-dev` capability discovery |

Codex 0.180.0 no longer has CSV batch fan-out (`spawn_agents_on_csv`).
`cxc enable` turns on `memories.dedicated_tools` so
`memories.search` / `read` / `list` / `add_ad_hoc_note` appear, and `cxc disable`
restores the previous value. codexclaw does not block the write tool. The skills tell the agent to write
memory only when the user asks for it.
