---
name: cxc-dev-backend
description: "APIs, servers, queues and transactional databases. REST, GraphQL, caching, 백엔드, 마이그레이션, 쿼리 최적화."
metadata:
  last-verified: "2026-12-26"
  short-description: "Build and change APIs, services, jobs and application databases."
  keywords: ["API", "REST", "endpoint", "middleware", "database", "ORM", "cache", "queue", "error handling"]
---

# Change a backend

Apply [dev](../dev/SKILL.md). Route analytics to [dev-data](../dev-data/SKILL.md), rollout to `dev-devops`, new trust boundaries to [dev-security](../dev-security/SKILL.md). Small fixes use 1, 3 and 6.

## 1. Read the existing contract

```sh
git ls-files | grep -E '(package\.json|pyproject\.toml|go\.mod|Cargo\.toml|openapi[^/]*|schema\.prisma)$'
```

Trace a neighboring route to its query, error handler and test. Reuse its framework and response shape.

## 2. Write the contract first

Specify method, path, caller, inputs, success body, error codes and retry safety. Prefer optional additions. Renames, type or status changes and new required inputs need a migration.

## 3. Implement

- Parse untrusted input once, where it enters. Inner code trusts the parsed type and still enforces
  business rules.
- Check permission on the specific record. Put the owner or tenant ID in the query condition.
- Bind every SQL value. Choose dynamic table, column and sort names from a fixed list.
- Give lists a maximum page size and a sort order that ends in a unique column.
- Let a database constraint enforce uniqueness and map its violation to 409. A lookup before the
  insert loses to a concurrent request.
- For a create that clients may retry, store the idempotency key under a unique constraint in the
  same transaction as the write. Reject the same key with a different body.
- Keep network calls out of transactions. Record follow-up work in the same transaction and let a
  worker send it.
- Set a deadline on every outbound call. Retry only operations that are safe to repeat, with a limit,
  backoff and jitter.
- Map known failures to their status in one place. Log unknown failures with the request ID and
  return a generic 500 without stack traces or SQL.

## 4. Change the schema in compatible steps

Add the new shape, backfill in batches, move readers and writers, and remove the old shape in a later
release. Old and new code must both work against the schema during the rollout. Never edit a migration
that has been applied. Get the user's approval before dropping data.

On a live PostgreSQL table, set `lock_timeout` and build indexes with `CREATE INDEX CONCURRENTLY`,
which cannot run inside a transaction.

## 5. Check the queries

Use `EXPLAIN` at realistic scale. ANALYZE executes writes. Double page size and check query count stays flat.

## 6. Prove it

Start the service and send real requests, for example with `curl -sS -i`. Check the cases that apply.

| Request | Pass |
|---|---|
| Valid input | Documented status and body, and the stored row matches |
| Malformed input | Documented 4xx, and nothing was written |
| No credentials | 401 |
| Another user's record | 403 or 404 as documented, and no data leaks |
| Same retryable write sent twice | One stored effect |
| Two consecutive list pages | No repeated or missing row |
| Dependency down or slow | Documented error within the deadline |

Then run the focused tests and the type check, and apply the migration to an empty database and to one
with existing rows. If the API has an OpenAPI file, compare it with the released version. The command
exits 1 when a change breaks clients.

```sh
npx @oasdiff/oasdiff breaking released.yaml changed.yaml --fail-on ERR
```

Report the commands, their results and every check you did not run.

## References

Open only the matching reference. Skip the table if the procedure suffices.

| When | Read |
|---|---|
| New project, or the stack or protocol is undecided | [Setup](references/core/01-backend-setup.md) |
| Splitting services | [Architecture](references/core/architecture.md) |
| No neighboring endpoint exists to copy | [CRUD API](references/core/crud-api.md) |
| Layers, error mapping, middleware order or response envelope | [Request contracts](references/core/03-request-contracts.md) |
| REST conventions, pagination, GraphQL, gRPC or tRPC | [API design](references/core/api-design.md) |
| Versioning, deprecation or removal | [API lifecycle](references/core/api-lifecycle.md) |
| SSE, WebSocket, queues, timeouts or shutdown | [Connections and queues](references/core/02-connections-queues.md) |
| Calls to other services | [Resilience](references/core/resilience.md) |
| Cache keys, expiry or CDN headers | [Caching](references/core/caching.md) |
| Traces, metrics or logs | [Observability](references/core/observability.md) |
| Probe semantics | [Health checks](references/core/health-checks.md) |
| CPU-heavy or untrusted code | [Process isolation](references/core/process-isolation.md) |
| Node framework or ESM | [Node](references/stacks/node.md) |
| Python async or ORM | [Python](references/stacks/python.md) |
| PostgreSQL or MongoDB tuning | [database](references/stacks/database.md) |
| Inference runtime or batching | [ML serving](references/core/ml-serving.md) |
| Prompts or retrieval | [LLM integration](references/core/llm-integration.md) |
| Push, offline sync or mobile tokens | [Mobile API](references/core/mobile-api.md) |
| OpenAPI and client generation | [API docs](references/api-docs.md) |
| Performance targets, templates, SEO endpoints or release handoff | [Production delivery](references/core/04-production-delivery.md) |
