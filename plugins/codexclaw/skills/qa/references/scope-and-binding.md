## 0. Scope split (single ownership)

- `cxc-dev-testing` owns AUTOMATED verification: unit, contract, E2E,
  Playwright suites and CI gates. Browser selection lives in
  `dev/references/browser-routing.md`.
- `cxc-qa` (this skill) owns the manual QA PROCEDURE: scenario matrix,
  faithful channels, evidence contract, adversarial classes, oracle passes,
  teardown receipts.
- Both feed PABCD C. Neither replaces the other: a green suite without a
  driven surface can still ship a broken border or a dead route; a driven
  surface without a suite has no regression guard. Promote a QA flow to a
  deterministic test when it must stay guarded.

## 7. Binding to PABCD C

A user-facing surface change closes C with BOTH: the automated gate
(dev-testing) AND this skill's QA matrix — any FAIL verdict blocks the C>D
claim until repaired (LOOP-REPAIR-01 counts apply) or the criterion is
re-scoped through a P-phase amendment, never silently. This is E7 discipline:
nothing reads verdict.json automatically. When QA is delegated to an `executor` or `worker`, the
main agent opens the named evidence under the resolved evidence root (see `cxc state path`) before C>D.
