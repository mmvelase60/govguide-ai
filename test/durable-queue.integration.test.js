import test from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import { createDurableQueue } from "../lib/durable-queue.js";

// Use a dedicated, empty test database. Claiming jobs consumes queued work.
test("PostgreSQL queue persists and completes a job", {
  skip: !process.env.TEST_DATABASE_URL
}, async () => {
  const queue = createDurableQueue(process.env.TEST_DATABASE_URL);
  const pool = new Pool({ connectionString: process.env.TEST_DATABASE_URL });
  const owner = randomUUID();
  let id;
  try {
    id = await queue.enqueue(owner, { example: "test" });
    assert.equal((await queue.get(id, owner)).state, "queued");
    assert.equal(await queue.runOne(async (jobId, payload) => ({ jobId, ...payload })), true);
    const result = await queue.get(id, owner);
    assert.equal(result.state, "completed");
    assert.equal(result.result.example, "test");
  } finally {
    if (id) await pool.query("DELETE FROM govguide_jobs WHERE id=$1 AND owner_id=$2", [id, owner]);
    await Promise.all([queue.close(), pool.end()]);
  }
});
