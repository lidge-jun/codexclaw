## Maintenance

The sidecar index self-refreshes on every chat query (changed files only) unless
`--no-refresh`. `cxc chat index --status` shows freshness; `--rebuild` drops and
re-ingests after schema-level doubts. Deleting `~/.codexclaw/recall/index-v3.sqlite`
is always safe (rebuildable cache).

The number in the file name is the index schema, so builds with different schemas
keep separate files. Opening an index never replaces a file with another schema,
and `--rebuild` refuses one with a newer schema. The old shared
`~/.codexclaw/recall/index.sqlite` is left alone: older builds and sibling plugins
may still use it. `cxc doctor` (`recall-index`) reports its size and warns when the
current index holds no messages although session files exist. A `--no-refresh`
search on an index without files falls back to the raw scan and says so.

The index has a size budget: 48 MB by default (`CODEXCLAW_RECALL_MAX_MB` overrides,
minimum 4). Messages are stored up to 4 KB (tool output 1 KB). When the index is
full, the least recently active sessions lose their message text and keep only
their metadata, so search covers recent work and the session list stays complete.
A search whose window reaches trimmed sessions says so; `--scan` reads the raw
rollouts and finds them. `--status` and `cxc memory status` show the size on disk
against the budget; `--compact` evicts down to the budget immediately.

Every refreshing search and `cxc chat index` enforces the budget. Nothing trims an index that
nobody searches, and no recall context appears in a session on its own: run `cxc chat search`
or `cxc memory search` when history matters.
Long messages keep a head+tail window (three quarters head, one quarter tail), so a
tool's final error line survives the cap. `cxc memory status` and `cxc doctor`
(`memory-footprint`) report the whole `~/.codexclaw` footprint by area and warn
above 100 MiB.
