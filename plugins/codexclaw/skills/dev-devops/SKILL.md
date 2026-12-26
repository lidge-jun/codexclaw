---
name: cxc-dev-devops
description: "Use for infra, CI/CD, releases, repo policy, worktree cleanup and native desktop apps. Triggers: Dockerfile, K8s, IaC, SRE, Tauri, 스택 PR CI, 배포, 인프라, 쿠버네티스, 브랜치 정리, 브랜치 삭제, 워크트리 정리, 저장소 세팅, 브랜치 보호, 에이전트 PR, PR 정책, 데스크톱 앱, 메뉴 막대."
metadata:
  last-verified: "2026-09-09"
  short-description: "Container, deploy, Kubernetes, IaC, SRE, and branch-lifecycle guidance for production delivery."
---
# DevOps

Change how software is built, shipped, hosted or operated, and prove that the change works and can be undone.

Not for application code: health handlers, telemetry code and migrations belong to `dev-backend`, test design to `dev-testing`, security policy to `dev-security`. This skill owns the gates that use them.

## Before you change anything outside the working tree

- Editing files, rendering and planning need no extra approval. Applying, deploying, publishing, deleting, rotating credentials and changing host settings need an instruction that names the target.
- Production changes, and any delete, scale-to-zero or revoke, need confirmation for that specific resource, even when writes are already allowed.
- **DEVOPS-AUTH-01 (STRICT):** use OIDC, workload identity or trusted publishing. Use a stored token only when those are unavailable. Scope it narrowly, keep it in the managed secret store and name who rotates it. Never put a secret in Git, a Dockerfile `ARG` or `ENV`, or a log.

## Procedure

1. **Read the current state.** Find the workflows, Dockerfiles, manifests and IaC that own this behavior, and the last green run. Keep the project's tools and pinned versions unless the task is to change them.
2. **Write down the rollback first.** Name the previous digest or version and the command that restores it. Every deployment must be able to roll back within 5 minutes. Database changes stay compatible with the running version: add, backfill, switch reads, then drop in a later release.
3. **Make the smallest change.** Pin what you add: base images by digest, third-party actions by commit SHA, providers and modules by version. Give each workflow job only the permissions it uses.
4. **Check it** with the matching row. If a tool or cluster is missing, report that check as NOT RUN. Do not install shared tools or swap in a weaker check.

| Surface | Command | Pass |
|---|---|---|
| GitHub workflow | `actionlint` | exit 0, then a green run on this commit |
| Dockerfile | `docker buildx build --check .` then `docker buildx build --load -t app:check .` | both exit 0 |
| Image user | `docker image inspect -f '{{.Config.User}}' app:check` | prints a user other than root or 0 |
| Image scan | `trivy image --severity CRITICAL,HIGH --exit-code 1 app:check` | exit 0; a finding blocks the push |
| Kubernetes | `kubectl config current-context`, then `kubectl diff -k <overlay>` | intended cluster; exit 0 or 1 with only intended changes (above 1 is an error) |
| OpenTofu (or `terraform`) | `tofu fmt -check -recursive && tofu validate && tofu plan -out=tfplan` | exit 0; no unexplained destroy or replace |
| npm package | `npm pack --dry-run` | only intended files are listed |

5. **Deliver when authorized.** Build once and promote that digest: staging, smoke test, production approval, production, smoke test. For Kubernetes wait on `kubectl rollout status deployment/<name> --timeout=5m`. If a smoke test fails, roll back first and diagnose second.
6. **Report** the commands run, their results and what was NOT RUN.

**DEVOPS-RELEASE-PROOF-01 (STRICT):** a release claim names the artifact digest, the workflow or builder that made it, the target environment, the smoke-test evidence and the rollback evidence.

A new production service also needs resource limits, probes, a user-facing SLO with alerts, and a runbook.

## References

Read one only when its condition applies.

| Condition | Reference |
|---|---|
| Writing a Dockerfile or Compose file; scanning or signing images | [docker.md](references/docker.md) |
| Reusable workflows, GitOps, canary or blue-green rollout, migrations | [ci-cd-deploy.md](references/ci-cd-deploy.md) |
| CI expense or runs on stacked PRs | [stacked PRs](../dev/references/stacked-prs.md) |
| Writing manifests, Gateway API, scaling, Helm, Argo CD | [kubernetes.md](references/kubernetes.md) |
| State, modules, drift or IaC tool choice | [iac.md](references/iac.md) |
| Publishing a package or image; registry auth | [package-release.md](references/package-release.md) |
| Homebrew Formula or Cask | [homebrew.md](references/homebrew.md) |
| Freeze, or a decision to publish | [release-readiness.md](references/release-readiness.md) |
| A release claim depends on local OS behavior | [cross-platform-release.md](references/cross-platform-release.md) |
| Tauri, AppKit/SwiftUI, WidgetKit, menu-bar apps, embedded runtimes | [native-desktop-acceptance.md](references/native-desktop-acceptance.md) |
| macOS privacy, Gatekeeper, login-item or keychain prompts | [macos-system-approvals.md](references/macos-system-approvals.md) |
| SLO, alerting, incident, runbook or postmortem | [sre-foundations.md](references/sre-foundations.md) |
| Workers, edge functions, Lambda@Edge | [edge-serverless.md](references/edge-serverless.md) |
| GPU scheduling, model registry or serving | [ml-infra.md](references/ml-infra.md) |
| DORA metrics or an internal platform | [platform-engineering.md](references/platform-engineering.md) |
| Giving an agent infrastructure credentials | [agent-infra-safety.md](references/agent-infra-safety.md) |
| Deleting branches, or automating it | [branch-hygiene-rules.md](references/branch-hygiene-rules.md), then [branch-lifecycle.md](references/branch-lifecycle.md) |
| Cleaning local worktrees and branches | [local-gc.md](references/local-gc.md) |
| Repository setup, rulesets, merge settings, PR limits | [repo-bootstrap.md](references/repo-bootstrap.md) |
| Policy for agent-written PRs; superseded PRs | [agent-pr-intake.md](references/agent-pr-intake.md) |
