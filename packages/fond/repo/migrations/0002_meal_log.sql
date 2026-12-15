CREATE TABLE IF NOT EXISTS meal_log (
  id TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  space_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  date TEXT NOT NULL,
  meal_slot TEXT NOT NULL,
  title TEXT NOT NULL,
  notes TEXT NOT NULL,
  kcal INTEGER NOT NULL,
  protein_g INTEGER NOT NULL,
  carbs_g INTEGER NOT NULL,
  fat_g INTEGER NOT NULL,
  source TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, id)
);

CREATE INDEX IF NOT EXISTS meal_log_org_space_date_idx
  ON meal_log (organization_id, space_id, date DESC, created_at DESC);
