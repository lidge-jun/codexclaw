# Local GC — Worktree and Branch Garbage Collection Conventions

Last reviewed: 2026-09-09
Applies to: git 2.x linked worktrees; GitHub-backed repositories; Codex-app managed worktrees under `~/.codex/worktrees`
When to read: Local worktree or branch cleanup; a scheduled local cleanup; specifying or using a GC command
Rule list: branch-hygiene-rules.md

---

## §1 Merge truth (`DEVOPS-LOCAL-GC-01`, part a)

Join local branches to the forge's PR state (`gh pr list --state all --limit 1000
--json number,state,headRefName,baseRefName,mergedAt,closedAt,mergeCommit,headRefOid,isCrossRepository`)
by `headRefName`. A `MERGED` PR whose merge commit is on the integration line is the
primary proof; `git merge-base --is-ancestor <tip> origin/dev` is a secondary
confirmation that fails under squash and rebase merging (`branch-lifecycle.md`
"Merge truth is PR state, not ancestry").

Prior art, surveyed 2026-09-09: `gh poi` (v0.18.4, 2026-08-30) decides merged via the
PR API plus local head-SHA membership and is the only surveyed tool that removes
worktrees, with guards for the main worktree, uncommitted and untracked files,
submodules and locked trees; `git-trim` and `git-delete-merged-branches` (squash needs
`--effort=3`) compare a synthesized squash commit and only skip worktree-checked-out
branches; `gh-clean-merged` and `gh-tidy-branches` use PR state and never touch
worktrees. Use them as references for behaviour; do not add them as dependencies.

## §2 Candidate classes

| Class | Test | Automation may delete |
|---|---|---|
| Integrated | tip is an ancestor of `origin/dev` or `origin/main`; not checked out in any worktree | yes |
| PR-merged (squash/rebase) | PR `MERGED`; tip equals the PR's `headRefOid`; no open PR names it as `baseRefName`; not checked out | yes |
| Upstream gone, PR merged | `git branch -vv` shows `: gone]`; PR `MERGED` as above; no open PR names it as `baseRefName` | yes |
| Upstream gone, PR closed | `: gone]`; every PR `CLOSED` with `closedAt` present and older than the declared grace period (planner constant `DEFAULT_GRACE_DAYS`, 14 days); no open PR names it as `baseRefName`; inside the disposable namespace; tip equals a closed PR head (`branch-lifecycle.md` rules 5-10) | yes |
| Disposable namespace, no PR | `codex/`, `agent/`, `ingw/`, `claude/`, `copilot/` with no PR ever (this set is wider than the planner default in `branch-lifecycle.md` rule 8; a repository declares its own) | report only |
| Human-named, no PR | anything else | never |
| `backup/`, `archive/`, `wip/` | prefix | never; retention is a human policy |
| Any class, checked out in a worktree | `git worktree list --porcelain` names it | never, until the worktree is removed under §3 |

## §3 Worktree rules (`DEVOPS-LOCAL-GC-01`, part b)

Order: snapshot → dirty audit → worktrees → remote branches → local branches
(`branch-lifecycle.md` §4). Exclusions, each STRICT:

| Never remove | Source |
|---|---|
| The active session's worktree, its slot directory, or any ancestor of `cwd` | `worktree-guardian` WG-NEVER-01 |
| Any `~/.codex/worktrees/<slot>` the user did not name — another live thread may be bound to it | WG-NEVER-01 |
| A **locked** worktree (`locked` line in `git worktree list --porcelain`); `git worktree prune` skips them and so does GC | git-worktree manual: lock "prevents its administrative files from being pruned automatically … also prevents it from being moved or deleted" |
| A **dirty** worktree: `git status --porcelain` non-empty, untracked files included | `DEVOPS-WORKTREE-DIRTY-01` |
| A detached-HEAD worktree whose commit is reachable from no branch and is ahead of the integration line | `branch-lifecycle.md` §4 step 3 |

`git worktree prune` removes only administrative entries under `$GIT_DIR/worktrees`
for working trees that no longer exist on disk; it deletes no files and no branches.
`--expire <time>` limits it to entries older than that; `git gc` runs it with
`gc.worktreePruneExpire` (default `3.months.ago`; `now` or `never` to override).
Always dry-run first (`git worktree prune -n`).

Worktrees under `/private/tmp` or `/var/folders` do not survive a reboot. A dirty one
is a **recovery** candidate (commit or stash in place, then move under a durable root
with `git worktree move` — never the active one, WG-MOVE-01); it is never a deletion
candidate.

## §4 Config hygiene

- `git config fetch.prune true` per repository, so a branch deleted on the remote
  disappears from `refs/remotes` on the next fetch. The `: gone]` test in §2 is only as fresh as the last prune.
- Leave `fetch.pruneTags` off unless the refspec is understood: with a
  `refs/tags/*:refs/tags/*` refspec it deletes local tags that never came from that
  remote (git-fetch PRUNING section).
- Leave `gc.worktreePruneExpire` at its default.

## §5 Scheduled runs (`DEVOPS-LOCAL-GC-SCHEDULE-01`, DEFAULT — a reference-local sub-rule under `DEVOPS-LOCAL-GC-01`)

A scheduled local job produces a **dry-run report** and deletes nothing. Deletion is a
separate human-approved invocation. On macOS use a LaunchAgent; wrap the command in
`perl -e 'alarm shift; exec @ARGV' <seconds>` and `shlock` where `timeout` and
`flock` are absent (the case on a stock macOS install; check with `command -v`). The report, written to
`~/.codexclaw/worktree-gc/<YYYY-MM-DD>.md` (latest also at `.../latest.md`), contains: one
§2 table per repository, the dirty list, the reboot-fragile list, disk usage per root,
and the snapshot path it would use.

## §6 Before an authorized deletion

1. `gh auth status` succeeds and `git fetch --prune` ran in this session.
2. The ref and worktree snapshot is written, and its path is printed (`DEVOPS-BRANCH-SNAPSHOT-01`).
3. Print the exact list. Delete only §2 "yes" rows inside the namespaces the user named.
4. Use `git worktree remove` without `--force`. If Git refuses, keep the tree and report it.
5. Report what was removed and what was refused.

## §7 Anti-patterns

| Banned | Why | Fix |
|---|---|---|
| `git branch --merged` as the only merge proof | Squash and rebase merges are invisible to it | §1 PR-state join |
| `rm -rf <worktree>` | Leaves `.git/worktrees` admin state; skips the dirty check | `git worktree remove`, then `prune -n` |
| `git worktree unlock` inside GC | The lock is a human statement of intent | Report locked trees; never unlock |
| Deleting a managed `~/.codex/worktrees` slot | Another thread may be bound to it | WG-NEVER-01 |
| Deleting from a scheduled job | Unattended deletion | §5 dry-run only |
| `fetch.pruneTags` by reflex | Deletes local tags | §4 |
| Treating `/private/tmp` worktrees as disposable | Dirty ones hold unrecovered work | §3 recovery first |

## §8 Sources (read 2026-09-09)

- git-worktree (`prune`, `--expire`, `lock`/`unlock`, `repair`): https://git-scm.com/docs/git-worktree
- `gc.worktreePruneExpire`, `fetch.prune`, `fetch.pruneTags`, `remote.<name>.prune`: https://git-scm.com/docs/git-config ; PRUNING: https://git-scm.com/docs/git-fetch
- `git branch --merged`, `git merge --squash`, gitfaq squash section, `git cherry`: https://git-scm.com/docs/git-branch , https://git-scm.com/docs/git-merge , https://git-scm.com/docs/gitfaq , https://git-scm.com/docs/git-cherry
- Tool survey (gh-poi, git-trim, git-delete-merged-branches, git-branchless, gh-clean-merged, gh-tidy-branches): each project README
- Codex managed worktrees: `worktree-guardian` "What the app deletes" (developers.openai.com/codex/environments/git-worktrees)
