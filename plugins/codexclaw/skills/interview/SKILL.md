---
name: cxc-interview
description: "Use for requirements interviews. Skip when the code or one short question settles it. Triggers: interview, ambiguity, contradiction scan, ask me questions, I phase, 인터뷰."
metadata:
  last-verified: "2026-12-30"
  short-description: "Find what is unclear, ask with a recommended answer, record the replies."
---

# Requirements interview

Turn an unclear request into confirmed requirements and listed assumptions before planning.

- Use it when different readings of the request lead to different work.
- If the repository can answer, read it instead of asking. If one short question settles it, ask it and continue.
- Reading this skill enters no phase. Run `cxc orchestrate I` only when the user asked for an interview or agreed to one. Do not interview while a host goal is active: use [Async questions](../dev/references/async-questions.md).

## Procedure

1. Read the code, documents and earlier decisions about the request.
2. List what you know and what is open in four dimensions: `goal`, `constraint`, `success` (how you will know it works) and `ontology` (what the terms mean).
3. Pick the weakest dimension. Before you ask, show in two or three lines what is known, what is unclear, and what the answer will change.
4. Ask with `request_user_input`, at most three questions per call. Use `request_user_input_async` if the first is not available.
   - Give each question a recommended answer with its reason.
   - Ask about a limit, a conflict or an assumption. Do not ask for a feature list.
   - Never batch two questions when one answer changes the other (INTERVIEW-INDEPENDENT-01).
   - Prefer "the code does X, is that intended?" over an open question.
5. Record the real reply, never an invented one:

   ```sh
   cxc scan record --asked fmt="Which export format?" --answer fmt="CSV" --derive --map fmt=goal
   ```

   `--map` takes one of the four dimensions. Without it the answer does not count. For an async question run `--asked` with `--derive --map` when it is sent, and `--answer` with the same flags when the reply arrives.
6. Look for contradictions after every answer, and once more before you finish. A vague reply leaves the gap open. Ask about serious contradictions. Write smaller ones down as assumptions.
7. Repeat until each dimension has an answered question and no serious contradiction or question is open.

## Finish

Show two lists: confirmed requirements with the reply behind each, then assumptions with what changes if they are wrong ([format](references/assumption-provenance.md), INTERVIEW-ASSUME-01). Then let the user choose: go to the plan, keep interviewing, or save the assumptions and pause.

To go on, run `cxc orchestrate P`. It refuses while a dimension has no recorded answer. This permits planning only, not building. If the work needs two or more cycles, say so, because [cxc-loop](../loop/SKILL.md) starts those with a roadmap.

The main session asks the user, records the replies and decides. A subagent may search for contradictions and propose questions, and never asks the user.

## Read when it applies

| When | Read |
|---|---|
| A recorded answer does not count, or `scan record` needs other flags | [Ledger](references/ledger-grounding.md) (INTERVIEW-GROUND-01) |
| `cxc orchestrate P` refuses, or the user wants to skip the check | [Readiness](references/readiness-closeout.md) |
| The user cannot name options, or wants a set of choices | [Catalog](references/catalog-configurator.md) |
| Subagents will look for contradictions | [Mind dispatch](references/mind-dispatch.md) |
| State files or phase flags look wrong | [Runtime status](references/runtime-status.md) |
