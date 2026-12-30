# LLM integration

## Retrieval
Split at document boundaries and retain parent context and source IDs. Test keyword
and semantic recall separately, combine sparse and dense ranks with reciprocal rank
fusion and rerank the shortlist. Apply access filters before returning any context.
Use a server or managed vector index for multiple writers. Check filter support,
index freshness, latency and recall on a fixed set of representative queries.

## Provider and output
Use the installed SDK for simple calls. Consider an orchestration framework for
multi-step tools or an indexing library for retrieval only when it removes real work.
Check the provider catalog for supported model IDs and parameters. Keep IDs in
configuration and rerun evaluations when changing them.

Use native schema output for data and strict function schemas for tools. JSON mode
alone checks syntax. Validate types, ranges and required fields before business use,
handle refusals separately and test malformed or partial responses. Keep versioned
prompt files, record the version, and compare variants on the same cases and metrics.

## Safety and cost
Treat retrieved and user text as data outside system instructions. Restrict tools
and validate authorization independently of model output. Redact sensitive data
before permitted audit logging. Map provider failures to application errors.
Set output limits, user and organization rate limits, timeouts and budget alerts.
Test provider outages and surface degraded results explicitly.
