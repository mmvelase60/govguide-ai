export function requestedDocumentStatuses(question) {
  const text = String(question || "").toLowerCase();
  const statuses = new Set(["cur"]);
  if (/\b(draft|proposed|proposal|unapproved|under review|being reviewed)\b/.test(text)) {
    statuses.add("dra");
    statuses.add("rev");
  }
  if (/\b(historical|history|old|former|superseded|legacy|replaced|previous version|prior version|previous policy|prior policy)\b/.test(text) ||
      /\b(?:19|20)\d{2}\b/.test(text)) {
    statuses.add("sup");
  }
  return statuses;
}
