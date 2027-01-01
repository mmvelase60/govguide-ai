import test from "node:test";
import assert from "node:assert/strict";
import { createRelease, recordDecision, releaseStatus, RELEASE_GATES } from "../lib/release-record.js";

test("release decisions remain pending until explicitly recorded", () => {
  const release = createRelease("v1");
  assert.equal(releaseStatus(release).accepted, false);
  assert.throws(() => recordDecision(release, { gate: "policy", decision: "approve" }));
  let updated = release;
  for (const gate of RELEASE_GATES) {
    updated = recordDecision(updated, { gate, decision: "approve", reviewer: "Owner", evidence: "Record reference" });
  }
  assert.equal(releaseStatus(updated).accepted, true);
  updated = recordDecision(updated, { gate: "policy", decision: "reject", reviewer: "Owner", evidence: "Correction required" });
  assert.equal(releaseStatus(updated).accepted, false);
  assert.equal(release.decisions.length, 0);
});
