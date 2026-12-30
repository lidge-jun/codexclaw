---
name: cxc-dev-code-reviewer
description: "Use for code/PR/diff review and refactor audits. Triggers: review this, before merge, antipattern, 리뷰, 코드 리뷰, 머지 전에 확인."
metadata:
  last-verified: "2026-12-30"
  short-description: "Review a diff: exact range, evidence for each finding, severity and verdict."
  keywords: ["review", "PR", "pull request", "diff", "merge", "feedback", "approve", "code quality", "stacked PR", "stack review", "스택 PR 리뷰"]
---
# Code review

Find the defects in a change before it merges, and prove each one. A review request does not authorize edits, installs, or posting comments. For finding the cause of a known failure use `dev-debugging`.

## Procedure

1. **Fix the range.** Use the real base branch and record both commit IDs.
   ```bash
   git status --short                          # shows untracked files too
   git merge-base <base> HEAD
   git rev-parse HEAD
   git diff --stat --merge-base <base>    # commits plus uncommitted edits
   git diff --merge-base <base>
   ```
   For a GitHub PR use `gh pr view <n> --json baseRefName,headRefOid,files` and `gh pr diff <n>`. Do not check out another branch in the worktree you were given.
2. **Read the request**, the linked issue and the repository's rules. Note what the change must do and what it should leave alone.
3. **Read every changed file** with the code around it. Account for each one as reviewed or skipped with a reason. When a value, type or message crosses a module boundary, read its consumers: `rg -n '<name>'`.
4. **Look for, in this order:**
   - wrong results: edge cases, empty values, error paths, concurrency
   - behaviour that worked before and can now break
   - security: secrets, injection, missing validation, missing permission or ownership checks, private data in logs
   - data loss, unsafe migrations, broken public contracts
   - tests that would still pass if the change were wrong, and deleted checks
   - unbounded queries, queries in loops, missing timeouts, leaks
   - unrequested scope, and needless complexity
5. **Run the smallest checks that cover the change** and read their output. Passing tests, "done" claims and AI summaries are not proof. Say which checks you could not run.
6. **Try to disprove each finding.** Look for a guard, caller, test or document that contradicts it. Drop it if you find one. Mark it `unverified` if you could not finish checking.

## Report

**STRICT** Check the full diff against the [Family Invariants](../dev/SKILL.md#family-invariants). Report `Family Invariants: PASS | FAIL`. Verify Two-Edit compliance for retained tests, ratio exceptions, and recurring corrections. **Debloat Non-Veto**: NEVER block or file P1/P2 findings for "coverage drop" when a PR deletes low-value tests outside the 7 high-cost invariant domains (security/auth, wire/parser/migration, persistence/integrity, destructive guards, concurrency/FSM, cross-platform paths, golden E2E) — block ONLY on build/test failure or removal of the sole regression guard on one of those 7 domains. Keep review bounded (max 3 rounds; never inflate PR scope with unrelated refactoring). A violation or missing proof forces Block / FAIL. Cite it in `blocking_issues`. Growth notes alone never block.

List findings from most to least severe, then the blocking ones again under `blocking_issues`, then the verdict. Put tool errors before manual findings. Every finding needs:

```yaml
severity: High
title: Missing ownership check exposes other accounts
location: src/routes/accounts.ts:42
trigger: A signed-in caller sends another account's ID
impact: The caller reads that account's data
evidence: The handler loads by ID and never compares owner_id
fix: Scope the query to the signed-in owner
verification: verified
```

| Severity | Meaning |
|---|---|
| Critical | Exploitable security flaw, data loss or outage |
| High | Wrong or insecure behaviour that affects users |
| Medium | Limited defect or real maintenance risk |
| Low | Minor risk |
| Style | Convention only |

| Open findings | Verdict |
|---|---|
| None, or Style only | Approve |
| Medium or Low | Approve with suggestions. Fix Medium first, unless the author gives a reason and tracks a follow-up |
| Any High | Request changes |
| Any Critical | Block |

Report an old problem only if this change makes it worse. If you find nothing, say so and state what you checked. Do not pad the list.

For a dispatched plan audit, end with exactly one line: `VERDICT: PASS`, `VERDICT: GO-WITH-FIXES (blockers=N)` or `VERDICT: FAIL`. Approve maps to PASS, Approve with suggestions to GO-WITH-FIXES, and the rest to FAIL. A FAIL needs another round (AUDIT-LOOP-01 in `cxc-pabcd`).

## References

Read a file only when its row applies.

| When | Read |
|---|---|
| The diff touches auth, input, data, dependencies or a hot path | [Security and performance checks](references/security-performance-review.md) |
| Re-review after changes, or a very large diff | [Coverage and re-review](references/finding-verification.md) |
| One layer of a stacked PR | [Stacked PRs](../dev/references/stacked-prs.md) (DEV-STACK-05) |
| Refactor audit or code smells | [Antipatterns](references/common-antipatterns.md) |
| Check complexity | [size signals](references/quality-thresholds.md) |
| Answering or requesting a review, or the code is AI-written | [Feedback](references/review-feedback.md) |
| Several reviewers, AI clean-up, or a deleted guard | [Parallel review and clean-up](references/subagent-and-slop-review.md) |
| Technical debt inventory | [Tech debt](references/tech-debt.md) |
| Setting up an AI review tool | [AI review tools](references/ai-assisted-review.md) |
| A finding depends on a CVE, release note or provider behaviour | `cxc-search` |
