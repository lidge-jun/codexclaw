---
title: Quickstart
description: Run a full PABCD work-phase end to end with codexclaw.
---

This walks one PABCD work-phase from start to close. Each transition after the first needs an
`--attest` block. Narration alone does not advance the state.

Prerequisite: the codexclaw plugin installed ([Installation](/codexclaw/getting-started/installation/)).
Every install provides the CLI: the marketplace payload ships a dispatcher, and a source
checkout can additionally put `cxc` on `PATH` (Track 3).

The examples below use the short `cxc` form. On a payload-only install, substitute
`node "<pluginRoot>/bin/cxc.mjs" …` for `cxc`. Inside Codex the command finds the session itself. In a
plain terminal add `--session cli` to every `cxc orchestrate` command.

You normally ask in chat and the agent runs these commands. A chat message alone no longer moves a
phase.

## 1. Plan (P)

```bash
cxc orchestrate P
cxc plan init users_pagination   # creates the numbered plan folder
```

Research first, then write the diff-level plan in that folder. A small revertible change that needs no outside
facts can skip the research with a reason. Larger plans name a
[research record](/codexclaw/guides/pabcd/#research-before-the-plan).

## 2. Audit (A)

```bash
cxc orchestrate A --attest '{"from":"P","to":"A","did":"the plan you wrote","planUnit":"devlog/_plan/<YYMMDD>_users_pagination","research":{"size":"skip","reason":"follows the pagination pattern in src/orders.ts:42, no outside facts"}}'
```

Dispatch an adversarial review of the plan, then record the verdict.

## 3. Build (B)

```bash
cxc orchestrate B --attest '{"from":"A","to":"B","did":"who audited + verdict","auditOutput":"<reviewer verdict tail>","auditVerdict":"pass"}'
```

Implement in small commits and verify as you go.

## 4. Check (C)

```bash
cxc orchestrate C --attest '{"from":"B","to":"C","did":"what you built + verifier verdict"}'
```

Run the real checks: build, tests, and any scrutiny the change warrants.

## 5. Done (D)

The `C → D` transition additionally requires the check output and a zero exit code:

```bash
cxc orchestrate D --attest '{"from":"C","to":"D","did":"what you checked","checkOutput":"289/289 pass","exitCode":0}'
```

`D` closes the cycle; the phase returns to `IDLE`.

## Inspect and reset

```bash
cxc orchestrate status   # show the current phase and flags
cxc orchestrate reset    # return the phase to IDLE
```

:::tip[Loop mode]
For work that takes several cycles, ask for `$cxc-loop`. Codex's native goal starts each turn,
`cxc loop status` names the next step and `cxc loop finish` decides whether the plan is complete. See
[PABCD Workflow](/codexclaw/guides/pabcd/#the-loop).
:::
