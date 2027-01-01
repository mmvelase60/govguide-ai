import test from "node:test";
import assert from "node:assert/strict";
import { reviewDocument } from "../lib/document-review.js";
import { createDocumentStore } from "../lib/document-store.js";

test("review decisions preserve the submitted version and record the decision", () => {
  const original = { id: "example", st: "rev", ver: "1" };
  const reviewed = reviewDocument(original, {
    decision: "approve", reviewer: "Policy owner", reason: "Verified against source",
    now: "2026-01-01T00:00:00.000Z"
  });
  assert.equal(original.st, "rev");
  assert.equal(reviewed.st, "cur");
  assert.equal(reviewed.ver, "1");
  assert.equal(reviewed.reviews[0].reviewer, "Policy owner");
  assert.throws(() => reviewDocument(reviewed, { decision: "approve", reviewer: "A", reason: "B" }));
  assert.throws(() => reviewDocument(original, { decision: "approve", reviewer: "", reason: "B" }));
  assert.equal(reviewDocument(original, { decision: "reject", reviewer: "A", reason: "Revise" }).st, "dra");
});

test("local document store supports document lifecycle", async () => {
  let docs = [];
  const store = createDocumentStore({ loadLocal: () => structuredClone(docs), saveLocal: value => { docs = value; } });
  await store.insert({ id: "example", st: "rev" });
  const [doc] = await store.list();
  await store.update(reviewDocument(doc, { decision: "approve", reviewer: "A", reason: "Verified" }));
  assert.equal((await store.list())[0].st, "cur");
  await store.remove("example");
  assert.deepEqual(await store.list(), []);
  await store.close();
});
