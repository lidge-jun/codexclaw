# Model serving

Use synchronous requests for short classifications, streaming for generated text
and queued jobs for long work. Match runtime and accelerator versions to the
installed stack. Compare a dedicated inference server such as vLLM or SGLang
with an isolated worker on the actual workload.

## Worker lifecycle
Load each model at startup and keep readiness false until weights and accelerator
are usable. Separate liveness from readiness. Route by model version and device.
Move blocking inference off the request loop. Bound memory, queue length, concurrency
and timeouts. Flush a batch at the size or wait limit, whichever comes first.
On SSE disconnect cancel pending work and release inference resources.
Exercise overload, disconnect, initialization failure and recovery.

## Benchmark and release
Compare precision and quantization settings against a baseline with fixed inputs.
Measure quality, memory, throughput, time to first token and p50/p95/p99 latency.
Test continuous batching, KV cache sizing and speculative decoding independently.

Keep the previous model available. Shadow traffic only when permitted. Deploy
alongside the baseline, route a small canary by version and compare errors, quality
and latency against agreed limits over a representative sample. Increase traffic
in steps only after passing. On regression route back to the previous model and
verify recovery. Record versions and redacted metrics for reproducibility.
