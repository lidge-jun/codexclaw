---
name: cxc-dev-debugging
description: "Diagnose failures or trace unfamiliar code. Debug, root cause, reverse engineer, 디버깅, 원인 분석, 로직 파악."
metadata:
  last-verified: "2026-12-26"
  short-description: "Reproduce, isolate and prove a root cause before fixing it, in any language."
  keywords: [debug, error, stack trace, root cause, flaky, regression, crash, bisect, "logic analysis", "comprehension", "unknown system", "reverse engineering"]
---
# Debugging

Find and prove the cause of a failure before making a permanent fix. To learn how a system works when nothing is broken, read [Logic analysis](references/logic-analysis.md) instead. For test design use `dev-testing`.

A request to diagnose does not authorize a fix, a rollback, production access or posting an upstream issue. During a live incident, an already authorized and reversible mitigation may come first: follow `dev-devops` and keep the evidence. For an auth bypass, data leak or injection, also load `dev-security`.

## Procedure

1. **Reproduce.** Read the whole error and stack trace. Write one command or script that fails with the reported symptom, and run it twice. For an intermittent failure, run it many times and record the rate, such as 4 of 20. If you cannot reproduce it, collect logs and environment details. Do not patch on a guess.
2. **Reduce.** Remove inputs, config and components one at a time while it still fails.
3. **Locate.**
   - It worked before: check `git log --oneline -10` and `git diff`, then bisect in a clean worktree. Use exit 0 for good, 1 for bad and 125 for untestable revisions.
     ```bash
     git bisect start <bad> <good>
     git bisect run <command>
     git bisect reset
     ```
   - Otherwise trace the bad value backwards to where it first appears. Log redacted input and output at each boundary, with a unique tag such as `DBG-7f3a`. Compare with similar code that works.
4. **List causes (DEBUG-RCA-EVIDENCE-01, STRICT).** Before investigating any single cause, write at least three different hypotheses and one observation that would disprove each. If fewer are plausible, say why. Do not claim a root cause until evidence rules out the others.
5. **Test one variable at a time.** Try to disprove the hypothesis. Revert each failed experiment and keep a note of what ruled it out.
6. **Prove the cause (DEBUG-TOGGLE-PROOF-01, STRICT).** Before fixing, confirm that the captured value matches the prediction, the failure repeats, and switching the suspected cause off and on removes and restores it. Explain the mechanism in one paragraph.
For diagnosis alone, stop here and report the evidence, rejected causes and unknowns.

7. **Fix only when authorized.** Use the failing reproduction as red proof. Remove the cause, rerun the reproduction and the affected suite. Retain tests only under the [Family Invariants](../dev/SKILL.md#family-invariants). Search for the same mistake elsewhere and report instances outside your scope.
8. **Clean up.** `rg 'DBG-7f3a'` must find nothing. Remove temporary flags and stop debug processes you started.

**Fix completion** means the same reproduction failed before the fix and passes after it, and the report names the cause, the rejected causes and anything not checked.

After two failed attempts, attack-the-premise: predict what would happen without the suspected cause and run that probe before another patch. Recheck the reproduction and consider a [design problem](references/root-cause-phases.md).

## References

Open only the matching reference. Skip the table if the procedure suffices.

| When | Read |
|---|---|
| The bug keeps returning, crosses modules, or has a tempting quick patch | [Symptom or cause](references/root-cause-phases.md) |
| Repeated speculative fixes | [Pitfalls](references/debugging-pitfalls.md) |
| Choosing a discriminating experiment | [Methods](references/methodologies.md) |
| API 500, hydration mismatch, N+1 query or flaky test | [Worked examples](references/debugging-scenarios.md) |
| Races, deadlocks, lost promises | [Async](references/async-debugging.md) |
| Slow code | [Performance](references/performance-debugging.md) |
| Debugger, DevTools or SQL commands | [Tool commands](references/tool-guides.md) |
| You are stuck and need to hand over | [Escalation](references/escalation-and-postmortems.md) |
| Writing up an incident | [Postmortem](references/postmortem-template.md) |
| Node.js, tsx, Bun, Deno | [Node](references/runtimes/node.md) |
| Next.js, React | [Next.js](references/runtimes/js/nextjs-react.md) |
| Vite, Vitest | [Vite](references/runtimes/js/vite-vitest.md) |
| Express, Fastify, NestJS | [Node servers](references/runtimes/js/node-backend.md) |
| Python | [Python](references/runtimes/python.md) |
| Rust | [Rust](references/runtimes/rust.md) |
| Go | [Go](references/runtimes/go.md) |
| C, C++ | [C/C++](references/runtimes/c-cpp.md) |
| Java, Kotlin | [JVM](references/runtimes/jvm.md) |
| Swift, iOS, macOS | [Swift](references/runtimes/swift.md) |
| Ruby | [Ruby](references/runtimes/ruby.md) |
| Elixir, Erlang | [BEAM](references/runtimes/beam.md) |
| A bug you must reproduce in a browser | [Playwright](references/tools/playwright.md) |
