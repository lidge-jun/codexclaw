# Platform Engineering — DORA Metrics and Guardrails

For a platform change, compare an unchanged consumer and a migrated one. Exercise a rejected configuration and verify the diagnostic names the field and remedy.

## §3 DORA Metrics Use

DORA metrics are diagnostic signals, not universal targets.

| Metric | Use as | Avoid |
|---|---|---|
| Change lead time | Bottleneck detector from commit to production | Forcing every repo to the same target |
| Deployment frequency | Release-flow health signal | Treating more deployments as always better |
| Failed deployment recovery time | Recovery and rollback capability check | Ignoring incident severity/context |
| Change fail rate | Quality and release-risk signal | Blaming individuals for systemic failure |
| Deployment rework rate | Rework/rollback friction signal | Counting without action items |

When applying DORA, name the project type, release cadence, risk class, and
operational owner before recommending changes.

## §4 Platform Engineering Guardrails

Good internal platforms create paved roads without hiding ownership.

| Guardrail | Rule |
|---|---|
| Reusable workflows | Provide defaults, but allow explicit project inputs |
| Golden paths | Include build, test, scan, publish, deploy, rollback, and smoke proof |
| Secrets | Prefer OIDC/federation or short-lived tokens; require justification for long-lived secrets |
| Observability | Emit deploy markers, release metadata, and failure artifacts |
| Agent automation | Agents may generate config, but must collect proof and surface human decisions |
| Escape hatches | Document when a project may opt out and what evidence replaces the default |

AI-assisted DevOps amplifies existing system dynamics. Strengthen platform
guardrails, evidence bundles, and rollback paths before increasing automation.

## §5 Provider Route Rows

| Provider/platform | Route | Do not confuse with |
|---|---|---|
| GitHub Actions | OIDC, environments, reusable workflows, GitHub Packages | Registry-native trusted publishing unless the registry supports it |
| GitLab CI/CD | Auto DevOps, review apps, security scanning, environments | GitHub-only workflow syntax |
| Azure DevOps / Azure | Workload identity federation, environments, ACR | Generic registry OIDC |
| AWS | IAM OIDC federation, ECR, deployment roles, IaC state | Long-lived AWS keys in CI |
| Google Cloud | Workload Identity Federation, Artifact Registry, deploy targets | Service account keys by default |
| Cloudflare/Vercel | Edge/serverless deployment, previews, environment bindings | Container/Kubernetes rollout rules |

## §6 SLSA and Security Handoff

`dev-devops` owns collection of release/deploy proof. `dev-security` owns
security policy details.

DevOps proof should record:

- artifact identity and digest/version;
- builder/workflow identity;
- provenance/SBOM/signing status;
- deploy target and rollback path;
- verification commands and artifacts;
- security exceptions and owners.

Read `dev-security/references/supply-chain-sbom.md` for SLSA, SBOM, signing,
dependency audit, and provenance policy instead of duplicating those rules here.
