export function reviewDocument(doc, { decision, reviewer, reason, now = new Date().toISOString() }) {
  if (doc.st !== "rev") throw new Error("Only documents under review can be decided.");
  if (!["approve", "reject"].includes(decision)) throw new Error("Decision must be approve or reject.");
  if (!reviewer?.trim() || !reason?.trim()) throw new Error("Reviewer and reason are required.");
  const entry = { decision, reviewer: reviewer.trim(), reason: reason.trim(), at: now };
  return { ...doc, st: decision === "approve" ? "cur" : "dra",
    reviews: [...(doc.reviews || []), entry] };
}
