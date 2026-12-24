## Subagent Skill Attachment (attach cxc-search, not prose)

Do not hand-write a tool directive in the spawn message. Attach `cxc-search`
through the preferred `[$cxc-search](skill://<abs SKILL.md path>)` form, or the
plugin-native `$codexclaw:cxc-search` fallback when the path is not link-safe,
so each Luna subagent can load the proof ladder where the surface delivers the skill (Tier 1
`web_search` + Tier 2 open-the-source) at launch. The skill body is the single
source of truth for the tool list; this skill only adds the lane assignment and
the Luna model.

The dispatcher attaches the skill. Nothing adds skill text to a child later. V1 parses the
link-form mention on the child's first turn. A V2 mention is not expanded, so the message
also tells the child to read the full path first:

```text
message: "[$cxc-search](skill://<cxc-search SKILL.md absolute path>)
Read that file completely before you start.
TASK: one lane in a Luna search swarm. LANE: <source class / query family>. Run 5-10 distinct queries; open the source for every result that matters. Return 3-5 findings with URLs, dates, source type, primary-or-lead flag. No edits, no questions."
```

On the v1 surface the structured `items` channel is equivalent (exact selection):

```text
items: [
  { type: "skill", name: "cxc-search", path: "<cxc-search SKILL.md absolute path>" },
  { type: "text",  text: "TASK: one lane in a Luna search swarm. LANE: <source class / query family>. Run 5-10 distinct queries; open the source for every result that matters. Return 3-5 findings with URLs, dates, source type, primary-or-lead flag. No edits, no questions." }
]
```

V2 rejects `items`. Use the message form there.

Do not duplicate the Tier 1/2 tool list as inline prose — the attached skill
already carries it. A subagent that cannot open pages must flag every finding as
`candidate — unverified snippet` in its return.
