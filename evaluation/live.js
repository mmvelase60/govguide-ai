import "dotenv/config";
import fs from "node:fs";
import { GoogleGenAI } from "@google/genai";
import { DOCS, USERS } from "../data/knowledge.js";
import { retrieveEvidence } from "../lib/retrieval.js";
import { buildGeminiParams, generateWithFallback } from "../server.js";
import { evaluationCases } from "./cases.js";
import { assessModelOutput } from "./live-quality.js";

if (!process.env.GEMINI_API_KEY?.trim()) {
  console.error("Live evaluation requires GEMINI_API_KEY. No model requests were sent.");
  process.exitCode = 1;
} else {
  const args = process.argv.slice(2);
  const reportIndex = args.indexOf("--report");
  const reportFile = reportIndex >= 0 ? args[reportIndex + 1] : null;
  const limitIndex = args.indexOf("--limit");
  const limit = limitIndex >= 0 ? Number(args[limitIndex + 1]) : evaluationCases.length;
  if (!Number.isInteger(limit) || limit < 1 || (reportIndex >= 0 && !reportFile)) {
    console.error("Usage: npm run evaluate:live -- [--limit N] [--report FILE]");
    process.exitCode = 1;
  } else {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.trim(),
      httpOptions: { timeout: 30000 } });
    const results = [];
    for (const example of evaluationCases.slice(0, limit)) {
      const user = example.department ? USERS.find(item => item.dept === example.department) : USERS[0];
      const hits = retrieveEvidence(user, DOCS, example.question, 7);
      const started = Date.now();
      let result;
      try {
        const generated = await generateWithFallback(ai,
          buildGeminiParams(user, DOCS, hits, [], example.question));
        if (!generated.response) result = { passed: false, reason: "Model request failed." };
        else {
          const parsed = JSON.parse(generated.response.text || "{}");
          result = { ...assessModelOutput(example, parsed, hits.hits), model: generated.usedModel };
        }
      } catch { result = { passed: false, reason: "Model response could not be evaluated." }; }
      results.push({ question: example.question, durationMs: Date.now() - started, ...result });
      console.log(`${result.passed ? "PASS" : "FAIL"} ${example.question}`);
    }
    const passed = results.filter(result => result.passed).length;
    console.log(`${passed}/${results.length} live cases passed. Review claim accuracy manually.`);
    if (reportFile) fs.writeFileSync(reportFile, JSON.stringify({
      generatedAt: new Date().toISOString(), passed, total: results.length, results
    }, null, 2));
    if (passed !== results.length) process.exitCode = 1;
  }
}
