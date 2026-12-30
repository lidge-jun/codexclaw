---
name: cxc-search
description: "Use for web/current lookups and parallel Luna discovery (루나검색). Skip for code in this repository. Triggers: search, look up, latest, news, prices, docs, status, X/Twitter, deep research, 검색, 검색해, 찾아봐, 찾아줘, 알아봐, 웹검색, 딥리서치, 심층 조사."
metadata:
  last-verified: "2026-12-26"
  short-description: "Find sources, open the original page, answer with proof."
---

# Search and prove

Answer a question about the outside world from sources you opened.

- Use it for current facts, library and API behavior, prices, versions, news and research.
- Use `rg` for this repository's code, logs and settings. To learn how a system works, use `cxc-dev-debugging`.
- If "검색" or "search" names neither a web topic nor a file, ask one short question.

A search result is a lead. A snippet, a summary or agreement between results proves nothing until you open the page.

## Procedure

1. **Size it** (SEARCH-DEPTH-01).

   | Question | Work |
   |---|---|
   | One current fact | Open one primary source and note its date |
   | API or library behavior | Open the official documents for the version in use |
   | How something is built | Open the source code |
   | Many sources or disputed | Deep research (Tier 3), only when the user asks for it |

2. **Search** (Tier 1). Write one to three short queries. Keep names, versions, dates, language and source hints such as "official" or "GitHub". Drop the rest of the sentence. Add the year or "changelog" when time matters. Ask Korean-market questions in Korean and upstream library questions in English.

   "리액트 19 새로운 기능 좀 정리해줘" becomes `React 19 release notes official` and `react.dev React 19 changelog`.

   Use the host's web search. If it is missing, open a known official URL. If you know none, say that discovery is blocked.
3. **Open the source** (Tier 2, SEARCH-BROWSE-01). Read the exact claim on the page. Confirm the URL, who published it and its date, or state that it has no date. A matching title, a feed entry or an empty page shell does not count. Never invent a URL. For a public page the host's page reader is enough. If agbrowse is installed, this also works:

   ```sh
   agbrowse fetch "<url>" --json --browser never
   ```

4. **Check the claim.** Look for a second source when the claim is disputed, has consequences or comes from an interested party. When sources conflict, say which one you trust and why.
5. **Stop** when a primary source confirms the answer, when every candidate is unreachable, or when only the user can clarify. Then answer first, with links and dates. Mark anything you could not open as unverified.

## Read when it applies

| When | Read |
|---|---|
| The page is blocked, needs JavaScript or a login, or is a PDF or table | [Blocked pages](references/blocked-url-reader.md) |
| Verify the opened source | [Source proof](references/source-open-proof.md) |
| The user asks for deep research, 딥리서치 or 심층 조사 | [Deep research](references/deep-research.md) |
| Research for a plan | [Research gate](../pabcd/references/research-gate.md) |
| A subagent will search | [Skill attachment](references/subagent-attachment.md) (SEARCH-ATTACH-01) |
| Cheap parallel discovery | [Parallel search](references/parallel-search.md) |
| Candidates for a design comparison | [Candidate grounding](references/divergence-grounding.md) |
