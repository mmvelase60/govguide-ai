import { randomUUID } from "node:crypto";

export function createJobQueue({ concurrency = 2, maxPending = 20, ttlMs = 15 * 60_000, now = Date.now } = {}) {
  const jobs = new Map();
  const waiting = [];
  let active = 0, completed = 0, failed = 0, totalDurationMs = 0;
  function prune() {
    for (const [id, job] of jobs) {
      if (job.finishedAt && now() - job.finishedAt >= ttlMs) jobs.delete(id);
    }
  }
  function pump() {
    while (active < concurrency && waiting.length) {
      const job = waiting.shift();
      active++;
      job.state = "running";
      job.startedAt = now();
      Promise.resolve().then(job.task).then(result => {
        job.result = result;
        job.state = "completed";
        completed++;
      }, () => {
        job.state = "failed";
        job.error = "Document processing failed. Check the file and try again.";
        failed++;
      }).finally(() => {
        job.finishedAt = now();
        totalDurationMs += job.finishedAt - job.startedAt;
        delete job.task;
        active--;
        pump();
      });
    }
  }
  return {
    enqueue(ownerId, task) {
      prune();
      if (active + waiting.length >= maxPending) return null;
      const job = { id: randomUUID(), ownerId, task, state: "queued", createdAt: now() };
      jobs.set(job.id, job);
      waiting.push(job);
      pump();
      return job.id;
    },
    get(id, ownerId) {
      prune();
      const job = jobs.get(id);
      if (!job || job.ownerId !== ownerId) return null;
      const { state, result, error, createdAt, startedAt, finishedAt } = job;
      return { id, state, result, error, createdAt, startedAt, finishedAt };
    },
    stats() {
      return { queued: waiting.length, running: active, completed, failed,
        averageProcessingMs: completed + failed ? Math.round(totalDurationMs / (completed + failed)) : 0 };
    }
  };
}
