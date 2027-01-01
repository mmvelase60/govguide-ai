import { openStore } from "./store.js";
import { reviewDocument } from "../lib/document-review.js";

const [id, decision, reviewer, ...reason] = process.argv.slice(2);
if (!id || !decision || !reviewer || !reason.length) {
  console.error('Usage: npm run review -- DOCUMENT_ID approve|reject "Reviewer name" "Reason"');
  process.exitCode = 1;
} else {
  const store = openStore();
  try {
    const doc = (await store.list()).find(item => item.id === id);
    if (!doc) throw new Error("Uploaded document not found.");
    const updated = reviewDocument(doc, { decision, reviewer, reason: reason.join(" ") });
    await store.update(updated, doc);
    console.log(`${id}: ${updated.st}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  } finally { await store.close(); }
}
