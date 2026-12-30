# Edge-First Testing Workflow

## Principle

Probe relevant boundaries first. Choose what to keep under the [Family Invariants](../../dev/SKILL.md#family-invariants).

## Test Order by Change Type

| Change Type | First checks | Then |
|---|---|---|
| New API endpoint | Invalid input, auth failure, rate limit | Happy path |
| Data migration | Empty table, max-size row, concurrent write | Normal migration |
| UI component | Empty state, overflow text, disabled state | Normal render |
| Bug fix | Original reproduction | Related edges |
| Config change | Missing value, malformed value, env mismatch | Default behavior |
| Async workflow | Timeout, partial failure, retry exhaustion | Successful completion |

## Edge Case Matrix (11 Classes)

| Class | Examples |
|---|---|
| Boundary | 0, 1, MAX, MAX+1, negative |
| Empty | null, undefined, "", [], {} |
| Type coercion | "1" vs 1, true vs "true", NaN |
| Concurrency | Simultaneous writes, read-during-write, lock contention |
| Timeout | Network timeout, DB timeout, queue timeout, graceful vs hard |
| Permission | No auth, expired token, wrong role, revoked mid-session |
| Encoding | Unicode, emoji, RTL text, special chars (&, <, "), zero-width |
| Size | Extremely long strings, huge payloads, many items, 0 items |
| State | Uninitialized, mid-transition, corrupted, stale cache |
| Order | Out-of-order events, duplicate events, missing sequence |
| Environment | Missing env var, wrong timezone, disk full, DNS failure |

## Banned Patterns

| Pattern | Why | Fix |
|---|---|---|
| Testing only happy path first | Bugs cluster at boundaries; happy-path-only gives false confidence | Probe edges before the happy path |
| Mocking the thing you're testing | Proves nothing about real behavior | Mock dependencies, not the subject |
| Tests that pass with any implementation | Zero signal; test is decorative | Assert specific outputs for specific inputs |
| Copy-paste test with one value changed | Hides missing edge classes | Choose distinct failure modes |
| Asserting no error instead of correct result | Passes on silent wrong output | Assert the exact expected value |

## Definition of Done

Verify the affected edges and the normal path. For fixes show the original failure and the passing rerun.
