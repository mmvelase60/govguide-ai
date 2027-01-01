import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate as tick } from "node:timers/promises";
import { EventEmitter } from "node:events";
import { createJobQueue } from "../lib/job-queue.js";
import { createRequestMetrics } from "../lib/request-metrics.js";

test("jobs run with bounded concurrency and return results", async () => {
  const queue = createJobQueue({ concurrency: 1, maxPending: 2 });
  let finish;
  const first = queue.enqueue("owner", () => new Promise(resolve => { finish = resolve; }));
  const second = queue.enqueue("owner", async () => "second");
  assert.equal(queue.enqueue("owner", async () => "overflow"), null);
  assert.equal(queue.get(first, "other"), null);
  assert.equal(queue.get(second, "owner").state, "queued");
  await tick();
  finish("first");
  await tick();
  assert.equal(queue.get(first, "owner").result, "first");
  assert.equal(queue.get(second, "owner").result, "second");
  assert.equal(queue.stats().completed, 2);
});

test("failed jobs report failure and expire", async () => {
  let clock = 100;
  const queue = createJobQueue({ ttlMs: 10, now: () => clock });
  const id = queue.enqueue("owner", async () => { throw new Error("example failure"); });
  await tick();
  assert.equal(queue.get(id, "owner").state, "failed");
  assert.equal(queue.stats().failed, 1);
  clock += 11;
  assert.equal(queue.get(id, "owner"), null);
});

test("request metrics count completed requests and server errors", () => {
  const metrics = createRequestMetrics();
  const response = new EventEmitter();
  response.statusCode = 500;
  let nextCalled = false;
  metrics.middleware({}, response, () => { nextCalled = true; });
  response.emit("finish");
  assert.equal(nextCalled, true);
  assert.equal(metrics.snapshot().requests, 1);
  assert.equal(metrics.snapshot().serverErrors, 1);
});
