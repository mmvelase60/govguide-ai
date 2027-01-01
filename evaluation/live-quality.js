import { createCitedAnswer } from "../server.js";

export function assessModelOutput(example, parsed, hits) {
  const answer = createCitedAnswer(parsed, hits);
  if (!answer) return { passed: false, reason: "Invalid or unsupported citations." };
  const sources = answer.sources || [];
  const abstention = example.expected.length === 0;
  const expectedFound = abstention
    ? answer.unknown && sources.length === 0
    : !answer.unknown && example.expected.every(expected => sources.some(source =>
        source.id === expected.id && source.section === expected.section));
  return { passed: Boolean(expectedFound), expectedFound, unknown: answer.unknown,
    sources: sources.map(({ id, section, version, status }) => ({ id, section, version, status })),
    answer: answer.answer };
}
