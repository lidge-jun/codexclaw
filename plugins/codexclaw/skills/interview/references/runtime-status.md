## Runtime Status (shipped)

- The main session records each round itself: `cxc scan record --asked <id>=<question>
  --answer <id>=<reply> --derive --map <id>=<dimension>` writes
  `.codexclaw/interviews/<sessionId>.jsonl` and updates the tracker. Nothing captures
  answers automatically.
- After every recorded answer, run the contradiction rescan: select Minds, dispatch
  read-only contradiction lenses, triage (high -> ask the user; low/medium -> recorded
  assumption), then ask the user to proceed or keep interviewing.
- Mind spawn shape (MIND-SPAWN-SHAPE-01): only when Mind dispatch is authorized,
  read [Mind dispatch](mind-dispatch.md) completely before dispatch.
  It preserves read-only lens roles, non-full forks, snapshot and settings contracts
  while adapting argument fields and returned handles to the live native schema.
- Readiness gating requires recorded scan evidence (`scanRounds >= 1`) before I -> P.
- Agent I→P override: when the agent CLI path (`cxc orchestrate P
  --attest-file <path>`, carrying
  `{"from":"I","to":"P","did":"<reason>","override":true}`) encounters
  an unready interview tracker, it bypasses the readiness gate. The tracker is NOT modified;
  `flags.interview` is pre-flipped at the transition level. The ledger records
  `actor:"agent"`, `override:true`, and a `scanEvidence` snapshot of the
  pre-override gate state. The `did` narrative must be non-empty and non-placeholder.

Do not run an Interview during an active goal. This is an instruction without runtime
enforcement. Questions that arise during a goal follow
[Async user questions](../../dev/references/async-questions.md). The `InterviewTracker`
discipline still governs the four dimensions and OPEN ASSUMPTIONS.
