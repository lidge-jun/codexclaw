# Packet for editing lanes

Every editing lane gets this text plus its slice, its ledger and its file list.

- Work in the shared checkout on branch codex/refresh-2026-12. Edit only the files of your slice. Do not commit, stage, push, install, switch branches or start agents. The coordinator commits.
- Read 000_plan.md (rules for every edit) and 003_audit.md first. 003 wins over a ledger row.
- For each row: open the cited source again, then decide apply, change or reject. Run a changed command or check its --help when the tool is installed.
- Replace wrong words only. Keep rule IDs, headings, anchors and sentence structure unless the row is about them. Search your slice for the same claim elsewhere and fix every copy.
- A test may pin the text you change. Search plugins/codexclaw/test and the component tests for the old words. Report a test outside your files instead of editing it.
- Skill text stays in English and names no private project.
- Return: a Markdown table with one line per row (row, applied / changed / rejected, one-line reason, source opened yes or no), files changed, byte change of the slice, tests to run, NOT RUN. Write it to ~/.cache/codexclaw/lanes/refresh-2026-12/applied-<slice>.md and return a summary of at most 15 lines.
