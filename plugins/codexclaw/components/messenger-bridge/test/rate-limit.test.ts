import { test } from "node:test";
import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { CircuitBreaker, parseDiscordRateLimit, parseTelegramRateLimit, rateLimitSleep } from "../src/rate-limit.ts";

test("Telegram and Discord retry intervals are converted to milliseconds", () => {
  assert.equal(parseTelegramRateLimit({ error_code: 429, parameters: { retry_after: 5 } })?.retryAfterMs, 5000);
  assert.equal(parseTelegramRateLimit({ error_code: 429 })?.retryAfterMs, 1000);
  assert.equal(parseTelegramRateLimit({ error_code: 400 }), null);
  assert.equal(parseTelegramRateLimit({}), null);
  assert.equal(parseDiscordRateLimit(429, new Headers({ "retry-after": "3" }))?.retryAfterMs, 3000);
  const exhausted = new Headers({ "x-ratelimit-remaining": "0", "x-ratelimit-reset-after": "2" });
  assert.equal(parseDiscordRateLimit(200, exhausted)?.retryAfterMs, 2000);
  assert.equal(parseDiscordRateLimit(200, new Headers()), null);
});

test("only consecutive failures trip the circuit and a successful probe closes it", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1000 });
  const cb = new CircuitBreaker({ threshold: 3, cooldownMs: 50 });
  assert.equal(cb.state(), "closed");
  assert.equal(cb.isOpen(), false);
  cb.recordFailure();
  cb.recordFailure();
  cb.recordSuccess();
  cb.recordFailure();
  cb.recordFailure();
  assert.equal(cb.state(), "closed");
  cb.recordFailure();
  assert.equal(cb.state(), "open");
  assert.equal(cb.isOpen(), true);
  t.mock.timers.tick(49);
  assert.equal(cb.state(), "open");
  t.mock.timers.tick(1);
  assert.equal(cb.state(), "half-open");
  cb.recordSuccess();
  assert.equal(cb.state(), "closed");
});

test("rate limit waits last for the requested delay and always release abort listeners", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const ac = new AbortController();
  let finished = 0;
  for (let i = 0; i < 20; i++) {
    const wait = rateLimitSleep(50, ac.signal).then(() => { finished++; });
    t.mock.timers.tick(49);
    await Promise.resolve();
    assert.equal(finished, i);
    t.mock.timers.tick(1);
    await wait;
  }
  assert.equal(getEventListeners(ac.signal, "abort").length, 0);
  const pending = rateLimitSleep(10_000, ac.signal);
  ac.abort();
  await assert.rejects(pending, /aborted/i);
  assert.equal(getEventListeners(ac.signal, "abort").length, 0);
});
