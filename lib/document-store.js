import { createPostgresStore } from "./postgres-store.js";

export function createDocumentStore({ connectionString, loadLocal, saveLocal }) {
  if (connectionString) return createPostgresStore(connectionString);
  return {
    async get(id) { return loadLocal().find(doc => doc.id === id) || null; },
    async check() { loadLocal(); },
    async list() { return loadLocal(); },
    async insert(doc) { saveLocal([...loadLocal(), doc]); },
    async remove(id) { saveLocal(loadLocal().filter(doc => doc.id !== id)); },
    async update(doc, previous) {
      const docs = loadLocal();
      const index = docs.findIndex(item => item.id === doc.id);
      if (index < 0) throw new Error("Document not found.");
      if (previous && JSON.stringify(docs[index]) !== JSON.stringify(previous)) {
        throw new Error("Document changed. Reload and try again.");
      }
      docs[index] = doc;
      saveLocal(docs);
    },
    async close() {}
  };
}
