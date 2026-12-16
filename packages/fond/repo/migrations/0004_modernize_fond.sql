CREATE TABLE IF NOT EXISTS personal_daily_vitals (
  id TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  date TEXT NOT NULL,
  weight_lb REAL,
  body_fat_pct REAL,
  steps INTEGER,
  active_kcal INTEGER,
  resting_kcal INTEGER,
  sleep_hours REAL,
  water_oz REAL,
  resting_hr_bpm INTEGER,
  hrv_ms INTEGER,
  creatine_done INTEGER NOT NULL,
  workout_done INTEGER NOT NULL,
  zone2_done INTEGER NOT NULL,
  source TEXT NOT NULL,
  health_synced_at TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, id)
);

CREATE INDEX IF NOT EXISTS personal_daily_vitals_org_user_date_idx
  ON personal_daily_vitals (organization_id, user_id, date DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS personal_workout_session (
  id TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  date TEXT NOT NULL,
  program_id TEXT NOT NULL,
  day_key TEXT NOT NULL,
  title TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL,
  active_kcal INTEGER,
  sets_json TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  exported_to_health INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, id)
);

CREATE INDEX IF NOT EXISTS personal_workout_session_org_user_date_idx
  ON personal_workout_session (organization_id, user_id, date DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS meal_plan_slot (
  id TEXT NOT NULL,
  organization_id TEXT NOT NULL,
  space_id TEXT NOT NULL,
  week_of TEXT NOT NULL,
  day_key TEXT NOT NULL,
  meal_slot TEXT NOT NULL,
  recipe_id TEXT NOT NULL,
  servings INTEGER NOT NULL,
  assigned_by TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (organization_id, id)
);

CREATE INDEX IF NOT EXISTS meal_plan_slot_org_space_week_idx
  ON meal_plan_slot (organization_id, space_id, week_of DESC, day_key ASC);
