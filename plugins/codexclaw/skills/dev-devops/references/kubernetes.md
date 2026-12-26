# Kubernetes — Deployment & Orchestration Patterns

Last reviewed: 2026-12-26
Applies to: supported Kubernetes releases (1.35 to 1.38 on this date), Gateway API v1.5+
When to read: K8s deployment tasks

---

## §1 Gateway API

Use Gateway API for new routing. Ingress is still GA but gets no new features. Check
what the cluster serves with `kubectl api-resources --api-group=gateway.networking.k8s.io`.
TCPRoute and UDPRoute are GA from v1.6, HTTPRoute retries from v1.7.

### Role Separation

| Role | Owns | Resources |
|------|------|-----------|
| Platform team | Cluster-wide infra | `GatewayClass`, `Gateway` |
| App team | Per-service routing | `HTTPRoute`, `ReferenceGrant` |

### GatewayClass + Gateway

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: GatewayClass
metadata:
  name: cloud-lb
spec:
  controllerName: example.com/gateway-controller
---
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: shared-gateway
  namespace: infra
spec:
  gatewayClassName: cloud-lb
  listeners:
    - name: https
      protocol: HTTPS
      port: 443
      tls:
        mode: Terminate
        certificateRefs:
          - name: wildcard-cert
      allowedRoutes:            # the default accepts routes from this namespace only
        namespaces:
          from: Selector
          selector:
            matchLabels: { shared-gateway: "true" }
```

### HTTPRoute

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: payments-route
  namespace: payments
spec:
  parentRefs:
    - name: shared-gateway
      namespace: infra
  hostnames: ["payments.example.com"]
  rules:
    - matches:
        - path: { type: PathPrefix, value: /api }
      backendRefs:
        - name: payments-svc
          port: 8080
    - matches:
        - path: { type: PathPrefix, value: /webhooks }
      backendRefs:
        - name: webhooks-svc
          port: 8081
```

### ReferenceGrant (Cross-Namespace)

Needed when a route points at a Service, or a Gateway at a Secret, in another
namespace. It lives in the target namespace. Attaching a route to a Gateway in
another namespace uses `allowedRoutes` instead. Before v1.5 use `v1beta1`.

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: ReferenceGrant
metadata:
  name: allow-infra-gateway
  namespace: payments
spec:
  from:
    - group: gateway.networking.k8s.io
      kind: HTTPRoute
      namespace: infra
  to:
    - group: ""
      kind: Service
```

### Ingress → Gateway API Migration Checklist

- [ ] Replace `Ingress` resources with `HTTPRoute`
- [ ] Move annotations to structured fields (path types, header matches)
- [ ] Set up `GatewayClass` + `Gateway` (platform team)
- [ ] Label route namespaces for `allowedRoutes`; add `ReferenceGrant` for cross-namespace backends
- [ ] Verify TLS termination on Gateway listener
- [ ] Run `kubectl describe httproute <name>`; `Accepted` and `ResolvedRefs` are both True

---

## §2 Kustomize Patterns

### Directory Structure

```
apps/
  payments/
    base/
      deployment.yaml
      service.yaml
      httproute.yaml
      kustomization.yaml
    overlays/
      dev/
        kustomization.yaml
        replicas-patch.yaml
      staging/
        kustomization.yaml
      prod/
        kustomization.yaml
        resource-patch.yaml
platform/
  gateway/
    gatewayclass.yaml
    gateway.yaml
    kustomization.yaml
```

### Base kustomization.yaml

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - deployment.yaml
  - service.yaml
  - httproute.yaml
labels:
  - includeSelectors: true
    pairs:
      app: payments
```

### Overlay Example (prod)

```yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - ../../base
patches:
  - path: resource-patch.yaml
images:
  - name: payments
    digest: sha256:abc123...
configMapGenerator:
  - name: payments-config
    literals:
      - LOG_LEVEL=warn
      - ENVIRONMENT=production
```

### Validation

```bash
# Preview rendered manifests
kubectl kustomize overlays/prod

# Dry-run against cluster
kubectl kustomize overlays/prod | kubectl apply --dry-run=server -f -
```

---

## §3 Resource Management

### Requests and Limits Guidelines

| Resource | Request | Limit | Rationale |
|----------|---------|-------|-----------|
| CPU | 100m–500m | 2×–4× request | Allow burst; requests guarantee scheduling |
| Memory | Measured P95 usage | ≈ request (tight) | OOM-kill on exceed; keep close to request |

### HPA Configuration

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: payments-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: payments
  minReplicas: 2
  maxReplicas: 20
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: { type: Utilization, averageUtilization: 70 }
    - type: Pods
      pods:
        metric: { name: http_requests_per_second }
        target: { type: AverageValue, averageValue: "100" }
```

### VPA Modes

| Mode | Behavior | Use When |
|------|----------|----------|
| Off | Recommendations only | Alongside HPA (don't combine on same metric) |
| Initial | Set on pod creation | New services without usage data |
| Recreate | Evicts pods to apply new requests | Restarts are acceptable; no HPA on the same metric |
| InPlaceOrRecreate | Resizes in place, evicts if it cannot | The cluster supports in-place pod resize; no HPA on the same metric |

`Auto` is deprecated and currently behaves like `Recreate`. `InPlace` never evicts and needs a VPA feature gate.

### PDB

```yaml
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: payments-pdb
spec:
  minAvailable: "50%"
  selector:
    matchLabels:
      app: payments
```

---

## §4 Helm Patterns

### Values Separation

```bash
helm install payments ./chart \
  -f values.yaml \
  -f values-prod.yaml \
  --set image.digest=sha256:abc123
```

| Rule | Detail |
|------|--------|
| Version | Chart version follows SemVer |
| Validation | `helm template --debug \| kubectl apply --dry-run=client -f -` |
| Environment | `values-dev.yaml`, `values-staging.yaml`, `values-prod.yaml` |

### Helm vs Kustomize Decision

| Factor | Helm | Kustomize |
|--------|------|-----------|
| Templating | Rich (`{{ .Values }}`, conditionals, loops) | Patch-based (strategic merge) |
| Sharing | Chart repos, versioned packages | Directory copies |
| Complexity | Higher (template language) | Lower (YAML patches) |
| Best for | Shared charts, complex config | Simple overlays, in-house apps |

---

## §5 ArgoCD GitOps Patterns

### Application CRD

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: payments
  namespace: argocd
spec:
  project: default
  source:
    repoURL: https://github.com/org/deploy.git
    path: apps/payments/overlays/prod
    targetRevision: main
  destination:
    server: https://kubernetes.default.svc
    namespace: payments
  syncPolicy:
    automated:
      selfHeal: true
      prune: true
    syncOptions:
      - CreateNamespace=true
```

### Sync Waves

```yaml
metadata:
  annotations:
    argocd.argoproj.io/sync-wave: "0"  # namespace, configmaps first
---
metadata:
  annotations:
    argocd.argoproj.io/sync-wave: "1"  # deployments second
```

### ApplicationSet (Multi-Env)

```yaml
apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: payments
spec:
  generators:
    - list:
        elements:
          - env: dev
            cluster: dev-cluster
          - env: prod
            cluster: prod-cluster
  template:
    metadata:
      name: "payments-{{env}}"
    spec:
      project: default
      source:
        repoURL: https://github.com/org/deploy.git
        targetRevision: main
        path: "apps/payments/overlays/{{env}}"
      destination:
        name: "{{cluster}}"     # registered cluster name; use server for a URL
        namespace: payments
```

---

## §6 Anti-Patterns (Detailed)

| Banned | Why | Fix |
|--------|-----|-----|
| `Ingress` (new projects) | Feature-frozen; Gateway API (`HTTPRoute`) is the successor — prefer it for new routing (DEFAULT) | `HTTPRoute` with structured fields |
| No resource limits | Noisy neighbor; OOM kills random pods | Always set requests + limits |
| `image: app:latest` | Irreproducible; ArgoCD can't detect changes | Image digest |
| Single replica (prod) | Zero availability during updates/failures | Minimum 2 replicas + PDB |
| Secrets in ConfigMap | ConfigMaps are plain text | External Secrets Operator into a Secret; a Secret is only base64, so limit RBAC and encrypt etcd |
| `kubectl apply` from CI | No audit trail, no drift detection | GitOps via ArgoCD |
| Manual `kubectl edit` | Drift from desired state | All changes via Git |
