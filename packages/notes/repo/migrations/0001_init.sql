CREATE TABLE IF NOT EXISTS notes (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  space_id TEXT NOT NULL DEFAULT 'general',
  title TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS space_note_counts (
  organization_id TEXT NOT NULL,
  space_id TEXT NOT NULL,
  note_count INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, space_id)
);
