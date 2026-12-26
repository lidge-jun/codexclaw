---
name: cxc-lunasearch
description: "Use for cheap parallel web discovery (gpt-6-luna). Skip for one fact or repository search. Triggers: Luna search, parallel research, 루나검색, 루나 서치, 병렬 웹검색, 싸게 많이 찾아봐."
---

# Parallel web discovery with Luna

Send several cheap subagents to find sources, then prove the useful ones yourself.

- Use it when breadth matters: many vendors, a market scan, release news across projects.
- Use [cxc-search](../search/SKILL.md) alone for one fact. Use `rg` for repository code.

## Procedure

1. Split the question into three to five different lanes. Two are enough to confirm one claim. Typical lanes are official documents and changelogs, GitHub releases and issues, standards, independent tests, and community reports. Search in English first, and add a local language when the topic is local.
2. Start all lanes in one turn. If `spawn_agent` is not visible, use the host's tool search. Stay within the host's thread limit and send the rest in a second wave.

   ```text
   agent_type: "explorer"     only if the tool has this field
   model: "gpt-6-luna"
   reasoning_effort: "high"
   task_name: "lane_docs", fork_turns: "none"     only if the tool has these fields
   message: "[$cxc-search](skill://<absolute path of search/SKILL.md>)
   Read that file completely before you start. You are a leaf. Do not spawn agents or write files.
   TASK: <one lane, one question>. Today is <date>.
   RETURN: at most 10 rows of claim, URL, source date, opened or not opened. Then what you did not find."
   ```

3. If the spawn rejects the model, send the same lane again without `model` and tell the user which lanes ran on the inherited model. Do not switch to another model silently.
4. Collect the results. On a tool set with `send_input` and `close_agent`, `wait_agent` returns the report, and closing the agent frees its slot. On one with `followup_task`, the wait only announces an update and the report arrives as a message.
5. Put every claim in one table with URL, date, lane and status: `candidate`, `verified`, `contradicted` or `unreachable`.
6. Open the original source of each claim you will use (cxc-search, step 3). A price, market share, date or cause that matters needs two independent sources and one search for the opposite. When sources conflict, say which one wins and why.

## Report

State the lanes and the model that ran, the verified findings with links, then the open leads. A subagent's summary or a search snippet is never proof.

`gpt-6-luna` was the current Luna in the Codex 0.180.0 catalog on 2026-12-26, and OpenAI suggests starting it at `high`.
