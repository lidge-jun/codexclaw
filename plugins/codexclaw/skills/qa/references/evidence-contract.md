## 3. Evidence contract

Artifacts live under `<evidence root>/<sessionId>/qa/<scenario-id>/`, where the evidence
root is `.codexclaw/evidence/` in repo mode and `<durable>/evidence/` from `cxc state path` otherwise:

- `invocation.txt` — the exact command(s)/steps, copy-pasteable.
- the artifact(s) — capture, screenshot, response, transcript.
- `verdict.json` — `{ "scenario": "<id>", "criterion": "<what this proves>",
  "surface": "http|cli|tui|web|gui", "verdict": "PASS|FAIL|NA",
  "artifactRefs": ["<relative paths>"], "note": "<one line>",
  "capturedAt": "<RFC3339>", "sourceSnapshotAt": { "kind": "resolved|unavailable",
  "commitSha": "<sha>", "dirty": <bool>, "capturedAt": "<RFC3339>",
  "treeHash": "<sha256, dirty only>" } }`.
  On `web` and `gui` only, also `"captureChecks": { "signature": <bool>,
  "nonEmpty": <bool>, "dimensionsMatch": <bool>, "composited": <bool> }` —
  all four keys (QA-CAPTURE-INTEGRITY-01 in `visual-qa.md`).
  A desktop row that depends on a built artifact also sets
  `"desktopArtifact": true` and `"criterionIds": ["c-3"]` (its goalplan
  criteria) and lists exactly one `artifact-identity.json` in `artifactRefs`.
  The identity schema is DESKTOP-ARTIFACT-01 in cxc-dev-devops
  [native-desktop-acceptance.md](../../dev-devops/references/native-desktop-acceptance.md).

Rules:

- Every PASS names at least one non-empty artifact in `artifactRefs`.
- `capturedAt` and `sourceSnapshotAt` are required on every surface: knowing
  when evidence was captured, and against which tree, does not depend on what
  kind of surface produced it (QA-EVIDENCE-FRESHNESS-01).
- `inferred` and `partial` verdicts DO NOT EXIST — a scenario either ran
  against the real surface or it did not.
- A scenario that cannot run is a FAIL carrying the blocker and the missing
  prerequisite, not a skip.
- `NA` is legal only when the class structurally cannot apply to the surface
  (e.g. viewport class on a headless API), always with a recorded reason.
- A dispatched worker writes its evidence under the same root (`<durable>/evidence/`, using the
  durable directory shown by `cxc state path`) and ends with `EVIDENCE_RECORDED: <path>`. Nothing
  checks that file for you: the main agent opens it and reruns the decisive check.
- Read-only lanes return their evidence in the report, because they cannot write a file there.

Get `sourceSnapshotAt` from `sourceIdentity` in `cxc session current --json`. If that command
refuses, as it does for a subagent, build it: `kind` `resolved`, `commitSha` from
`git rev-parse HEAD`, `dirty` true when `git status --porcelain` prints anything, and for a dirty
tree this `treeHash`, which only matches others made the same way:

```bash
{ git diff HEAD --binary; git ls-files -o --exclude-standard -z | xargs -0 shasum -a 256; } | shasum -a 256
```

After every scenario is done, emit the aggregate receipt. `<SKILL_DIR>` is the `qa` skill folder. Replace `<evidence-root>` with
the resolved durable directory plus `/evidence`:

```
node "<SKILL_DIR>/scripts/validate-evidence.mjs" \
  "<evidence-root>/<sessionId>/qa/" --emit-receipt
```

It validates every `verdict.json`, confirms they all describe the same tree,
and writes `<evidence-root>/<sessionId>/qa-receipt.json`. Validated verdict
and identity files are hashed into typed `artifactManifest` entries
(`path`, `sha256`, `kind`, optional `criterionIds`), rechecked whenever the
receipt is read. A schemaVersion 2+ plan with a recorded final gate needs an
identity entry for each non-native desktop criterion; default v1 plans rely on
this ingress validation only. Any failure
leaves no receipt behind, including deleting one an earlier run produced —
a receipt that outlives the QA it attests to is worse than none.

Current limitation: the final gate does not pick this file up on its own. Until
the `final-gate` lifecycle CLI exists, point `finalGate.qaReceiptPath` at that
path by editing the goalplan directly. Remove this paragraph when that CLI lands.
