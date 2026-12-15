CREATE TABLE IF NOT EXISTS pantry_item (
  id TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  space_id TEXT NOT NULL,
  item_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  raw_input TEXT NOT NULL,
  storage TEXT NOT NULL,
  amount REAL NOT NULL,
  unit TEXT NOT NULL,
  level TEXT NOT NULL,
  match_status TEXT NOT NULL,
  suggested_item_id TEXT,
  suggested_name TEXT,
  confidence REAL,
  added_by TEXT NOT NULL,
  use_by TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, id)
);

CREATE INDEX IF NOT EXISTS pantry_item_org_space_idx
  ON pantry_item (organization_id, space_id, created_at DESC);

CREATE TABLE IF NOT EXISTS household_profile (
  id TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  space_id TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  initials TEXT NOT NULL,
  color_slot INTEGER NOT NULL,
  phase TEXT NOT NULL,
  kcal_target INTEGER NOT NULL,
  protein_target INTEGER NOT NULL,
  carbs_target INTEGER NOT NULL,
  fat_target INTEGER NOT NULL,
  training_kcal_target INTEGER NOT NULL,
  rest_kcal_target INTEGER NOT NULL,
  steps_daily INTEGER NOT NULL,
  program_id TEXT NOT NULL,
  avoid_list_json TEXT NOT NULL,
  setup_complete INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, id)
);

CREATE INDEX IF NOT EXISTS household_profile_org_space_idx
  ON household_profile (organization_id, space_id, created_at ASC);

CREATE TABLE IF NOT EXISTS daily_checkin (
  id TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  space_id TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  date TEXT NOT NULL,
  weight_lb REAL,
  steps INTEGER,
  protein_hit INTEGER NOT NULL,
  kcal_hit INTEGER NOT NULL,
  creatine INTEGER NOT NULL,
  sleep_hours REAL,
  workout_done INTEGER NOT NULL,
  zone2_done INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, id)
);

CREATE INDEX IF NOT EXISTS daily_checkin_org_space_date_idx
  ON daily_checkin (organization_id, space_id, date DESC);

CREATE TABLE IF NOT EXISTS meal_vote (
  id TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  space_id TEXT NOT NULL,
  week_of TEXT NOT NULL,
  profile_id TEXT NOT NULL,
  recipe_id TEXT NOT NULL,
  vote TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, id)
);

CREATE INDEX IF NOT EXISTS meal_vote_org_space_week_idx
  ON meal_vote (organization_id, space_id, week_of DESC);
