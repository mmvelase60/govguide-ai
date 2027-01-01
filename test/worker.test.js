import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate as tick } from "node:timers/promises";
import { startQueueWorker } from "../lib/durable-queue.js";

test("worker registers and removes its heartbeat on shutdown", async () => {
  let registered, removed, polls = 0;
  const queue = {
    async heartbeat(id) { registered = id; },
    async removeWorker(id) { removed = id; },
    async runOne() { polls++; return false; }
  };
  const stop = startQueueWorker(queue, async () => {}, { pollMs: 10000 });
  await new Promise(resolve => setTimeout(resolve, 30));
  await tick();
  await stop();
  assert.ok(registered);
  assert.equal(removed, registered);
  assert.ok(polls >= 1);
});
