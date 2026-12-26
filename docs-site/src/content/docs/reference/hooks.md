---
title: No lifecycle hooks
description: codexclaw registers no Codex lifecycle hook. What that means and which protections ended.
---

codexclaw registers no lifecycle hook. Its plugin manifest declares `"hooks": {}` and the payload has no `hooks/` folder,
so Codex starts no codexclaw process for a command, an edit, a prompt, a session start, a stop or a subagent exit. There is
nothing to trust or approve after an install or upgrade.

The workflow runs through skills, the `cxc` command and the native Codex goal. `cxc loop status` prints the current
position and the next command, and `cxc loop finish` prints `LOOP DONE` only for a complete plan.

## Protections that ended

Earlier versions used hooks to block or change some actions. These blocks are gone.

| Protection that ends | What remains | Automatic block left |
|---|---|---|
| Memory-write blocking | Skill text says to write memory only on request. See the optional profile below | None |
| Managed-worktree deletion blocking | Never-list in worktree-guardian. Codex itself refuses some `rm -f` forms when approval is `never` | Partial, from Codex |
| Git writes outside the bound worktree | The CLI checks the session and source binding when a phase changes | None at the time of the write |
| Risky shell substitution denial and advice | DEV-SHELL-TEXT-01 in the dev skill | None |
| Automation ownership | "Read the owner first" in `waiting.md` | None |
| Goal-budget denial | `durable-goalplan.md` says to create the goal without `token_budget` unless the user asked for one | None |
| Interview denial during a goal | Interview and loop skill text | None from codexclaw |
| Goal completion denial | `cxc loop finish` and the `LOOP DONE` condition | None. `update_goal` can be called without it |
| Patch comment lint | Review and the repository's own lint | None |
| Subagent recursion denial | "You are a leaf" in the packet and agent files | Only the host's own limits |
| Automatic approval for agent-created threads | The user picks Full Access in the composer | Not applicable. `agentCreatedThreadAutoAllow` has no effect |
| Worker evidence checks | The main agent reruns the check through `cxc receipt test` and names the child's evidence path in the C>D `did` | The C>D receipt check. A skipped look at the child's work is not detected |
| Stop caps, 3 per phase and 24 per turn | Codex's own limits and LOOP-DOOM-01 | None from codexclaw. Turns without progress are not capped |
| Chat `orchestrate` command | The agent runs the CLI on the user's request and supplies the attestation | The normal phase checks. The ledger says `actor:"agent"` |
| Reviewer verdict tied to the plan digest | The A>B attestation carries the verdict | A>B refuses a declared fail. A verdict that was misreported or predates a plan edit is not detected |
| Interview answers captured by a hook | The agent records them with `cxc scan record --asked/--answer` | I>P needs a record. It does not prove that the user said it |
| Saved subagent settings applied to every spawn | The main agent reads them and passes model, effort and prompt | None. A forgotten setting means the child inherits the session's model |
| Denial of a spawn marked as the final gate when a test or QA receipt is missing or stale | The main agent checks the receipts before it dispatches the reviewer. `cxc loop finish` checks them again for a plan with `schemaVersion` 2 or later | None at the spawn. `cxc loop finish` refuses such a plan while a required receipt is missing or belongs to another source state |
| Denial of a managed dispatch that forks the full history or carries an invalid marker | `delegation.md` says to use a fresh context and the marker that `claim` returned | None at the spawn. `cxc subagents dispatch` still refuses a wrong attempt id and hands out each attempt once |

## Other changes

- Skill text is no longer copied into messages to V2 subagents. The packet names the `SKILL.md` path instead.
- Recall context, the interview prompt and the worktree notice no longer appear on their own.
- A finished background job does not wake the agent. The result waits until the session that started it runs
  `cxc bg drain`. Finished jobs of other sessions in the same folder appear as a count with the command that takes them.
  Only `cxc bg drain --adopt` takes them, and it marks them `(adopted)`.
- An optional feature flag is no longer switched on by itself after a marketplace install. `cxc doctor` reports it.
- An index that nobody searches is no longer trimmed in the background.
- `CODEXCLAW_PABCD=off`, `pabcd.enabled`, the interview policy and `CODEXCLAW_RECALL_MAINTENANCE` have no effect.

## After an upgrade

Restart Codex. A session that was open during the upgrade keeps its old hook list until then. The old hook commands exit
without doing anything. If Codex already removed the old version folder, that session reports a missing file instead.

Old trust entries under `[hooks.state]` in `config.toml` have no effect. codexclaw does not edit them.

## Optional user protection

codexclaw does not install any of this. The examples come from reading the Codex 0.180.0 source and were not run. Test them
in a disposable folder first.

A permission profile is the stronger option. The operating system enforces it for child processes and `apply_patch`:

```toml
approval_policy = "never"
default_permissions = "almost-full"

[permissions.almost-full.filesystem]
":root" = "write"
"/Users/you/.codex/memories" = "read"
"/Users/you/.codex/worktrees/keep-this-one" = "read"
"/Users/you/.ssh" = "deny"

[permissions.almost-full.network]
enabled = true
```

- It is ignored when `sandbox_mode` is set anywhere, or with `--sandbox` or `--yolo`.
- With only `read` entries, an `allow` rule can remove the sandbox. At least one `deny` entry prevents that.
- It adds a sandbox wrapper process to each command and can break some tools. MCP servers and browsers are outside it.
- A `read` worktree also blocks normal work there. Use it for worktrees that must be kept.

A rule in `~/.codex/rules/` is cheaper and only catches simple mistakes:

```python
prefix_rule(
  pattern = ["git", "worktree", "remove"],
  decision = "forbidden",
  justification = "Ask before removing a worktree.",
)
```

- It compares literal leading words and does not understand paths.
- Codex splits a plain `sh -c` or `bash -lc` script into its commands and checks each one. A script with redirections,
  variables, substitutions, wildcards or control flow is not split and can bypass the rule. So can input to an open
  shell. `apply_patch` never consults it.
- One syntax error disables all user and project rules.
