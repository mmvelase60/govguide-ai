import "dotenv/config";
import { createDurableQueue } from "../lib/durable-queue.js";
import { createPostgresStore } from "../lib/postgres-store.js";

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is required.");
  process.exitCode = 1;
} else {
  const queue = createDurableQueue(process.env.DATABASE_URL);
  const documents = createPostgresStore(process.env.DATABASE_URL);
  try {
    await queue.initialize();
    await documents.list();
    console.log("Database tables are ready.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally { await Promise.all([queue.close(), documents.close()]); }
}
