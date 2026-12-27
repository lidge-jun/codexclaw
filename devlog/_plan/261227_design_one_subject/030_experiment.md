# Phase 4: hand the finished skill to the full comparison

The owner changed the experiment on 2026-12-27. The full comparison runs again with three models, three requests and
eight pages per request. It replaces the three-scene experiment. The 12 folders in `opus-2612` stay as they are, with their
older draft, and must not be started. An earlier look found them empty here and on all three hosts.

1. Take the final commit of the skill, never the working tree.
2. `git archive` of `plugins/codexclaw/skills/dev-design` into `~/.cache/codexclaw/bench/full-2612/guide-ours`, of
   `plugins/codexclaw/skills/dev` into `~/.cache/codexclaw/bench/full-2612/dev-ours`.
3. Write the full hash to `~/.cache/codexclaw/bench/full-2612/skill-sha.txt`.
4. For each file compare `git hash-object` with the blob in `git ls-tree -r <commit>`, both ways, so that a missing and an
   additional file are found.
5. Touch nothing else there. The parent prepares requests, hosts and launch, and starts it.

Acceptance: criterion c-6. Criterion c-5 described the old experiment and is closed as replaced by the owner.
