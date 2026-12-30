## 1. Test Strategy

Follow the Poteto pyramid and retention rules in the [Family Invariants](../../dev/SKILL.md#family-invariants). Choose checks by risk, without layer quotas.

- Prefer **one behavioral concern per test**.
- Use factories / builders for setup; avoid repeated inline blobs.
- A fast real dependency beats a mock. A mock beats an untested branch.
- If the failure is mysterious, **delegate methodology to `dev-debugging`**, then return here for the regression harness.
- **STRICT (TEST-ANTI-FLAKE-01):** A time-based flake is a bug. Do not use sleep-based synchronization, retry-as-fix, or green-on-retry acceptance without a deterministic cause and harness correction. Full policy: `ci-pipeline.md` §5 (`TEST-FLAKE-*`).
- Verification depth follows `dev` §3 `DEV-VERIFY-FLOOR-01`; CRUD per-operation negative coverage is owned by `core/crud-test-matrix.md`.
