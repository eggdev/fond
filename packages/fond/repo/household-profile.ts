import * as Contract from '@repo/fond/contract/fond';
import type { HouseholdProfile } from '@repo/fond/contract/fond';
import * as RepoSchema from '@repo/fond/repo/schema';
import type { HouseholdProfileRow } from '@repo/fond/repo/schema';
import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import { Effect, Schema } from 'effect';

const decodeProfileRows = Schema.decodeUnknownEffect(
  Schema.Array(RepoSchema.HouseholdProfileDbRow),
);

function parseStringList(json: string): ReadonlyArray<string> {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!globalThis.Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

function fromDbRow(row: RepoSchema.HouseholdProfileDbRow): HouseholdProfileRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    spaceId: row.space_id,
    name: row.name,
    role: row.role,
    initials: row.initials,
    colorSlot: row.color_slot,
    phase: row.phase,
    kcalTarget: row.kcal_target,
    proteinTarget: row.protein_target,
    carbsTarget: row.carbs_target,
    fatTarget: row.fat_target,
    trainingKcalTarget: row.training_kcal_target,
    restKcalTarget: row.rest_kcal_target,
    stepsDaily: row.steps_daily,
    programId: row.program_id,
    avoidList: parseStringList(row.avoid_list_json),
    setupComplete: row.setup_complete === 1,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

export function toRecord(row: HouseholdProfileRow): HouseholdProfile {
  return {
    id: row.id,
    spaceId: row.spaceId,
    name: row.name,
    role: row.role,
    initials: row.initials,
    colorSlot: row.colorSlot,
    phase: row.phase,
    kcalTarget: row.kcalTarget,
    proteinTarget: row.proteinTarget,
    carbsTarget: row.carbsTarget,
    fatTarget: row.fatTarget,
    trainingKcalTarget: row.trainingKcalTarget,
    restKcalTarget: row.restKcalTarget,
    stepsDaily: row.stepsDaily,
    programId: row.programId,
    avoidList: [...row.avoidList],
    setupComplete: row.setupComplete,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(record: HouseholdProfile, organizationId: string): HouseholdProfileRow {
  return {
    id: record.id,
    organizationId,
    spaceId: record.spaceId,
    name: record.name,
    role: record.role,
    initials: record.initials,
    colorSlot: record.colorSlot,
    phase: record.phase,
    kcalTarget: record.kcalTarget,
    proteinTarget: record.proteinTarget,
    carbsTarget: record.carbsTarget,
    fatTarget: record.fatTarget,
    trainingKcalTarget: record.trainingKcalTarget,
    restKcalTarget: record.restKcalTarget,
    stepsDaily: record.stepsDaily,
    programId: record.programId,
    avoidList: [...record.avoidList],
    setupComplete: record.setupComplete,
    createdAt: new Date(record.createdAt),
    updatedAt: new Date(record.updatedAt),
  };
}

export function toChange(row: HouseholdProfileRow) {
  return Change.upsertChange(Contract.householdProfileRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function toDeleteChange(row: HouseholdProfileRow) {
  return Change.deleteChange(Contract.householdProfileRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findHouseholdProfile(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, space_id, name, role, initials, color_slot,
           phase, kcal_target, protein_target, carbs_target, fat_target,
           training_kcal_target, rest_kcal_target, steps_daily, program_id,
           avoid_list_json, setup_complete, created_at, updated_at
    FROM household_profile
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeProfileRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function listHouseholdProfiles(db: SqlDatabase, organizationId: string, spaceId?: string) {
  const query =
    spaceId === undefined
      ? db`
          SELECT id, organization_id, space_id, name, role, initials, color_slot,
                 phase, kcal_target, protein_target, carbs_target, fat_target,
                 training_kcal_target, rest_kcal_target, steps_daily, program_id,
                 avoid_list_json, setup_complete, created_at, updated_at
          FROM household_profile
          WHERE organization_id = ${organizationId}
          ORDER BY created_at ASC
        `
      : db`
          SELECT id, organization_id, space_id, name, role, initials, color_slot,
                 phase, kcal_target, protein_target, carbs_target, fat_target,
                 training_kcal_target, rest_kcal_target, steps_daily, program_id,
                 avoid_list_json, setup_complete, created_at, updated_at
          FROM household_profile
          WHERE organization_id = ${organizationId} AND space_id = ${spaceId}
          ORDER BY created_at ASC
        `;
  return query.pipe(
    Effect.flatMap(decodeProfileRows),
    Effect.map((rows) => rows.map(fromDbRow)),
  );
}

export function upsertHouseholdProfile(db: SqlDatabase, row: HouseholdProfileRow) {
  const avoidJson = JSON.stringify(row.avoidList);
  const setupComplete = row.setupComplete ? 1 : 0;
  return db`
    INSERT INTO household_profile (
      id, organization_id, space_id, name, role, initials, color_slot,
      phase, kcal_target, protein_target, carbs_target, fat_target,
      training_kcal_target, rest_kcal_target, steps_daily, program_id,
      avoid_list_json, setup_complete, created_at, updated_at
    )
    VALUES (
      ${row.id}, ${row.organizationId}, ${row.spaceId}, ${row.name}, ${row.role},
      ${row.initials}, ${row.colorSlot}, ${row.phase}, ${row.kcalTarget},
      ${row.proteinTarget}, ${row.carbsTarget}, ${row.fatTarget},
      ${row.trainingKcalTarget}, ${row.restKcalTarget}, ${row.stepsDaily},
      ${row.programId}, ${avoidJson}, ${setupComplete},
      ${row.createdAt.getTime()}, ${row.updatedAt.getTime()}
    )
    ON CONFLICT(organization_id, id) DO UPDATE SET
      name = excluded.name,
      role = excluded.role,
      initials = excluded.initials,
      color_slot = excluded.color_slot,
      phase = excluded.phase,
      kcal_target = excluded.kcal_target,
      protein_target = excluded.protein_target,
      carbs_target = excluded.carbs_target,
      fat_target = excluded.fat_target,
      training_kcal_target = excluded.training_kcal_target,
      rest_kcal_target = excluded.rest_kcal_target,
      steps_daily = excluded.steps_daily,
      program_id = excluded.program_id,
      avoid_list_json = excluded.avoid_list_json,
      setup_complete = excluded.setup_complete,
      updated_at = excluded.updated_at
    RETURNING id, organization_id, space_id, name, role, initials, color_slot,
              phase, kcal_target, protein_target, carbs_target, fat_target,
              training_kcal_target, rest_kcal_target, steps_daily, program_id,
              avoid_list_json, setup_complete, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodeProfileRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('household_profile')),
  );
}

export function deleteHouseholdProfile(db: SqlDatabase, row: HouseholdProfileRow) {
  return db`
    DELETE FROM household_profile
    WHERE id = ${row.id} AND organization_id = ${row.organizationId}
    RETURNING id, organization_id, space_id, name, role, initials, color_slot,
              phase, kcal_target, protein_target, carbs_target, fat_target,
              training_kcal_target, rest_kcal_target, steps_daily, program_id,
              avoid_list_json, setup_complete, created_at, updated_at
  `.pipe(
    Effect.flatMap(decodeProfileRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('household_profile')),
  );
}
