import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createCircuitBreaker,
  formatError,
  parseRetryAfter,
  readErrorDetail,
} from "./archive-backoff";

test("formatError includes nested cause codes and messages", () => {
  const cause = Object.assign(new Error("getaddrinfo ENOTFOUND arctic-shift.photon-reddit.com"), {
    code: "ENOTFOUND",
  });
  const err = new TypeError("fetch failed", { cause });
  assert.equal(
    formatError(err),
    "TypeError: fetch failed <- ENOTFOUND: getaddrinfo ENOTFOUND arctic-shift.photon-reddit.com",
  );
});

test("formatError unwraps empty AggregateError causes", () => {
  const inner = Object.assign(new Error("connect ECONNREFUSED 127.0.0.1:443"), {
    code: "ECONNREFUSED",
  });
  const agg = new AggregateError([inner], "");
  const err = new TypeError("fetch failed", { cause: agg });
  assert.equal(
    formatError(err),
    "TypeError: fetch failed <- ECONNREFUSED: connect ECONNREFUSED 127.0.0.1:443",
  );
});

test("formatError handles TimeoutError DOMException and non-errors", () => {
  const timeout = new DOMException("The operation was aborted due to timeout", "TimeoutError");
  assert.equal(formatError(timeout), "TimeoutError: The operation was aborted due to timeout");
  assert.equal(formatError(null), "error");
  assert.equal(formatError("  plain\nerror  "), "plain error");
});

test("parseRetryAfter parses delta-seconds and HTTP-dates", () => {
  const now = Date.parse("2026-12-28T00:00:00Z");
  assert.equal(parseRetryAfter("45", now), 45_000);
  assert.equal(parseRetryAfter("Mon, 28 Dec 2026 00:02:00 GMT", now), 120_000);
  assert.equal(parseRetryAfter("Mon, 28 Dec 2025 00:00:00 GMT", now), 0);
  assert.equal(parseRetryAfter("not-a-date", now), null);
  assert.equal(parseRetryAfter(null, now), null);
});

test("readErrorDetail extracts JSON error, HTML title, or plain text", async () => {
  const jsonRes = new Response(JSON.stringify({ error: "Timeout. Maybe slow down a bit" }), {
    status: 422,
  });
  assert.equal(await readErrorDetail(jsonRes), "Timeout. Maybe slow down a bit");

  const htmlRes = new Response(
    "<!DOCTYPE html><html><head><title>arctic-shift.photon-reddit.com | 530: Origin DNS error</title></head><body>down</body></html>",
    { status: 530 },
  );
  assert.equal(
    await readErrorDetail(htmlRes),
    "arctic-shift.photon-reddit.com | 530: Origin DNS error",
  );

  const emptyRes = new Response("", { status: 503, statusText: "Service Unavailable" });
  assert.equal(await readErrorDetail(emptyRes), "Service Unavailable");
});

test("circuit breaker backs off exponentially, allows one probe, and resets on recovery", () => {
  let time = 1_000_000;
  const breaker = createCircuitBreaker({
    threshold: 2,
    baseMs: 30_000,
    maxMs: 120_000,
    now: () => time,
  });

  // First failure does not open the circuit
  assert.deepEqual(breaker.acquire(), { allowed: true, probe: false });
  assert.deepEqual(breaker.recordFailure(), { failures: 1, backoffMs: 0 });
  assert.equal(breaker.needsProbe(), false);

  // Second failure opens for 30s
  assert.deepEqual(breaker.recordFailure(), { failures: 2, backoffMs: 30_000 });
  assert.equal(breaker.needsProbe(), true);
  assert.deepEqual(breaker.acquire(), { allowed: false, retryAfterMs: 30_000 });

  // After 30s, exactly one probe is allowed while concurrent calls are blocked
  time += 30_000;
  assert.deepEqual(breaker.acquire(), { allowed: true, probe: true });
  assert.equal(breaker.acquire().allowed, false);

  // Failed probe doubles backoff to 60s
  assert.deepEqual(breaker.recordFailure(), { failures: 3, backoffMs: 60_000 });
  assert.deepEqual(breaker.acquire(), { allowed: false, retryAfterMs: 60_000 });

  // Failed probe again caps at 120s
  time += 60_000;
  assert.deepEqual(breaker.acquire(), { allowed: true, probe: true });
  assert.deepEqual(breaker.recordFailure(), { failures: 4, backoffMs: 120_000 });

  // Successful probe resets state and reports recovery
  time += 120_000;
  assert.deepEqual(breaker.acquire(), { allowed: true, probe: true });
  assert.deepEqual(breaker.recordSuccess(), { recovered: true, previousFailures: 4 });
  assert.equal(breaker.needsProbe(), false);
  assert.deepEqual(breaker.acquire(), { allowed: true, probe: false });
});

test("circuit breaker opens immediately on rate-limit with Retry-After", () => {
  let time = 500_000;
  const breaker = createCircuitBreaker({
    threshold: 2,
    baseMs: 30_000,
    maxMs: 900_000,
    now: () => time,
  });

  assert.deepEqual(breaker.recordFailure({ immediate: true, retryAfterMs: 90_000 }), {
    failures: 1,
    backoffMs: 90_000,
  });
  assert.deepEqual(breaker.acquire(), { allowed: false, retryAfterMs: 90_000 });

  time += 90_000;
  assert.deepEqual(breaker.acquire(), { allowed: true, probe: true });
  breaker.releaseProbe();
  assert.deepEqual(breaker.acquire(), { allowed: true, probe: true });
});
