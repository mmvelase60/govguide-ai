import test from "node:test";
import assert from "node:assert/strict";
import { runEvaluation } from "../evaluation/run.js";

test("bundled policy questions meet citation and abstention expectations", () => {
  for (const result of runEvaluation()) {
    assert.equal(result.passed, true, JSON.stringify(result));
  }
});
