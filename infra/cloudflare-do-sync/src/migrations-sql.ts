/**
 * Bundled SQLite DDL statements for Fond v2 inside Cloudflare Durable Objects.
 *
 * Mirrors:
 * - packages/sync/repo/migrations/0001_init.sql
 * - packages/sync/repo/migrations/0002_workflows.sql
 * - packages/access/repo/migrations/0001_init.sql
 * - packages/workout/repo/migrations/0001_workout.sql
 * plus lightweight household auth tables for `/api/auth/*`.
 */

import type { SqlStorage } from './do-sql-storage.ts';

export const FOND_DO_SCHEMA_STATEMENTS: ReadonlyArray<string> = [
  // packages/sync/repo/migrations/0001_init.sql
  `CREATE TABLE IF NOT EXISTS sync_jobs (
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
  )`,
  `CREATE TABLE IF NOT EXISTS sync_counters (
    organization_id TEXT PRIMARY KEY,
    next_sync_id INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sync_events (
    organization_id TEXT NOT NULL,
    sync_id INTEGER NOT NULL,
    transaction_id TEXT,
    changes TEXT NOT NULL,
    groups TEXT NOT NULL DEFAULT '[]',
    created_at INTEGER NOT NULL,
    PRIMARY KEY (organization_id, sync_id)
  )`,
  `CREATE TABLE IF NOT EXISTS sync_records (
    organization_id TEXT NOT NULL,
    model TEXT NOT NULL,
    record_id TEXT NOT NULL,
    groups TEXT NOT NULL,
    sync_id INTEGER NOT NULL,
    data TEXT,
    deleted INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (organization_id, model, record_id)
  )`,
  `CREATE TABLE IF NOT EXISTS sync_transactions (
    organization_id TEXT NOT NULL,
    transaction_id TEXT NOT NULL,
    sync_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (organization_id, transaction_id)
  )`,
  `CREATE INDEX IF NOT EXISTS sync_jobs_due ON sync_jobs (status, run_at)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS sync_events_transaction ON sync_events (organization_id, transaction_id)`,

  // packages/sync/repo/migrations/0002_workflows.sql
  `CREATE TABLE IF NOT EXISTS sync_workflow_states (
    organization_id TEXT NOT NULL,
    workflow_name TEXT NOT NULL,
    instance_id TEXT NOT NULL,
    state TEXT NOT NULL,
    version INTEGER NOT NULL,
    terminal INTEGER NOT NULL DEFAULT 0,
    data TEXT NOT NULL DEFAULT '{}',
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (organization_id, workflow_name, instance_id)
  )`,
  `CREATE TABLE IF NOT EXISTS sync_workflow_events (
    organization_id TEXT NOT NULL,
    workflow_name TEXT NOT NULL,
    instance_id TEXT NOT NULL,
    event_id TEXT NOT NULL,
    event_name TEXT NOT NULL,
    from_state TEXT NOT NULL,
    to_state TEXT NOT NULL,
    version INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (organization_id, workflow_name, instance_id, event_id)
  )`,
  `CREATE INDEX IF NOT EXISTS sync_workflow_states_org_workflow
    ON sync_workflow_states (organization_id, workflow_name, updated_at)`,

  // packages/access/repo/migrations/0001_init.sql
  `CREATE TABLE IF NOT EXISTS spaces (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL,
    name TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS space_memberships (
    organization_id TEXT NOT NULL,
    space_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    joined_at INTEGER NOT NULL,
    PRIMARY KEY (organization_id, space_id, user_id)
  )`,

  // packages/workout/repo/migrations/0001_workout.sql
  `CREATE TABLE IF NOT EXISTS household_equipment (
    id TEXT PRIMARY KEY,
    organization_id TEXT NOT NULL,
    space_id TEXT NOT NULL,
    item TEXT NOT NULL,
    count INTEGER NOT NULL,
    weights_json TEXT NOT NULL,
    note TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_household_equipment_space
    ON household_equipment (organization_id, space_id)`,
  `CREATE TABLE IF NOT EXISTS queued_workout (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_queued_workout_user_date
    ON queued_workout (organization_id, user_id, date DESC)`,
  `CREATE TABLE IF NOT EXISTS workout_session (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_workout_session_user_date
    ON workout_session (organization_id, user_id, date DESC)`,
  `CREATE TABLE IF NOT EXISTS streak_ledger (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_streak_ledger_user
    ON streak_ledger (organization_id, user_id)`,
  `CREATE TABLE IF NOT EXISTS live_playback (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_live_playback_space
    ON live_playback (organization_id, space_id)`,

  // Lightweight household auth tables inside DO SQLite
  `CREATE TABLE IF NOT EXISTS fond_auth_users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    organization_id TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS fond_auth_sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    organization_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  )`,
];

export function applyFondDoSchema(sql: SqlStorage): void {
  for (const stmt of FOND_DO_SCHEMA_STATEMENTS) {
    sql.exec(stmt);
  }
}
