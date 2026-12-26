---
title: First Run
description: What to expect in the first codexclaw session.
---

codexclaw runs nothing when a session starts. There is no hook to approve and no banner. The skills
are available to the agent, and the `cxc` command runs when you or the agent calls it.

## 1. Check the install

Ask the agent to run `cxc doctor`, or run it yourself:

```bash
node "<pluginRoot>/bin/cxc.mjs" doctor
```

It checks the plugin files, the Codex feature flags and the recall index, and prints a repair command for
each problem. `cxc provider` reports whether `ocx` (opencodex) is present. It never starts or configures
a provider, and the native Codex model path works without it.

## 2. The phase

codexclaw tracks a workflow phase per session. `IDLE` is the resting state. A work-phase moves through
`P → A → B → C → D` and closes back to `IDLE`, with an optional interview (`I`) before the plan. `D` is
a closing action, so no session rests there. `cxc orchestrate status` prints the current phase.

## 3. Your first prompt

Describe a coding task and name `$cxc-dev` to be sure that the skill loads. Since Codex 0.176 the model sees only skill
names by default, without descriptions, so it may not pick a skill on its own. `cxc-dev` asks the agent
to classify the work (C0-C5), search before writing, and run a fresh check before it reports completion.

To drive the PABCD loop explicitly, ask for it in chat ("plan this with PABCD") or name
`$cxc-loop` to keep going until the goal is complete. The agent runs `cxc orchestrate` for you. See the
[PABCD Workflow](/codexclaw/guides/pabcd/) guide.

## Where state lives

codexclaw writes session-scoped state under the project's `.codexclaw/` directory:

| Path | Purpose |
|---|---|
| `.codexclaw/sessions/<sessionId>.json` | Per-session phase, flags, and orchestration state. |
| `.codexclaw/ledger.jsonl` | Append-only transition ledger. |
| `.codexclaw/interviews/<id>.jsonl` | Interview questions, answers and scan rounds. |
| `.codexclaw/subagents.json` | Subagent role → model/prompt config. |

See the [State Model](/codexclaw/concepts/state-model/) for the full schema.
