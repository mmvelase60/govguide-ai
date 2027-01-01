import { openStore } from "./store.js";

const store = openStore();
try {
  const pending = (await store.list()).filter(doc => doc.st === "rev")
    .sort((a, b) => (a.ingestedAt || "").localeCompare(b.ingestedAt || ""));
  if (process.argv.includes("--json")) {
    console.log(JSON.stringify(pending.map(({ id, title, ver, owner, dept, ingestedAt }) =>
      ({ id, title, ver, owner, dept, ingestedAt })), null, 2));
  } else if (!pending.length) {
    console.log("No uploaded documents are awaiting review.");
  } else {
    for (const doc of pending) {
      console.log(`${doc.id} | ${doc.title} | v${doc.ver} | ${doc.dept} | ${doc.owner}`);
    }
    console.log(`${pending.length} document(s) awaiting review.`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally { await store.close(); }
