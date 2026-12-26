# wp1: GitHub

Sources: 011_github_research.md.

| File | Change |
|---|---|
| MODIFY .github/workflows/enforce-pr-target.yml | Trigger `pull_request` (opened, reopened, edited, synchronize, ready_for_review). `permissions: contents: read`. One step fails with a message that names `dev` and how to retarget. Read the live pull request, so a rerun sees a new base. Exempt `dev` to `main` from this repository only. Remove the title prefix, draft change, comment and their stored state |
| MODIFY .github/workflows/pr-labeler.yml | Trigger `pull_request`. Job condition: head repository equals this repository and the actor is not Dependabot. Keep `pull-requests: write` and `issues: write`. Check out the base commit, so the script never comes from the pull request |
| MODIFY .github/scripts/pr-labeler.test.cjs:262-276 | Assert `pull_request`, no `pull_request_target`, the base-commit ref and the same-repository condition. Keep the permission and concurrency assertions |
| MODIFY other workflows | actions/upload-artifact v4 to v7, actions/setup-node v6 to v7, Vampire/setup-wsl v6 to v7, actions/stale v10.4.0 to v11 by SHA. No other version changes |
| MODIFY release.yml | Pin every action by commit SHA with the version in a comment, because this job holds write and attestation rights |
| NEW SECURITY.md | Supported version (latest), private report through GitHub, scope: CLI, dashboard on loopback, messenger bridge. No promise of a response time |
| NEW .github/ISSUE_TEMPLATE/bug.yml, config.yml | Version, operating system, `cxc doctor` output, steps, expected and actual. Blank issues stay allowed |
| NEW AGENTS.md | At most 40 lines: branch from dev, build and test commands, generated files, sign-off, where plans live |
| NEW CONTRIBUTING.md | Move the README section, README links to it |
| MODIFY README.md, README.ko.md, README.zh.md | Correct counts and claims that differ from 0.3.0 |
| MODIFY docs-site development/release.md, build-test.md | Describe the new check. Rewrite release.md:94-98, whose --admin advice belongs to the old trigger |
| Settings | Repository description says 13 dev skills: correct it. Turn on private vulnerability reporting. Both are reversible |

Not done: CODE_OF_CONDUCT (no need shown), a pull request template (friction for one maintainer), Intel macOS runners (samples conflict, GitHub announces more capacity for January), Actions lockfiles (two months old, needs a CLI extension).

Remote branches without a pull request, reported to the owner and not deleted: agent/report-publication-20260913, backup/external-state-cli-v2-20261020, docs/external-state-wording, -v2 and -v3. Merged or empty: docs/visual-skill-refresh, wip/macmini-feat-external-state-root-20261020.

Accept: actionlint passes, both changed workflows start on the pull request of this branch, a wrong base gets a failing check, the labeler sets its label. Dispatch wsl.yml on the branch, because it does not run on pull requests.

The check is advisory: neither ruleset requires it. The old copies on main keep failing until the promotion, so "no new startup failure" is checked after it. Issue forms and the stale update also start working on main.
Risk: the enforcing file now comes from the pull request, so a contributor can edit it. Branch rules and the maintainer remain the control. The document release.md says this.
