import { runEvaluation } from "../evaluation/run.js";

const base = (process.env.GOVGUIDE_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const production = process.argv.includes("--production");
let failures = 0;
function check(name, passed) {
  console.log(`${passed ? "PASS" : "FAIL"} ${name}`);
  if (!passed) failures++;
}
async function probe(path) {
  try {
    const response = await fetch(base + path, { signal: AbortSignal.timeout(10000) });
    return { ok: response.ok, body: await response.json() };
  } catch { return { ok: false, body: {} }; }
}
const live = await probe("/api/live");
check("Web process is live", live.ok && live.body.alive === true);
const ready = await probe("/api/ready");
check("Storage and worker readiness", ready.ok && ready.body.ready === true);
if (production) check("PostgreSQL storage selected", ready.body.storage === "postgres");
const results = runEvaluation();
check("Local citation and abstention evaluations", results.every(result => result.passed));
console.log(`${results.filter(result => result.passed).length}/${results.length} evaluation cases passed.`);
console.log("Institutional sign-off and live model evaluation remain separate acceptance activities.");
if (failures) process.exitCode = 1;
