# Text for AGENTS.md

Add this only when the user asks to protect a repository whose agents do not have this skill.

```md
## Worktree safety
This session may run inside a Codex-managed worktree (~/.codex/worktrees/<slot>/<repo>).
Never delete or recreate that folder to rename it. Stay in place, use
`git switch -c <name>` or `git branch -m <name>`, and commit early. The user renames
the chat in the app. Use `git worktree move` only for other, inactive worktrees.
```
