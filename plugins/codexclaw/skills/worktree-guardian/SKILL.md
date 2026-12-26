---
name: cxc-worktree-guardian
description: "Use for Codex-app worktrees. Triggers: worktree, rename worktree, detached HEAD, ~/.codex/worktrees, 워크트리, 워크트리 이름, 새 워크트리, 브랜치랑 워크트리."
metadata:
  short-description: "Name, keep, move and clean up Codex worktrees without losing work."
---

# Codex worktrees

The Codex desktop app gives a chat its own Git worktree, by default under `$CODEX_HOME/worktrees` (usually `~/.codex/worktrees`), with a detached HEAD. The chat is bound to that folder. Use this skill to name, move or clean up such a worktree. Ordinary branch work does not need it.

## Never (WG-NEVER-01)

- Never delete the worktree you are running in, its slot folder or any parent, even to start clean. Nothing blocks the command, so compare the path with `pwd -P` first.
- Never copy the work elsewhere and delete the original. The chat loses its folder, and you may lose uncommitted files.
- Never run a Git write (commit, merge, rebase, reset, switch, push) in a worktree your session is not bound to.
- Never delete another slot unless the user names that path. Another chat may be using it.

## Name the work

"Name the worktree" (워크트리 이름 붙여줘) usually means the branch. Stay in the folder:

```bash
git status --short --branch
git switch -c <name>      # detached HEAD
git branch -m <name>      # already on this chat's own unpushed branch
```

Do not rename a shared branch such as `main`, or a branch that has an open pull request. Commit the work in progress early. **Done** means `git branch --show-current` prints the name and `pwd -P` has not changed.

The chat title is separate. Tell the user to rename it in the app, unless your host gives you a tool for it.

## What the app deletes

- Archiving a chat deletes its managed worktree.
- By default the app keeps the 15 most recent managed worktrees and deletes older ones. Pinned and running chats are protected. The limit and the root folder are under Settings > Worktrees.
- It saves a snapshot first and offers to restore it when the chat is reopened. Commit anyway.

A subagent started with `spawn_agent` shares this folder, branch and HEAD. Parallel branch work needs one chat and one worktree per branch. See [dispatch surfaces](../pabcd/references/dispatch-surfaces.md).

## Move or repair another worktree (WG-MOVE-01)

Only for an inactive worktree. Moving the active one leaves your shell in a folder that no longer exists.

```bash
git worktree list
git worktree move <old> <new>
git worktree repair <new>       # after someone moved the folder by hand
```

`move` refuses the main worktree, locked worktrees and worktrees with submodules.

## Remove another worktree

Check all four before you remove it:

```bash
git -C <path> status --short                                      # prints nothing
git -C <path> merge-base --is-ancestor HEAD origin/<base>         # exits 0
gh pr list --state open --head "$(git -C <path> branch --show-current)"   # prints nothing
lsof -d cwd -Fn 2>/dev/null | grep -F 'n<absolute path>'          # prints nothing
git worktree remove <path>                                        # never rm -rf
```

An idle chat shows no process, so the user must still name a managed slot. A squash merge fails the second check, so confirm the merged pull request instead. If a folder was already deleted, run `git worktree prune --dry-run --verbose`, then `git worktree prune`. For bulk or automated cleanup, follow [local cleanup](../dev-devops/references/local-gc.md) (DEVOPS-LOCAL-GC-01). The Never list still applies.

To protect a repository whose agents lack this skill, add the [AGENTS.md text](references/agents-snippet.md).
