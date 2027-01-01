// Product-quality examples based on the bundled demonstration corpus.
const labour = (question, id, section) => ({ question, expected: [{ id, section }] });
const treasury = (question, id, section) => ({
  question, department: "National Treasury", expected: [{ id, section }]
});
export const evaluationCases = [
  labour("What is the overtime pay rate?", "bcea", "Section 10 — Overtime"),
  labour("How many days of annual leave must an employer grant?", "bcea", "Section 20 — Annual leave"),
  labour("What are ordinary hours of work?", "bcea", "Section 9 — Ordinary hours of work"),
  labour("What makes a dismissal unfair?", "lra", "Section 185–188 — Unfair dismissal"),
  labour("What is the pay for work on Sundays?", "bcea", "Section 16 — Pay for work on Sundays"),
  labour("What grounds are covered by the prohibition of unfair discrimination?", "eea", "Section 6 — Prohibition of unfair discrimination"),
  labour("What are the affirmative action measures?", "eea", "Section 15 — Affirmative action measures"),
  treasury("What are the general responsibilities of accounting officers under the PFMA?", "pfma", "Section 38 — General responsibilities of accounting officers"),
  treasury("When must payments due to creditors be settled?", "tr", "Regulation 8 — Expenditure management"),
  treasury("What does regulation 16A say about supply chain management?", "tr", "Regulation 16A — Supply chain management"),
  { question: "Explain quantum chromodynamics of quasiparticle astrophysics", expected: [] },
  { question: "What is the orbital period of Neptune in years?", expected: [] }
];
