# Symptom or cause

Read this when a bug keeps returning, crosses modules, or has a tempting quick patch.
The procedure and its proof rules are in [SKILL.md](../SKILL.md).

## Quick patch or cause

| Symptom | Patch that hides it | Fix the cause |
|---|---|---|
| Request timeout | Raise the timeout | Find the slow call and fix it. Add a deadline and fallback if the dependency can be slow |
| Out of memory | Raise the memory limit | Compare heap snapshots and fix the leak or the unbounded buffer |
| N+1 queries | Cache the slow endpoint | Load the related rows in one query |
| Duplicate records | Check for a row in application code, then insert | Add a unique constraint and handle the conflict with an upsert or by returning the existing row. For retried requests, add an idempotency key |
| Flaky test | Retry or skip | Remove the shared state, the timing assumption or the live dependency |

A check followed by an insert is a race: two requests can both pass the check. The unique
constraint is the part that stops the duplicate. Clean up existing duplicates before you add it.

## Bug or design problem

Consider a design change when any of these is true:

- The same kind of bug is back for the third time.
- The fix needs matching edits in several modules.
- Two components disagree about who owns a value or a rule.
- Each fix causes a failure somewhere else.

Several changed files alone do not prove a design problem. Describe the structural cause, fix
what is in scope, and propose the larger change separately. Boundary decisions belong to
`dev-architecture`.

## When the failure crosses components

1. Record what enters and leaves each component, with a request ID and the relevant config.
2. Run the failing case once and find the first boundary where good input becomes bad output.
3. Investigate only that component.

For failures that depend on order or timing, keep traces, Playwright traces or exact transcripts.
If logs cannot explain it, record and replay the run with `rr` on Linux or Time Travel Debugging
on Windows.

## Compare with what works

List every difference between the failing case and similar working code, including versions and
config. Read the relevant section of the official docs. Search the project's issues and changelog
for the exact error text.
