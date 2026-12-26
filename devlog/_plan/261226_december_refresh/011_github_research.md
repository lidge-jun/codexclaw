# Setting up lidge-jun/codexclaw on GitHub, as of 2026-12-26

**Short answer**
- GitHub now blocks `pull_request_target` by default in public repositories. That is the whole cause of the `startup_failure` runs.
- Move both affected workflows to `pull_request`.
- Update four actions.
- Add SECURITY.md, one bug form and a short AGENTS.md.
- Trial `macos-26-intel`, but don't treat it as a proven fix.

"API" below means I read the item through GitHub's API. I read the `main` branch only and changed nothing.

## 1. Why the runs fail

Both runs show the same error:

> GitHub restricts `pull_request_target` on public repositories by default. To allow the event trigger, configure an Actions policy.

- https://github.com/lidge-jun/codexclaw/actions/runs/51674511088 (2026-12-24, opened)
- https://github.com/lidge-jun/codexclaw/actions/runs/51671624857 (2026-12-24, opened)

**Timeline**
- Event policies became generally available, with the default rule in evaluate mode: https://github.blog/changelog/2026-09-17-workflow-execution-protections-in-github-actions-generally-available (2026-09-17, opened)
- Enforcement moved from November 2 to December 2, with two-hour brownouts on November 9 and 16. This is why November 22 still worked: https://github.blog/changelog/2026-11-02-pull_request_target-blocked-by-default-december-2/ (2026-11-02, opened)
- Enforcement began December 2: https://github.blog/changelog/2026-12-02-github-actions-will-block-pull-request-target-by-default-in-affected-public-repo/ (2026-12-02, opened)

**Ruled out**
- **Action pinning:** the repository does not require SHA pinning (API).
- **Node 20:** removal was set for September 23. In this repository it only produces a warning that `upload-artifact@v4` is forced onto Node 24. https://github.blog/changelog/2026-09-23-deprecation-of-node-20-on-github-actions-runners (2025-09-19, edited 2026-08-25, opened)

**Recommendation**
- **`enforce-pr-target.yml`:** use `pull_request` with a read-only token, and fail with a clear message when the base is wrong. Keep the `edited` trigger so retargeting reruns it.
- **`pr-labeler.yml`:** use `pull_request`, limited to branches in this repository. Of the latest 79 pull requests, 77 were the owner's.

**Against it**
- Fork pull requests get a read-only token, so outside contributors lose the automatic label, title prefix, draft change and comment. https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows (undated, opened)
- `pull_request` runs the workflow file from the pull request's merge commit, so a contributor could edit the check. https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target (undated, opened)

**Alternative:** add a policy under Settings > Actions > Policies that allows the event for these two files only. No policy exists today (API). Neither workflow runs pull request code, so this is defensible and keeps every feature. The cost is a standing exception for a risky trigger. https://docs.github.com/en/actions/how-tos/administer/control-workflow-execution (undated, opened)

## 2. Action versions

All release pages were read through the API.

| Action | Latest | Date | Repository now | Change |
|---|---|---|---|---|
| https://github.com/actions/checkout/releases/tag/v7.0.1 | v7 | 2026-07-20 | v7 | None |
| https://github.com/actions/setup-node/releases/tag/v7.2.0 | v7 | 2026-12-02 | v6 | Update |
| https://github.com/actions/upload-artifact/releases/tag/v7.0.2 | v7 | 2026-10-07 | v4 | Update first; v4 targets Node 20 |
| https://github.com/actions/github-script/releases/tag/v9.0.0 | v9 | 2026-04-09 | v9 | None |
| https://github.com/actions/stale/releases/tag/v11.0.0 | v11 | 2026-07-28 | v10.4.0 | Update, low urgency |
| https://github.com/actions/attest-build-provenance/releases/tag/v4.2.2 | v4 | 2026-08-06 | v4.2.2 | None |
| https://github.com/actions/configure-pages/releases/tag/v6.0.0 | v6 | 2026-03-25 | v6 | None |
| https://github.com/actions/upload-pages-artifact/releases/tag/v5.0.1 | v5 | 2026-12-17 | v5 | None |
| https://github.com/actions/deploy-pages/releases/tag/v5.0.1 | v5 | 2026-09-01 | v5 | None |
| https://github.com/Vampire/setup-wsl/releases/tag/v7.2.0 | v7 | 2026-10-14 | v6 | Update; v6 targets Node 20 |

**Against updating**
- Nothing is broken by these versions today.
- setup-node v7 stops exporting a dummy `NODE_AUTH_TOKEN`: https://github.com/actions/setup-node/releases/tag/v7.0.0 (2026-07-14, API)
- setup-wsl v7 changes the default distribution and how Ubuntu 20.04 and later is installed. The repository names `Ubuntu-24.04`, so only the install change applies. WSL runs only on pushes and manual dispatch, so dispatch it on the branch before merging. https://github.com/Vampire/setup-wsl/releases/tag/v7.0.0 (2026-04-11, API)
- attest-build-provenance is now a wrapper, and `actions/attest` is advised for new use. There is no need to migrate: https://github.com/actions/attest-build-provenance/releases/tag/v4.0.0 (2026-02-25, API)

**Pinning:** the repository mixes SHAs and tags.
- GitHub now calls lockfiles the strongest protection available, superseding SHA pinning: https://docs.github.com/en/actions/reference/security/secure-use (undated, opened)
- Dependabot updates the lockfile in the same pull request: https://blog.github.com/changelog/2026-10-28-github-actions-workflow-lockfiles-are-generally-available (2026-10-28, opened)
- Against: it needs a CLI extension, is two months old, and does not judge whether an action is safe. Start with `release.yml`, or pin SHAs there.

## 3. macOS runners

**This repository, all on `macos-latest`** (last 20 runs each of `ci.yml` and `packed-install.yml`, API)
- November 21–22: all 36 jobs started within 18 seconds.
- December 24–25: of 21 measurable jobs, 6 started within a minute, 10 waited 5–10 minutes and 5 never got a runner. I excluded three rerun records with invalid timestamps.

**GitHub's position**
- A maintainer calls it a capacity problem on arm64 `macos-15` and `macos-26`, and occasionally on `macos-15-intel`: https://github.com/actions/runner-images/issues/15291 (comment 2026-11-20, API)
- A GitHub product manager plans more Macs in January, with service roughly normal over January–February: https://github.com/orgs/community/discussions/211885 (comment 2026-12-13, API)

**Which label queues least:** `macos-26-intel` has the best evidence, but the samples are small and conflict.

| Source | Result |
|---|---|
| https://github.com/gsamuele78/iemod-fetch/pull/166 (2026-12-23/24, API) | Got a runner: `macos-26-intel` 8/10, `macos-latest` 2/10, `macos-15` 1/10, `macos-15-intel` 0/10 |
| https://github.com/Arziburst/claude-coordinator/issues/908 (2026-12-23/24, issue opened via API; results seen only in search excerpt) | No runner: `macos-15-intel` 2/21, `macos-latest` 12/21 |
| https://github.com/betterCallHex/pressure-guard/pull/38 (undated, not opened) | Dropped `macos-26-intel` because its machines were starved and tests failed |

**Recommendation:** trial `macos-26-intel` for `test-macos`. Keep one arm64 job, because CI comments call macOS the primary development platform.

**Against it**
- Intel does not test Apple silicon.
- `main` requires checks named `artifact (macos-latest)` and `install (macos-latest)`. Changing that matrix label renames them and blocks merges, so keep the names fixed.
- Waiting until February is reasonable if reruns are tolerable.

`timeout-minutes` does not extend the queue wait, according to a user in issue 15291. Avoid self-hosted Macs: GitHub says they should almost never be used for public repositories.

## 4. Community files

`main` has a README, licence and changelog, but none of the files below. The profile score is 42% (API).

| File | Verdict | Against |
|---|---|---|
| SECURITY.md | **Add**, and enable private vulnerability reporting, which is off | Brings low-quality reports |
| Bug issue form | **Add one**, asking for version, OS and `doctor` output | All 21 recent issues were the owner's |
| AGENTS.md | **Add, short:** target `dev`, exact test commands, generated files | Mixed evidence, below |
| CONTRIBUTING.md | **Small:** move the README section and link to it | Duplicates can drift |
| PR template | **Optional**, 3–4 lines | Mostly friction for the owner |
| Code of conduct | **Skip for now** | Lowers the profile score |

- Private reporting gives researchers a "Report a vulnerability" button: https://docs.github.com/en/code-security/security-advisories/working-with-repository-security-advisories/configuring-private-vulnerability-reporting-for-a-repository (undated, opened)
- Templates work only from the default branch, so they must reach `main`, not just `dev`: https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/about-issue-and-pull-request-templates (undated, opened)

**AGENTS.md evidence** (abstracts opened)
- Against: no general gain in task success and over 20% more cost; overviews don't help, but instructions are followed. https://arxiv.org/abs/2602.11988 (v3, 2026-09-29)
- For: 28.64% lower median runtime, across only 10 repositories. https://arxiv.org/abs/2601.20404 (v2, 2026-03-30, older than six months)
- Agents almost never look up contribution rules themselves, so put the essential ones in AGENTS.md. https://arxiv.org/abs/2607.26819 (2026-07-29)

## Change order

1. Both `pull_request_target` workflows
2. `upload-artifact` v7 and `setup-wsl` v7
3. SECURITY.md and private reporting
4. AGENTS.md and the bug form
5. `setup-node` v7 and `stale` v11
6. Intel trial

## Not found

- Official queue times per label. GitHub says no such status page exists.
- Evidence measuring how SECURITY.md, issue forms or PR templates affect small repositories. Those verdicts are my judgment.
- Confirmation of how a policy limited to two files interacts with the default block on other files.
