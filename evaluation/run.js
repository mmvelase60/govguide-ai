import { pathToFileURL } from "node:url";
import { DOCS, USERS } from "../data/knowledge.js";
import { retrieveEvidence, buildLocalFallbackResponse } from "../lib/retrieval.js";
import { requestedDocumentStatuses } from "../lib/document-status.js";
import { evaluationCases } from "./cases.js";

export function evaluateCase(example, user, docs) {
  const retrieval = retrieveEvidence(user, docs, example.question);
  const answer = buildLocalFallbackResponse(user, retrieval, docs);
  const citations = answer.sources || [];
  const expectedFound = example.expected.length === 0
    ? answer.unknown && citations.length === 0
    : !answer.unknown && example.expected.every(expected => citations.some(source =>
      source.id === expected.id && source.section === expected.section));
  const citationsMatchEvidence = citations.every(source => retrieval.hits.some(hit =>
    hit.doc.id === source.id && hit.sec === source.section && hit.doc.ver === source.version &&
    hit.doc.st === source.status));
  const statuses = requestedDocumentStatuses(example.question);
  const statusesMatch = citations.every(source => statuses.has(source.status));
  const uniqueCitations = new Set(citations.map(source => JSON.stringify([source.id, source.section]))).size === citations.length;
  const firstCitationMatches = example.expected.length === 0 || example.expected.some(expected =>
    citations[0]?.id === expected.id && citations[0]?.section === expected.section);
  return { question: example.question,
    passed: Boolean(expectedFound && citationsMatchEvidence && statusesMatch && uniqueCitations && firstCitationMatches),
    expectedFound: Boolean(expectedFound), citationsMatchEvidence, statusesMatch, uniqueCitations,
    firstCitationMatches, citations: citations.length };
}

export function runEvaluation() {
  return evaluationCases.map(example => {
    const user = example.department ? USERS.find(item => item.dept === example.department) : USERS[0];
    if (!user) throw new Error("Evaluation department has no example user.");
    return evaluateCase(example, user, DOCS);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const results = runEvaluation();
  for (const result of results) {
    console.log(`${result.passed ? "PASS" : "FAIL"} ${result.question}`);
    if (!result.passed) console.log(JSON.stringify(result));
  }
  console.log(`${results.filter(result => result.passed).length}/${results.length} cases passed`);
  if (results.some(result => !result.passed)) process.exitCode = 1;
}
