---
title: Troubleshooting
description: Common codexclaw issues after an upgrade, with loop state, recall, provider detection and the GUI.
---

## Codex still reports a codexclaw hook

Current versions register [no lifecycle hook](/codexclaw/reference/hooks/). A session that was open during
the upgrade keeps its old hook list and may report a missing file. Restart Codex.

## A session is stuck at a phase

- Check state: `cxc orchestrate status`.
- Close or reset: `cxc orchestrate reset` returns the phase to `IDLE`.
- Remember `D` is a closing action; you should not see a session resting at `D`.

## The loop stops or repeats

- Run `cxc loop status`. It prints the phase, the unmet criteria and the next command.
- Codex continues only while its native goal is active. A blocked or paused goal has to be resumed by you.
- `cxc loop finish` prints the reasons when the plan is not complete.
- codexclaw no longer limits repeated turns. To stop a loop, pause or end the Codex goal.

## `P>A` is refused because of research

The attestation needs a `research` field. See
[Research before the plan](/codexclaw/guides/pabcd/#research-before-the-plan).

## A finished background job does not appear

Nothing wakes the agent. Run `cxc bg drain` in the folder where the job was started. If the job belongs to
another session, the output shows the command that takes it with `--adopt`.

## Recall finds nothing

- The first `cxc chat search` builds `~/.codexclaw/recall/index-v3.sqlite`. Let it finish.
- `cxc doctor` reports an empty index under `recall-index`.
- `cxc chat search "<words>" --days 0 --scan` reads the session files directly.

## Provider detection looks wrong

- The bridge is detect-only. If `ocx` is not detected, confirm it is installed and on `PATH`.
- codexclaw never runs `ocx ensure`. Provider setup is an
  [opencodex](https://github.com/lidge-jun/opencodex) concern.

## `cxc gui` fails to start

- Install GUI deps: run `npm install` in `plugins/codexclaw/gui`.
- The GUI is local-only and unauthenticated; use it on `localhost`.

## Stale state references

- The shipped state layout is `.codexclaw/sessions/<sessionId>.json`. If a tool or doc references
  `.codexclaw/state.json`, that is stale — see the [State Model](/codexclaw/concepts/state-model/).

## Build or test failures

- Use Node.js 22+.
- Run `npm run build` then `npm test` from the repo root. The build is idempotent; a second run
  should produce no changes.
