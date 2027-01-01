import "dotenv/config";
import { createDurableQueue } from "../lib/durable-queue.js";
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required.");
  process.exitCode = 1;
} else {
  const queue = createDurableQueue(process.env.DATABASE_URL);
  try { console.log(`Removed ${await queue.prune(7)} expired job records.`); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
  finally { await queue.close(); }
}
