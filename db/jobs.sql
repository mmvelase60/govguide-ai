CREATE TABLE IF NOT EXISTS govguide_jobs (
  id text PRIMARY KEY,
  owner_id text NOT NULL,
  state text NOT NULL CHECK (state IN ('queued','running','completed','failed')),
  payload jsonb,
  result jsonb,
  attempts integer NOT NULL DEFAULT 0,
  available_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  lease_until timestamptz,
  lease_token text
);
CREATE INDEX IF NOT EXISTS govguide_jobs_ready_idx
  ON govguide_jobs (state, available_at, created_at);
CREATE TABLE IF NOT EXISTS govguide_workers (
  id text PRIMARY KEY,
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
