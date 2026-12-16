CREATE TABLE IF NOT EXISTS sync_jobs (
  id TEXT PRIMARY KEY,
  organization_id TEXT,
  name TEXT NOT NULL,
  payload TEXT NOT NULL,
  status TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  run_at INTEGER NOT NULL,
  locked_until INTEGER,
  last_error TEXT,
  created_at INTEGER NOT NULL,
  finished_at INTEGER
);

CREATE TABLE IF NOT EXISTS sync_counters (
  organization_id TEXT PRIMARY KEY,
  next_sync_id INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_events (
  organization_id TEXT NOT NULL,
  sync_id INTEGER NOT NULL,
  transaction_id TEXT,
  changes TEXT NOT NULL,
  groups TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, sync_id)
);

CREATE TABLE IF NOT EXISTS sync_records (
  organization_id TEXT NOT NULL,
  model TEXT NOT NULL,
  record_id TEXT NOT NULL,
  groups TEXT NOT NULL,
  sync_id INTEGER NOT NULL,
  data TEXT,
  deleted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (organization_id, model, record_id)
);

CREATE TABLE IF NOT EXISTS sync_transactions (
  organization_id TEXT NOT NULL,
  transaction_id TEXT NOT NULL,
  sync_id INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, transaction_id)
);

CREATE INDEX IF NOT EXISTS sync_jobs_due ON sync_jobs (status, run_at);
CREATE UNIQUE INDEX IF NOT EXISTS sync_events_transaction ON sync_events (organization_id, transaction_id);
