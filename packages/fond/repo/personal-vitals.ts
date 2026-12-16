import * as PersonalContract from '@repo/fond/contract/personal';
import type { PersonalDailyVitals } from '@repo/fond/contract/personal';
import * as RepoSchema from '@repo/fond/repo/schema';
import type { PersonalDailyVitalsRow } from '@repo/fond/repo/schema';
import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

const decodeVitalsRows = Schema.decodeUnknownEffect(
  Schema.Array(RepoSchema.PersonalDailyVitalsDbRow),
);

function fromDbRow(row: RepoSchema.PersonalDailyVitalsDbRow): PersonalDailyVitalsRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    userId: row.user_id,
    date: row.date,
    weightLb: row.weight_lb,
    bodyFatPct: row.body_fat_pct,
    steps: row.steps,
    activeKcal: row.active_kcal,
    restingKcal: row.resting_kcal,
    sleepHours: row.sleep_hours,
    waterOz: row.water_oz,
    restingHrBpm: row.resting_hr_bpm,
    hrvMs: row.hrv_ms,
    creatineDone: row.creatine_done === 1,
    workoutDone: row.workout_done === 1,
    zone2Done: row.zone2_done === 1,
    source: row.source,
    healthSyncedAt: row.health_synced_at,
    updatedAt: new Date(row.updated_at),
  };
}

export function toRecord(row: PersonalDailyVitalsRow): PersonalDailyVitals {
  return {
    id: row.id,
    userId: row.userId,
    date: row.date,
    weightLb: row.weightLb,
    bodyFatPct: row.bodyFatPct,
    steps: row.steps,
    activeKcal: row.activeKcal,
    restingKcal: row.restingKcal,
    sleepHours: row.sleepHours,
    waterOz: row.waterOz,
    restingHrBpm: row.restingHrBpm,
    hrvMs: row.hrvMs,
    creatineDone: row.creatineDone,
    workoutDone: row.workoutDone,
    zone2Done: row.zone2Done,
    source: row.source,
    healthSyncedAt: row.healthSyncedAt,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(record: PersonalDailyVitals, organizationId: string): PersonalDailyVitalsRow {
  return {
    id: record.id,
    organizationId,
    userId: record.userId,
    date: record.date,
    weightLb: record.weightLb ?? null,
    bodyFatPct: record.bodyFatPct ?? null,
    steps: record.steps ?? null,
    activeKcal: record.activeKcal ?? null,
    restingKcal: record.restingKcal ?? null,
    sleepHours: record.sleepHours ?? null,
    waterOz: record.waterOz ?? null,
    restingHrBpm: record.restingHrBpm ?? null,
    hrvMs: record.hrvMs ?? null,
    creatineDone: record.creatineDone,
    workoutDone: record.workoutDone,
    zone2Done: record.zone2Done,
    source: record.source,
    healthSyncedAt: record.healthSyncedAt ?? null,
    updatedAt: new Date(record.updatedAt),
  };
}

export function toChange(row: PersonalDailyVitalsRow) {
  return Change.upsertChange(PersonalContract.personalDailyVitalsRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findPersonalVitals(
  db: SqlDatabase,
  organizationId: string,
  userId: string,
  id: string,
) {
  return db`
    SELECT id, organization_id, user_id, date, weight_lb, body_fat_pct, steps,
           active_kcal, resting_kcal, sleep_hours, water_oz, resting_hr_bpm,
           hrv_ms, creatine_done, workout_done, zone2_done, source,
           health_synced_at, updated_at
    FROM personal_daily_vitals
    WHERE id = ${id} AND organization_id = ${organizationId} AND user_id = ${userId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeVitalsRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function listPersonalVitals(db: SqlDatabase, organizationId: string, userId: string) {
  return db`
    SELECT id, organization_id, user_id, date, weight_lb, body_fat_pct, steps,
           active_kcal, resting_kcal, sleep_hours, water_oz, resting_hr_bpm,
           hrv_ms, creatine_done, workout_done, zone2_done, source,
           health_synced_at, updated_at
    FROM personal_daily_vitals
    WHERE organization_id = ${organizationId} AND user_id = ${userId}
    ORDER BY date DESC, updated_at DESC
  `.pipe(
    Effect.flatMap(decodeVitalsRows),
    Effect.map((rows) => rows.map(fromDbRow)),
  );
}

export function upsertPersonalVitals(db: SqlDatabase, row: PersonalDailyVitalsRow) {
  return db`
    INSERT INTO personal_daily_vitals (
      id, organization_id, user_id, date, weight_lb, body_fat_pct, steps,
      active_kcal, resting_kcal, sleep_hours, water_oz, resting_hr_bpm,
      hrv_ms, creatine_done, workout_done, zone2_done, source,
      health_synced_at, updated_at
    )
    VALUES (
      ${row.id}, ${row.organizationId}, ${row.userId}, ${row.date},
      ${row.weightLb}, ${row.bodyFatPct}, ${row.steps}, ${row.activeKcal},
      ${row.restingKcal}, ${row.sleepHours}, ${row.waterOz}, ${row.restingHrBpm},
      ${row.hrvMs}, ${row.creatineDone ? 1 : 0}, ${row.workoutDone ? 1 : 0},
      ${row.zone2Done ? 1 : 0}, ${row.source}, ${row.healthSyncedAt},
      ${row.updatedAt.getTime()}
    )
    ON CONFLICT(organization_id, id) DO UPDATE SET
      date = excluded.date,
      weight_lb = excluded.weight_lb,
      body_fat_pct = excluded.body_fat_pct,
      steps = excluded.steps,
      active_kcal = excluded.active_kcal,
      resting_kcal = excluded.resting_kcal,
      sleep_hours = excluded.sleep_hours,
      water_oz = excluded.water_oz,
      resting_hr_bpm = excluded.resting_hr_bpm,
      hrv_ms = excluded.hrv_ms,
      creatine_done = excluded.creatine_done,
      workout_done = excluded.workout_done,
      zone2_done = excluded.zone2_done,
      source = excluded.source,
      health_synced_at = excluded.health_synced_at,
      updated_at = excluded.updated_at
    WHERE personal_daily_vitals.user_id = excluded.user_id
    RETURNING id, organization_id, user_id, date, weight_lb, body_fat_pct, steps,
              active_kcal, resting_kcal, sleep_hours, water_oz, resting_hr_bpm,
              hrv_ms, creatine_done, workout_done, zone2_done, source,
              health_synced_at, updated_at
  `.pipe(
    Effect.flatMap(decodeVitalsRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('personal_daily_vitals')),
  );
}
