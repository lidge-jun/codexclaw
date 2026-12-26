### 1.6 Property-Based & Mutation Testing (verified 2026-12-26)

| Technique | Use for | Default tools | When |
|-----------|---------|---------------|------|
| Property-based | Pure logic, parsers, serializers, state machines, API invariants | fast-check (TS), Hypothesis (Python) | DEFAULT for invariant-heavy code |
| Mutation | Judging test-suite strength on critical logic/validators/security branches | Stryker (JS/TS), mutmut (Python) | Selective, after stable unit/property tests |

- From Vitest 4, Browser Mode is stable (visual regression `toMatchScreenshot`, Playwright trace generation, `expect.schemaMatching`).
- Vitest 5 sets `clearMocks: true` by default. Mock call history from a setup file or `beforeAll` is gone before the test asserts on it.
