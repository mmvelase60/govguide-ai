import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import fs from "node:fs";

export function createDurableQueue(connectionString, { maxAttempts = 3 } = {}) {
  const pool = new Pool({ connectionString });
  let ready;
  function initialize() {
    ready ||= pool.query(fs.readFileSync(new URL("../db/jobs.sql", import.meta.url), "utf8").replace(/^\uFEFF/, ""))
      .catch(error => { ready = undefined; throw error; });
    return ready;
  }
  async function claim() {
    await initialize();
    await pool.query(`UPDATE govguide_jobs SET state='failed', payload=NULL, finished_at=now(),
      lease_token=NULL, lease_until=NULL WHERE state='running' AND lease_until < now() AND attempts >= $1`, [maxAttempts]);
    const token = randomUUID();
    const result = await pool.query(`WITH next_job AS (
      SELECT id FROM govguide_jobs
      WHERE (state='queued' AND available_at <= now())
         OR (state='running' AND lease_until < now() AND attempts < $2)
      ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1
    ) UPDATE govguide_jobs j SET state='running', attempts=j.attempts+1, started_at=now(),
      lease_until=now()+interval '120 seconds', lease_token=$1
      FROM next_job WHERE j.id=next_job.id RETURNING j.id,j.payload,j.attempts`, [token, maxAttempts]);
    return result.rows[0] ? { ...result.rows[0], token } : null;
  }
  async function runOne(handler) {
    const job = await claim();
    if (!job) return false;
    const heartbeat = setInterval(() => {
      pool.query("UPDATE govguide_jobs SET lease_until=now()+interval '120 seconds' WHERE id=$1 AND lease_token=$2",
        [job.id, job.token]).catch(() => {});
    }, 30_000);
    heartbeat.unref();
    try {
      const result = await handler(job.id, job.payload);
      await pool.query(`UPDATE govguide_jobs SET state='completed', result=$3::jsonb, payload=NULL,
        finished_at=now(), lease_token=NULL, lease_until=NULL WHERE id=$1 AND lease_token=$2`,
        [job.id, job.token, JSON.stringify(result)]);
    } catch {
      const final = job.attempts >= maxAttempts;
      await pool.query(`UPDATE govguide_jobs SET state=$3, payload=CASE WHEN $4 THEN NULL ELSE payload END,
        finished_at=CASE WHEN $4 THEN now() ELSE NULL END,
        available_at=now()+interval '10 seconds' * attempts, lease_token=NULL, lease_until=NULL
        WHERE id=$1 AND lease_token=$2`, [job.id, job.token, final ? "failed" : "queued", final]);
    } finally { clearInterval(heartbeat); }
    return true;
  }
  return {
    initialize, runOne,
    async heartbeat(id) {
      await initialize();
      await pool.query("INSERT INTO govguide_workers (id,last_seen_at) VALUES ($1,now()) ON CONFLICT (id) DO UPDATE SET last_seen_at=now()", [id]);
    },
    async removeWorker(id) { await pool.query("DELETE FROM govguide_workers WHERE id=$1", [id]); },
    async activeWorkers() {
      await initialize();
      const result = await pool.query("SELECT count(*)::int AS count FROM govguide_workers WHERE last_seen_at > now() - interval '90 seconds'");
      return result.rows[0].count;
    },
    async enqueue(ownerId, payload) {
      await initialize();
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock(73419201)");
        const count = await client.query("SELECT count(*)::int AS count FROM govguide_jobs WHERE state IN ('queued','running')");
        if (count.rows[0].count >= 100) { await client.query("ROLLBACK"); return null; }
        const id = randomUUID();
        await client.query("INSERT INTO govguide_jobs (id,owner_id,state,payload) VALUES ($1,$2,'queued',$3::jsonb)",
          [id, String(ownerId), JSON.stringify(payload)]);
        await client.query("COMMIT");
        return id;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally { client.release(); }
    },
    async get(id, ownerId) {
      await initialize();
      const result = await pool.query(`SELECT id,state,result,created_at,started_at,finished_at
        FROM govguide_jobs WHERE id=$1 AND owner_id=$2`, [id, String(ownerId)]);
      const row = result.rows[0];
      if (!row) return null;
      return { id: row.id, state: row.state, result: row.result,
        error: row.state === "failed" ? "Document processing failed. Check the file and try again." : undefined,
        createdAt: row.created_at, startedAt: row.started_at, finishedAt: row.finished_at };
    },
    async stats() {
      await initialize();
      const result = await pool.query(`SELECT state,count(*)::int AS count FROM govguide_jobs GROUP BY state`);
      const counts = { queued: 0, running: 0, completed: 0, failed: 0 };
      for (const row of result.rows) counts[row.state] = row.count;
      const duration = await pool.query(`SELECT coalesce(round(avg(extract(epoch FROM (finished_at-started_at))*1000)),0)::int AS ms
        FROM govguide_jobs WHERE state IN ('completed','failed')`);
      return { ...counts, activeWorkers: await this.activeWorkers(), averageProcessingMs: duration.rows[0].ms };
    },
    async prune(days = 7) {
      await initialize();
      const result = await pool.query(`DELETE FROM govguide_jobs WHERE state IN ('completed','failed')
        AND finished_at < now() - ($1::int * interval '1 day')`, [days]);
      return result.rowCount;
    },
    async close() { await pool.end(); }
  };
}

export function startQueueWorker(queue, handler, { pollMs = 1500 } = {}) {
  let stopped = false, timer, running;
  const workerId = randomUUID();
  const pulse = () => queue.heartbeat(workerId).catch(error => console.error("Worker heartbeat failed:", error.message));
  pulse();
  const heartbeat = setInterval(pulse, 15000);
  heartbeat.unref();
  async function poll() {
    if (stopped) return;
    running = (async () => {
      try {
        while (!stopped && await queue.runOne(handler)) {}
      } catch (error) {
        console.error("Document worker could not process queue:", error.message);
      }
    })();
    await running;
    if (!stopped) timer = setTimeout(poll, pollMs);
  }
  timer = setTimeout(poll, 0);
  return async () => {
    stopped = true; clearTimeout(timer); clearInterval(heartbeat); await running;
    await queue.removeWorker(workerId).catch(() => {});
  };
}
