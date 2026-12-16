import * as Contract from '@repo/fond/contract/fond';
import type { DailyCheckin } from '@repo/fond/contract/fond';
import * as RepoSchema from '@repo/fond/repo/schema';
import type { DailyCheckinRow } from '@repo/fond/repo/schema';
import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

const decodeCheckinRows = Schema.decodeUnknownEffect(Schema.Array(RepoSchema.DailyCheckinDbRow));

function fromDbRow(row: RepoSchema.DailyCheckinDbRow): DailyCheckinRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    spaceId: row.space_id,
    profileId: row.profile_id,
    date: row.date,
    weightLb: row.weight_lb,
    steps: row.steps,
    proteinHit: row.protein_hit === 1,
    kcalHit: row.kcal_hit === 1,
    creatine: row.creatine === 1,
    sleepHours: row.sleep_hours,
    workoutDone: row.workout_done === 1,
    zone2Done: row.zone2_done === 1,
    updatedAt: new Date(row.updated_at),
  };
}

export function toRecord(row: DailyCheckinRow): DailyCheckin {
  return {
    id: row.id,
    spaceId: row.spaceId,
    profileId: row.profileId,
    date: row.date,
    weightLb: row.weightLb,
    steps: row.steps,
    proteinHit: row.proteinHit,
    kcalHit: row.kcalHit,
    creatine: row.creatine,
    sleepHours: row.sleepHours,
    workoutDone: row.workoutDone,
    zone2Done: row.zone2Done,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(record: DailyCheckin, organizationId: string): DailyCheckinRow {
  return {
    id: record.id,
    organizationId,
    spaceId: record.spaceId,
    profileId: record.profileId,
    date: record.date,
    weightLb: record.weightLb ?? null,
    steps: record.steps ?? null,
    proteinHit: record.proteinHit,
    kcalHit: record.kcalHit,
    creatine: record.creatine,
    sleepHours: record.sleepHours ?? null,
    workoutDone: record.workoutDone,
    zone2Done: record.zone2Done,
    updatedAt: new Date(record.updatedAt),
  };
}

export function toChange(row: DailyCheckinRow) {
  return Change.upsertChange(Contract.dailyCheckinRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findDailyCheckin(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, space_id, profile_id, date, weight_lb, steps,
           protein_hit, kcal_hit, creatine, sleep_hours, workout_done,
           zone2_done, updated_at
    FROM daily_checkin
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeCheckinRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function listDailyCheckins(db: SqlDatabase, organizationId: string, spaceId?: string) {
  const query =
    spaceId === undefined
      ? db`
          SELECT id, organization_id, space_id, profile_id, date, weight_lb, steps,
                 protein_hit, kcal_hit, creatine, sleep_hours, workout_done,
                 zone2_done, updated_at
          FROM daily_checkin
          WHERE organization_id = ${organizationId}
          ORDER BY date DESC, updated_at DESC
        `
      : db`
          SELECT id, organization_id, space_id, profile_id, date, weight_lb, steps,
                 protein_hit, kcal_hit, creatine, sleep_hours, workout_done,
                 zone2_done, updated_at
          FROM daily_checkin
          WHERE organization_id = ${organizationId} AND space_id = ${spaceId}
          ORDER BY date DESC, updated_at DESC
        `;
  return query.pipe(
    Effect.flatMap(decodeCheckinRows),
    Effect.map((rows) => rows.map(fromDbRow)),
  );
}

export function upsertDailyCheckin(db: SqlDatabase, row: DailyCheckinRow) {
  return db`
    INSERT INTO daily_checkin (
      id, organization_id, space_id, profile_id, date, weight_lb, steps,
      protein_hit, kcal_hit, creatine, sleep_hours, workout_done,
      zone2_done, updated_at
    )
    VALUES (
      ${row.id}, ${row.organizationId}, ${row.spaceId}, ${row.profileId},
      ${row.date}, ${row.weightLb}, ${row.steps}, ${row.proteinHit ? 1 : 0},
      ${row.kcalHit ? 1 : 0}, ${row.creatine ? 1 : 0}, ${row.sleepHours},
      ${row.workoutDone ? 1 : 0}, ${row.zone2Done ? 1 : 0},
      ${row.updatedAt.getTime()}
    )
    ON CONFLICT(organization_id, id) DO UPDATE SET
      profile_id = excluded.profile_id,
      date = excluded.date,
      weight_lb = excluded.weight_lb,
      steps = excluded.steps,
      protein_hit = excluded.protein_hit,
      kcal_hit = excluded.kcal_hit,
      creatine = excluded.creatine,
      sleep_hours = excluded.sleep_hours,
      workout_done = excluded.workout_done,
      zone2_done = excluded.zone2_done,
      updated_at = excluded.updated_at
    RETURNING id, organization_id, space_id, profile_id, date, weight_lb, steps,
              protein_hit, kcal_hit, creatine, sleep_hours, workout_done,
              zone2_done, updated_at
  `.pipe(
    Effect.flatMap(decodeCheckinRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('daily_checkin')),
  );
}
