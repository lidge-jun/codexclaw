# CI/CD & Deploy — Pipeline & Delivery Patterns

Last reviewed: 2026-12-26
Applies to: GitHub Actions, Argo CD 3.x, Argo Rollouts 1.x, Flagger
When to read: Deploy pipeline setup or modification
Package publishing and registry auth: package-release.md

---

## §0 Pipeline order and strategy

Order: lint, typecheck, test, build image, scan, push, deploy staging, smoke, promote, deploy production, smoke.

| Strategy | Use when |
|---|---|
| Rolling update (Deployment) | Stateless and low risk |
| Blue-green | You need an instant switch back and both versions work with the same schema |
| Canary | You can split traffic and have a metric that decides promotion |
| Feature flag | You need to release per user or segment |

Rules (STRICT):

- Promote by digest. Never deploy a mutable tag.
- Every deployment can roll back within 5 minutes.
- Notify the on-call channel after a rollback.
- Store CI secrets in the CI or cloud secret store. Sync them into Kubernetes with External Secrets Operator. Rotate stored tokens every 90 days and at once after an incident.

## §1 GHA Reusable Workflow Templates

### Called Workflow (Template)

```yaml
# .github/workflows/build-test.yml (subdirectories are not supported)
name: Build & Test
on:
  workflow_call:
    inputs:
      service_name:
        required: true
        type: string
      dockerfile:
        required: false
        type: string
        default: Dockerfile
    outputs:
      image_digest:
        value: ${{ jobs.build.outputs.digest }}

jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write
    outputs:
      digest: ${{ steps.push.outputs.digest }}
    steps:
      - uses: actions/checkout@v7
      - uses: docker/setup-buildx-action@v4
      - uses: docker/login-action@v4
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v7
        id: push
        with:
          push: true
          file: ${{ inputs.dockerfile }}
          tags: ghcr.io/${{ github.repository }}/${{ inputs.service_name }}:${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max
```

### Caller Workflow

```yaml
# .github/workflows/ci.yml
name: CI
on:
  push:
    branches: [main]

jobs:
  build:
    permissions:
      contents: read
      packages: write
    uses: ./.github/workflows/build-test.yml
    with:
      service_name: payments

  deploy-staging:
    needs: build
    uses: ./.github/workflows/deploy-gitops.yml
    with:
      environment: staging
      image_digest: ${{ needs.build.outputs.image_digest }}
    secrets: inherit
```

### Rules

| Rule | Detail |
|------|--------|
| Nesting | Max 10 levels, counting the top caller |
| Permissions | A called workflow can keep or reduce the caller's token permissions, never raise them. Grant what it needs in the calling job |
| Secrets | `secrets: inherit` or explicit pass; never hardcode |
| Pinning | From another repository, pin to a commit SHA: `org/repo/.github/workflows/build.yml@<40-character SHA>`. A tag or branch also works but can move |
| Action versions | The examples show majors for reading. Pin third-party actions to a commit SHA |

---

## §2 GitOps Architecture

### Actions = CI, ArgoCD = CD

```
Developer → PR → CI (lint/test/build/scan/push) → merge
  → CI updates deploy repo (image digest) → ArgoCD detects → sync to cluster
```

| Pattern | When |
|---------|------|
| Single repo | Small team, 1-3 services |
| App + Deploy repo | Larger teams, separation of CI and deploy config |

### Digest-Based Promotion

```bash
# CI updates deploy repo kustomization.yaml
yq -i '.images[0].digest = "sha256:abc123..."' overlays/prod/kustomization.yaml
git commit -m "promote payments to sha256:abc123"
git push
# ArgoCD auto-syncs
```

| Banned | Fix |
|--------|-----|
| `image: app:v2.1` (tags can move) | `image: app@sha256:abc123...` (immutable digest) |
| CI runs `kubectl apply` | ArgoCD reconciles from Git |

### Environment Protection

Set `environment: production` on the deploy job. Configure the protection rules in
the repository settings or the API, because workflow YAML cannot set them:

- required reviewers: up to six users or teams, and one approval is enough;
- prevent self-review: on;
- limit deployment branches to the release branch.

Required reviewers need a public repository or GitHub Enterprise.

---

## §3 Progressive Delivery

### Argo Rollouts — Canary

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: payments
spec:
  replicas: 10
  strategy:
    canary:
      steps:
        - setWeight: 10
        - pause: { duration: 5m }
        - setWeight: 30
        - pause: { duration: 5m }
        - setWeight: 60
        - pause: { duration: 5m }
      canaryService: payments-canary
      stableService: payments-stable
      analysis:
        templates:
          - templateName: success-rate
        startingStep: 2
```

### Argo Rollouts — Blue-Green

```yaml
spec:
  strategy:
    blueGreen:
      activeService: payments-active
      previewService: payments-preview
      autoPromotionEnabled: false
      prePromotionAnalysis:
        templates:
          - templateName: smoke-test
```

### Flagger

```yaml
apiVersion: flagger.app/v1beta1
kind: Canary
metadata:
  name: payments
spec:
  targetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: payments
  service:
    port: 8080
  analysis:
    interval: 1m
    threshold: 5
    maxWeight: 50
    stepWeight: 10
    metrics:
      - name: request-success-rate
        thresholdRange: { min: 99 }
      - name: request-duration
        thresholdRange: { max: 500 }
```

### Selection Guide

| Tool | Best For | Granularity |
|------|----------|-------------|
| Argo Rollouts | K8s-native canary/blue-green, manual or metric-driven | Traffic weight steps |
| Flagger | Fully automated analysis + promote/rollback | Metric-driven auto |
| Feature flags | Code-level, user-segment targeting | Per-user/segment |

---

## §4 Rollback & DB Migration

### Expand-Contract Pattern

```
Phase 1: Add new column (nullable) → deploy code that writes both
Phase 2: Backfill old data → verify
Phase 3: Deploy code that reads new column only
Phase 4: Drop old column
```

| Rule | Detail |
|------|--------|
| Forward-only | Fix a bad migration with a new one; use expand-contract |
| Backward-compatible | New code must work with old schema during rollout |
| Rollback plan | Document per-service: what to rollback, how, who |
| Time budget | Every deploy rollback-capable within 5 minutes |

---

## §5 Anti-Patterns

| Banned | Why | Fix |
|--------|-----|-----|
| Mutable tag deploy | Can't reproduce; ArgoCD drift | Digest-based promotion |
| `kubectl apply` from CI | No audit trail, manual drift | GitOps (ArgoCD) |
| Manual deployment | Human error, no rollback path | Automated pipeline |
| No prod approval | Unreviewed changes hit users | Environment protection |
| `down()` migrations | Rollback breaks forward-deployed code | Expand-contract |
| Deploy without smoke test | Silent failures | Post-deploy smoke in pipeline |

---

## §6 Verification Evidence Rules

[release-readiness.md](release-readiness.md) holds the publish decision that uses this evidence.

### §6.1 Suite partitioning (`DEVOPS-SUITE-PARTITION-01`, STRICT)

A local run of the whole suite in one process is **not** the CI gate. Run what CI
runs: the general shards plus the exact command of each separate job. Record
each one. Tests that CI keeps apart can fail when they share a process.

If you cannot name the CI job a local command corresponds to, that command is
not a gate.

### §6.2 Baseline versus defect (`DEVOPS-BASELINE-DEFECT-01`, STRICT)

A local red test is a **candidate defect** until all three hold:

1. the identical failure reproduces on the untouched pre-change baseline SHA,
2. no merged unit in the change set touches that code, and
3. CI's matching job is green at the freeze SHA.

Two out of three is not evidence. "It's flaky" and "it's environmental" need the
same proof as every other claim. To fix a genuine flake, use `dev-testing`
`references/ci-pipeline.md` §5.

### §6.3 Instrument stability (`DEVOPS-VERIFY-INSTRUMENT-01`, STRICT)

Do not change runner flags, parallelism, shard layout, timeouts or retry policy
while using them to certify a freeze. Change them against a known-good baseline,
or wait until after the release.

### §6.4 Exact-head evidence (`DEVOPS-EXACT-HEAD-01`, STRICT)

Re-read the PR or branch head immediately before claiming evidence for it. A
push during verification makes the recorded SHA stale. Label stale results as
stale and never merge on them.

### §6.5 Stability counting (`DEVOPS-FLAKE-STABILITY-01`, DEFAULT)

A suite that can flake is stable only after N consecutive greens at **one** head
plus the required CI matrix. Declare N in the readiness report before the first
run. One green run is not enough. `dev-testing` `references/ci-pipeline.md` §5
owns the flake fix.
