export const RELEASE_GATES = ["policy", "operations", "model", "institution"];

export function createRelease(version, now = new Date().toISOString()) {
  return { version, createdAt: now, decisions: [] };
}

export function recordDecision(release, { gate, decision, reviewer, evidence }, now = new Date().toISOString()) {
  if (!RELEASE_GATES.includes(gate)) throw new Error("Unknown release gate.");
  if (!["approve", "reject"].includes(decision)) throw new Error("Decision must be approve or reject.");
  if (!reviewer?.trim() || !evidence?.trim()) throw new Error("Reviewer and evidence are required.");
  return { ...release, decisions: [...release.decisions, {
    gate, decision, reviewer: reviewer.trim(), evidence: evidence.trim(), at: now
  }] };
}

export function releaseStatus(release) {
  const gates = Object.fromEntries(RELEASE_GATES.map(gate => [gate, "pending"]));
  for (const entry of release.decisions) {
    if (RELEASE_GATES.includes(entry.gate) && ["approve", "reject"].includes(entry.decision)) {
      gates[entry.gate] = entry.decision;
    }
  }
  return { gates, accepted: Object.values(gates).every(value => value === "approve") };
}
