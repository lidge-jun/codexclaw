### Subagent Skill Attachment (SEARCH-ATTACH-01)
Any search subagent — Tier 3 deep-research explorers, parallel discovery lanes,
or ad-hoc research spawns — should receive THIS skill as a real skill
attachment, not a hand-written tool directive in the message. The subagent
auto-loads the skill at launch and follows its Tier 1/2 tool guidance
(`web_search` for discovery, then open the source for proof). The skill body is
the single source of truth for the tool list; do not duplicate it as prose in
the spawn message.

PABCD A-gate audit/reviewer dispatches are in scope too: a plan auditor must
verify references and external/current claims, so the audit dispatch packet
explicitly names `$codexclaw:cxc-search` alongside
`$codexclaw:cxc-dev-code-reviewer` (AUDIT-LOOP-01).

The dispatcher attaches the skill. Nothing adds skill text to a child later, and a child
without the attachment does not get it.

Put a **link-form mention with the full `SKILL.md` path in the spawn message**. On V1 the
child's first turn parses the mention and injects the full SKILL.md body. A V2 mention is
not expanded, so also tell the child to read that path first. If the path is not link-safe,
use the plugin-native `$codexclaw:cxc-search` mention and write the path as plain text:

```text
message: "[$cxc-search](skill://<this skill's SKILL.md absolute path>)
Read that file completely before you start.
TASK: <lane / query family>"
```

On the v1 surface the structured `items` channel is equivalent and slightly
stronger (exact selection, no parse step):

```text
items: [
  { type: "skill", name: "cxc-search", path: "<this skill's SKILL.md absolute path>" },
  { type: "text",  text: "TASK: <lane / query family>" }
]
```

V2 rejects `items`. Use the message form there.

Do not write a long inline TOOLS block in either path — the skill already says
"web_search for discovery, then open the source; snippets lie; the page is the
evidence." A subagent that cannot open pages must flag every finding as
`candidate — unverified snippet` in its return.
