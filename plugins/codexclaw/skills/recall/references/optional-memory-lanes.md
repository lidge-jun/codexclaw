## Optional extra lanes (only if the tool is installed)

These are not part of cxc. Skip the whole section when the binary is missing.

- **Aside** (`aside` on PATH): `aside memory search --json "<q>"`. If the top
  score is below 0.72, treat the semantic lane as a miss. Recover proper nouns
  with `rg --fixed-strings`. Dedupe by `path` (neighbor chunks of the same file
  are not extra evidence).
- **A personal wiki or notes folder** that the user's instructions name: use its own search command
  and confirm each hit in the document it points to.
