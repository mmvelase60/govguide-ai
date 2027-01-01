import "dotenv/config";
import fs from "node:fs";
import { createPostgresStore } from "../lib/postgres-store.js";

if (!process.env.DATABASE_URL) {
  console.error("Set DATABASE_URL before migrating.");
  process.exitCode = 1;
} else {
  const store = createPostgresStore(process.env.DATABASE_URL);
  try {
    const docs = JSON.parse(fs.readFileSync(new URL("../data/uploads.json", import.meta.url), "utf8"));
    const existing = new Set((await store.list()).map(doc => doc.id));
    let count = 0;
    for (const doc of docs) {
      if (existing.has(doc.id)) continue;
      await store.insert(doc);
      existing.add(doc.id);
      count++;
    }
    console.log(`Imported ${count} documents. Existing IDs were skipped.`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally { await store.close(); }
}
