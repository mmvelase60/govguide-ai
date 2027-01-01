import test from "node:test";
import assert from "node:assert/strict";
import { requestedDocumentStatuses } from "../lib/document-status.js";
import { retrieveEvidence, buildLocalFallbackResponse } from "../lib/retrieval.js";
import { createDocumentStore } from "../lib/document-store.js";

const user = { dept: "Example", lvl: 3, lvlName: "Example" };
const docs = ["cur", "dra", "rev", "sup"].map(st => ({
  id: st, dept: "Example", cls: 1, st, title: "Travel allowance policy",
  ver: "1", cat: "Policy", sum: "Travel allowance", sections: [
    { sec: "Allowance", text: "Travel allowance claims require a receipt." }
  ]
}));

test("ordinary questions exclude unapproved and superseded material", () => {
  const result = retrieveEvidence(user, docs, "What is the travel allowance?");
  assert.deepEqual(result.hits.map(hit => hit.doc.id), ["cur"]);
  assert.deepEqual([...requestedDocumentStatuses("Does prior written approval apply?")], ["cur"]);
});

test("explicit draft and historical questions include labeled sources", () => {
  const draft = retrieveEvidence(user, docs, "What does the draft travel allowance policy say?");
  assert.ok(draft.hits.some(hit => hit.doc.st === "dra"));
  assert.ok(!draft.hits.some(hit => hit.doc.st === "sup"));
  const answer = buildLocalFallbackResponse(user, draft, docs);
  assert.match(answer.answer, /DRAFT ONLY/);
  const historical = retrieveEvidence(user, docs, "What did the old travel allowance policy say?");
  assert.ok(historical.hits.some(hit => hit.doc.st === "sup"));
});

test("a draft-only corpus does not supply a current answer", () => {
  const result = retrieveEvidence(user, docs.filter(doc => doc.st === "dra"), "What is the travel allowance?");
  const answer = buildLocalFallbackResponse(user, result, docs);
  assert.equal(answer.unknown, true);
  assert.deepEqual(answer.sources, []);
});

test("stale review updates are rejected in local storage", async () => {
  let records = [{ id: "one", st: "rev" }];
  const store = createDocumentStore({ loadLocal: () => structuredClone(records), saveLocal: next => { records = next; } });
  const [original] = await store.list();
  await store.update({ ...original, st: "cur" }, original);
  await assert.rejects(store.update({ ...original, st: "dra" }, original), /changed/);
  assert.equal(records[0].st, "cur");
});
