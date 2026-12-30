---
name: cxc-dev-testing
description: "Use for tests and release verification. Triggers: regression test, Playwright, E2E, contract test, coverage, CI flake, TDD, 테스트, 회귀 테스트, 품질 게이트."
metadata:
  last-verified: "2026-12-30"
  short-description: "Write and check tests: layer choice, red-green proof, CI gates and coverage."
  keywords: [test, testing, TDD, coverage, regression, e2e, playwright, contract test, CI]
---
# Testing

Use the [Family Invariants](../dev/SKILL.md#family-invariants) to decide what to retain. Default to zero new tests. If the cause of a failure is unknown, start with `dev-debugging`. To check a built surface by hand, use `cxc-qa`. For CI infrastructure and deployment, use `dev-devops`.

## Procedure

1. **Find the harness.** Read the test scripts, the CI workflow and a neighbouring test. Run the affected tests before editing and record failures that already exist.
2. **Name the behaviour that could break.** Cover the riskiest first: permissions and sessions, money, data changes that cannot be undone, untrusted input, contracts other code relies on, then error and retry paths.
3. **Pick the lowest layer that can see the failure.**

   | Behaviour | Test | Do not replace it with |
   |---|---|---|
   | Business rule | Unit or service test | Browser test |
   | Route, middleware, serialization | API integration test | A mocked route |
   | SQL, migration, transaction, constraint | Test on the real database engine | A fake repository |
   | Payload shared by two codebases | Contract test | A manual check |
   | Critical rendered flow | One Playwright flow | Assertions on component state |

4. **Check public behaviour & apply the Orca 7-Whitelist Keep Bar.** Prove every change with existing tests or a temporary probe; `Tests kept: none` is the default when direct proof suffices. Retain permanent tests ONLY for uncovered silent-regression invariants: **(1)** security/auth/secrets/sandbox fences, **(2)** wire protocol/parser/serialization/schema migration/golden conformance, **(3)** persistence/DB integrity/atomic writes/corruption recovery, **(4)** destructive-action guards (delete/purge/cancel/kill), **(5)** concurrency/race/FSM transitions/ordering, **(6)** cross-platform OS/path/symlink/encoding boundaries, **(7)** high-leverage golden E2E journeys (1 integration test replacing 15 shallow unit tests). Aggressively `git rm` whole test files outside these 7 domains (copy/label/badge/icon/static-markup/snapshot/callback-wiring/getter-setter/duplicate/bloat fixtures). Take expected values from the spec or a literal, never from the code under test.
5. **See the check fail for the right reason.** For new behaviour or a bug fix, run it before the production change. For retained tests run the Two-Edit litmus (break behavior -> red; refactor internals -> green; restore both). An import or fixture error does not count.
6. **Make the smallest change that passes.** Repeat the check, run `cxc lint --files` on edited tests, run the affected suite, and remove temporary probes.
7. **Read your test diff.** Give a reason for every removed assertion, new skip, lower threshold, updated snapshot or type suppression. Making a failing test weaker does not fix the bug.

| Runner | Focused run |
|---|---|
| Vitest | `npx vitest run path/file.test.ts -t "name"` |
| Jest | `npx jest path/file.test.ts -t "name"` |
| pytest | `pytest path/test_file.py::test_name` |
| Playwright | `npx playwright test path/file.spec.ts -g "name"` |
| Go | `go test ./pkg -run '^TestName$' -count=1` |
| Rust | `cargo test test_name` |

Use the repository's own wrapper when it has one. **Pass** means exit 0 and the expected number of tests ran. Go and Rust also exit 0 when the filter matches nothing, so read the count.

Wait on an observable condition, never a fixed sleep. A rerun that turns green does not fix a flaky test. Report the commands, the counts, the failure you saw first, and what you did not run.

## References

Read a file only when its row applies.

| When | Read |
|---|---|
| Choosing depth by risk, or testing create/read/update/delete | [CRUD matrix](references/core/crud-test-matrix.md) |
| Setting a test mix or fixture policy for a project | [Strategy](references/test-strategy.md) |
| Listing edge cases for a new feature | [Edge cases](references/edge-first-testing.md) |
| Parsers, serializers, state machines, or judging suite strength | [Property and mutation tests](references/property-and-mutation-testing.md) |
| API or contract test design | [API patterns](references/api-test-patterns.md) |
| Service, database or HTTP test code examples | [Backend examples](references/backend-testing.md) |
| Playwright or exploratory browser checks | [Browser](references/browser-testing.md) |
| A flaky test, or writing a CI test workflow | [CI pipeline](references/ci-pipeline.md) |
| A red CI run | [CI loop](references/ci-integration.md) |
| TDD is required, or a test pushes a guard into production code | [TDD](references/tdd-and-regressions.md) |
| Accessibility, security or coverage gates | [Gates](references/acceptance-gates.md) |
| Writing acceptance criteria | [Reachable criteria](references/acceptance-row-reachability.md) |
| Testing documents or prompts, or reviewing expected values | [Expected values](references/test-oracle-integrity.md) |
| A change edits existing tests or test config | [Patch integrity](references/patch-integrity.md) |
| The real evaluator is scarce, paid or opaque | [Limited evaluators](references/limited-oracle-evaluation.md) |
| Load tests or a performance target | [Load testing](references/load-testing.md) |
| Model or LLM evaluation | [ML evaluation](references/ml-evaluation.md) |
| Desktop app suites | [Native desktop](../dev-devops/references/native-desktop-acceptance.md) |
