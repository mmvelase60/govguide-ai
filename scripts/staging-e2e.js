import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const config = dotenv.parse(fs.readFileSync(path.join(root, ".staging.env")));
const port = Number(config.STAGING_PORT || 3300);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid staging port.");
const base = "http://127.0.0.1:" + port;
const prefix = ["compose", "--env-file", ".staging.env", "-f", "compose.staging.yml", "-p", "govguide-staging"];
const exec = promisify(execFile);
async function compose(args, input) {
  if (input === undefined) return (await exec("docker", [...prefix, ...args], { cwd: root })).stdout.trim();
  return new Promise((resolve, reject) => {
    const child = spawn("docker", [...prefix, ...args], { cwd: root, stdio: ["pipe", "pipe", "pipe"] });
    let out = "", err = "";
    child.stdout.on("data", chunk => { out += chunk; });
    child.stderr.on("data", chunk => { err += chunk; });
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve(out.trim()) : reject(new Error(err || "Compose command failed.")));
    child.stdin.end(input);
  });
}
let cookie = "", jobId, docId, workerStopped = false;
const marker = "Stagecheck" + randomBytes(5).toString("hex");
async function request(url, options = {}) {
  const headers = new Headers(options.headers);
  if (cookie) headers.set("cookie", cookie);
  const response = await fetch(base + url, { ...options, headers, signal: AbortSignal.timeout(15000) });
  const body = await response.json();
  if (!response.ok) throw new Error(url + " returned " + response.status + ": " + (body.error || "request failed"));
  return { body, response };
}
const json = body => ({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const sql = async text => compose(["exec", "-T", "db", "psql", "-U", "govguide", "-d", "govguide",
  "-v", "ON_ERROR_STOP=1", "-v", "job_id=" + jobId, "-v", "marker=" + marker, "-At"], text);
const pass = message => console.log("PASS " + message);

try {
  const binding = await compose(["port", "web", "3000"]);
  if (!binding.endsWith(":" + port) || !binding.includes("127.0.0.1")) throw new Error("Staging port does not match Compose.");
  const ready = await request("/api/ready");
  if (!ready.body.ready || ready.body.storage !== "postgres") throw new Error("Staging is not ready.");
  pass("Dedicated staging deployment is ready");

  const login = await request("/api/auth/login", json({
    email: "thandi.mokoena@labour.gov.za", employeeNumber: "11204567", password: "govguide"
  }));
  cookie = login.response.headers.getSetCookie()[0]?.split(";")[0] || "";
  if (!cookie) throw new Error("Demo sign-in did not return a session.");
  pass("Demo employee signed in");

  await compose(["stop", "worker"]);
  workerStopped = true;
  const form = new FormData();
  form.append("file", new Blob(["Section 1 — " + marker + " travel allowance\nThe " + marker +
    " travel allowance is R125 per approved trip."], { type: "text/plain" }), "stagecheck.txt");
  form.append("title", marker);
  form.append("ver", "1.0");
  form.append("cat", "Departmental policies");
  const upload = await request("/api/upload?background=1", { method: "POST", body: form });
  jobId = upload.body.jobId;
  if (!jobId) throw new Error("Upload did not create a job.");
  const queued = await request("/api/jobs/" + encodeURIComponent(jobId));
  if (queued.body.state !== "queued") throw new Error("Expected a queued job.");
  pass("Synthetic upload queued while worker is stopped");

  const changed = await sql("UPDATE govguide_jobs SET state='running', attempts=1, started_at=now()-interval '3 minutes', " +
    "lease_until=now()-interval '1 second', lease_token='staging-e2e' WHERE id=:'job_id' AND state='queued' " +
    "AND payload->'metadata'->>'title'=:'marker' RETURNING id;\n");
  if (!changed.includes(jobId)) throw new Error("Could not simulate the expired lease for this test job.");
  await compose(["start", "worker"]);
  workerStopped = false;
  let result;
  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    const job = (await request("/api/jobs/" + encodeURIComponent(jobId))).body;
    if (job.state === "failed") throw new Error("Recovered job failed.");
    if (job.state === "completed") { result = job.result; break; }
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  if (!result?.doc?.id) throw new Error("Job did not recover before the deadline.");
  docId = result.doc.id;
  if (docId !== "up-" + jobId) throw new Error("Unexpected document ID.");
  pass("Worker recovered the simulated expired lease");

  const docs = (await request("/api/docs")).body.docs;
  if (!docs.some(doc => doc.id === docId && doc.st === "rev")) throw new Error("Document is not awaiting review.");
  const review = await request("/api/documents/" + encodeURIComponent(docId) + "/review",
    json({ decision: "approve", reason: "Synthetic staging acceptance check" }));
  if (review.body.doc.st !== "cur") throw new Error("Review did not mark the document current.");
  pass("Document approved");

  const answer = (await request("/api/chat", json({
    question: "What is the " + marker + " travel allowance?"
  }))).body;
  if (answer.unknown || !answer.answer.includes("R125") || !answer.sources.some(source => source.id === docId)) {
    throw new Error("Answer did not cite the approved synthetic policy.");
  }
  pass("Policy answer cites the approved document");
} catch (error) {
  console.error("FAIL " + error.message);
  process.exitCode = 1;
} finally {
  if (jobId) {
    try {
      if (!workerStopped) { await compose(["stop", "worker"]); workerStopped = true; }
      const cleanupId = docId || "up-" + jobId;
      const response = await fetch(base + "/api/upload/" + encodeURIComponent(cleanupId), {
        method: "DELETE", headers: { cookie }, signal: AbortSignal.timeout(15000)
      });
      if (!response.ok && response.status !== 404) throw new Error("Could not remove test document.");
      await sql("DELETE FROM govguide_jobs WHERE id=:'job_id' AND " +
        "((payload->'metadata'->>'title')=:'marker' OR (result->'doc'->>'title')=:'marker');\n");
      pass("Test document and job cleaned up");
    } catch (error) { console.error("Cleanup failed: " + error.message); process.exitCode = 1; }
  }
  if (workerStopped) {
    try { await compose(["start", "worker"]); }
    catch (error) { console.error("Worker restart failed: " + error.message); process.exitCode = 1; }
  }
}
