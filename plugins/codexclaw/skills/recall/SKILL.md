---
name: cxc-recall
description: "Use for past-session context recovery. Skip when this conversation or the repository has the answer. Triggers: recall, last time, previous session, chat search, memory search, 그때, 지난번, 저번 세션, 예전에 했던, 기억나?, 리콜, 지난 세션, 이전 작업, 뭐였지, 어떻게 했었지."
metadata:
  last-verified: "2026-12-30"
  short-description: "Search past Codex chats and memory before asking the user to repeat."
---

# Recall past sessions

Find what an earlier Codex session said or decided. Codex keeps chats in `~/.codex/sessions/` and notes in `~/.codex/memories/`.

Search before you ask the user when they mention earlier work ("그때 그거", "last time"), when a name or decision is unfamiliar, or when context was lost. This skill only reads. Never call `memories.add_ad_hoc_note` from it.

## Procedure

1. Search the chats with two or three keywords, never the user's whole sentence:

   ```sh
   cxc chat search "<keywords>" --days 0 --no-tools --context 2
   ```

   `--days 0` means full history. The default is 7 days. Add `--source all` if a subagent did the work.
2. Search the notes:

   ```sh
   cxc memory search "<keywords>"
   ```

   If no note matches, it shows up to five chat messages marked `(chat/chat)`.
3. No useful hit? Change the words and repeat both searches. See the ladder below.
4. Open the file that the best hit names (`rollout_path`). Do not answer from the excerpt or from an injected `memory_summary.md`.
5. Answer with the session date and the file. If nothing matches, ask the user and list the searches you ran.

## Natural-language → keyword ladder

1. One exact token: a file name, version, host name or thread ID, such as `BundledPluginsMarketplace`.
2. The Korean and English word for the same thing, one search each: `도그푸딩`, then `dogfooding`.
3. Two or three nouns: `2.49.0 배포 npm`.

All words must match. `--any` matches one of them and mostly adds noise.

## Check a hit

- A request or "진행할게" shows intent. Look for the message that reports the result.
- A newer note or correction overrides an older one. When two disagree, read the newer file, then the chat.
- A hit for `2.49.0` can be the release before it, preparing the bump. Check the date and the title.

## Read when it applies

| When | Read |
|---|---|
| Other flags, ranking, or memory jobs that failed | [Commands](references/commands.md) |
| One project only, a managed worktree, another Codex home, JSON output, or native `memories.*` tools | [Scope and results](references/scope-and-results.md) |
| Another memory store is installed and more evidence is needed | [Optional stores](references/optional-memory-lanes.md) |
| The index is stale, large or damaged | [Index maintenance](references/index-maintenance.md) |
