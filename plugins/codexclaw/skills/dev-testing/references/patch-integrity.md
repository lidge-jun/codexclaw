## Patch Integrity Gate (TEST-PATCH-INTEGRITY-01, DEFAULT)

An agent that obtains green by weakening tests has not fixed the bug. Before
claiming implementation complete:

1. **Baseline**: record which tests fail and their failure signatures BEFORE any
   production code change.
2. **Implement**: write the fix/feature.
3. **Re-run originals**: execute the ORIGINAL test suite (not the modified version)
   against the patched source. All baseline failures must now pass.
4. **Check the diff** against the [Family Invariants](../../dev/SKILL.md#family-invariants). Show both edits for kept tests. Map removed assertions to surviving coverage or prove they checked no real behavior.
5. **Reject weaker coverage** even with a stated reason. Prove any incorrect expectation independently.

Red flags that trigger escalation:
- Lost assertions about real behavior
- Snapshot updates without visual/behavioral verification
- Coverage exclusions added in the same PR as the fix
- `@skip` or `.skip()` added to failing tests — unless it is a `TEST-FLAKE-QUARANTINE-01` quarantine carrying all four required fields (`ci-pipeline.md` §5.3)
- Threshold reductions (e.g., coverage 80% → 60%)
- Type assertion suppressions (`as any`, `@ts-ignore`) in test files
