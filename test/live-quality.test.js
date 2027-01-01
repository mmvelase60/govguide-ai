import test from "node:test";
import assert from "node:assert/strict";
import { DOCS, USERS } from "../data/knowledge.js";
import { retrieveEvidence } from "../lib/retrieval.js";
import { buildGeminiParams } from "../server.js";
import { assessModelOutput } from "../evaluation/live-quality.js";
import { evaluationCases } from "../evaluation/cases.js";

test("live evaluation uses the application prompt and rejects invented citations", () => {
  const example = evaluationCases[0];
  const retrieval = retrieveEvidence(USERS[0], DOCS, example.question, 7);
  const params = buildGeminiParams(USERS[0], DOCS, retrieval, [], example.question);
  assert.ok(params.contents.includes(example.question));
  const expected = example.expected[0];
  const valid = { unknown: false, claims: [{ text: "Example claim", citations: [expected] }] };
  assert.equal(assessModelOutput(example, valid, retrieval.hits).passed, true);
  const invalid = { unknown: false, claims: [{ text: "Example claim", citations: [{ id: "missing", section: "missing" }] }] };
  assert.equal(assessModelOutput(example, invalid, retrieval.hits).passed, false);
});
