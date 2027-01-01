import { Pool } from "pg";

// The database is optional for local demonstrations.
export function createPostgresStore(connectionString) {
  const pool = new Pool({ connectionString });
  let ready;
  function initialize() {
    ready ||= pool.query(`CREATE TABLE IF NOT EXISTS govguide_documents (
      id text PRIMARY KEY,
      document jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`).catch(error => { ready = undefined; throw error; });
    return ready;
  }
  return {
    async get(id) {
      await initialize();
      const result = await pool.query("SELECT document FROM govguide_documents WHERE id=$1", [id]);
      return result.rows[0]?.document || null;
    },
    async check() { await initialize(); await pool.query("SELECT 1"); },
    async list() {
      await initialize();
      const result = await pool.query("SELECT document FROM govguide_documents ORDER BY id");
      return result.rows.map(row => row.document);
    },
    async insert(doc) {
      await initialize();
      await pool.query("INSERT INTO govguide_documents (id, document) VALUES ($1, $2::jsonb)",
        [doc.id, JSON.stringify(doc)]);
    },
    async remove(id) {
      await initialize();
      await pool.query("DELETE FROM govguide_documents WHERE id = $1", [id]);
    },
    async update(doc, previous) {
      await initialize();
      const result = await pool.query(
        "UPDATE govguide_documents SET document = $2::jsonb, updated_at = now() WHERE id = $1 AND ($3::jsonb IS NULL OR document = $3::jsonb)",
        [doc.id, JSON.stringify(doc), previous ? JSON.stringify(previous) : null]);
      if (!result.rowCount) throw new Error("Document changed or was removed. Reload and try again.");
    },
    async close() { await pool.end(); }
  };
}
