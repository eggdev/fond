CREATE TABLE IF NOT EXISTS household_equipment (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  space_id TEXT NOT NULL,
  item TEXT NOT NULL,
  count INTEGER NOT NULL,
  weights_json TEXT NOT NULL,
  note TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_household_equipment_space
  ON household_equipment (organization_id, space_id);

CREATE TABLE IF NOT EXISTS queued_workout (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  date TEXT NOT NULL,
  archetype TEXT NOT NULL,
  title TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL,
  status TEXT NOT NULL,
  shortened INTEGER NOT NULL DEFAULT 0,
  plan_json TEXT NOT NULL,
  constraints_json TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_queued_workout_user_date
  ON queued_workout (organization_id, user_id, date DESC);

CREATE TABLE IF NOT EXISTS workout_session (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  date TEXT NOT NULL,
  archetype TEXT NOT NULL,
  title TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL,
  shortened INTEGER NOT NULL DEFAULT 0,
  plan_json TEXT NOT NULL,
  completed_at INTEGER NOT NULL,
  exported_to_health INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_workout_session_user_date
  ON workout_session (organization_id, user_id, date DESC);

CREATE TABLE IF NOT EXISTS streak_ledger (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  consecutive_scheduled_count INTEGER NOT NULL DEFAULT 0,
  earned_shorten_tokens INTEGER NOT NULL DEFAULT 0,
  total_completed INTEGER NOT NULL DEFAULT 0,
  scheduled_weekdays_json TEXT NOT NULL DEFAULT '[1,3,5]',
  last_evaluated_date TEXT,
  completed_dates_json TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_streak_ledger_user
  ON streak_ledger (organization_id, user_id);

CREATE TABLE IF NOT EXISTS live_playback (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL,
  space_id TEXT NOT NULL,
  active_user_id TEXT NOT NULL,
  queued_workout_id TEXT NOT NULL,
  status TEXT NOT NULL,
  step_index INTEGER NOT NULL DEFAULT 0,
  state_json TEXT NOT NULL,
  controller_device TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_live_playback_space
  ON live_playback (organization_id, space_id);
