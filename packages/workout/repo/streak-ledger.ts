import * as Change from '@repo/sync/contract/change';
import type { SqlDatabase } from '@repo/sync/service/database';
import { storedRow } from '@repo/sync/service/stored-row';
import * as Contract from '@repo/workout/contract/workout';
import type { StreakLedgerRecord } from '@repo/workout/contract/workout';
import * as RepoSchema from '@repo/workout/repo/schema';
import type { StreakLedgerDbRow, StreakLedgerRow } from '@repo/workout/repo/schema';
import { Effect, Schema } from 'effect';

const decodeRows = Schema.decodeUnknownEffect(Schema.Array(RepoSchema.StreakLedgerDbRow));

function fromDbRow(row: StreakLedgerDbRow): StreakLedgerRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    userId: row.user_id,
    consecutiveScheduledCount: row.consecutive_scheduled_count,
    earnedShortenTokens: row.earned_shorten_tokens,
    totalCompleted: row.total_completed,
    scheduledWeekdaysJson: row.scheduled_weekdays_json,
    lastEvaluatedDate: row.last_evaluated_date,
    completedDatesJson: row.completed_dates_json,
    updatedAt: new Date(row.updated_at),
  };
}

export function toRecord(row: StreakLedgerRow): StreakLedgerRecord {
  return {
    id: row.id,
    userId: row.userId,
    consecutiveScheduledCount: row.consecutiveScheduledCount,
    earnedShortenTokens: row.earnedShortenTokens,
    totalCompleted: row.totalCompleted,
    scheduledWeekdaysJson: row.scheduledWeekdaysJson,
    lastEvaluatedDate: row.lastEvaluatedDate,
    completedDatesJson: row.completedDatesJson,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toRow(record: StreakLedgerRecord, organizationId: string): StreakLedgerRow {
  return {
    id: record.id,
    organizationId,
    userId: record.userId,
    consecutiveScheduledCount: record.consecutiveScheduledCount,
    earnedShortenTokens: record.earnedShortenTokens,
    totalCompleted: record.totalCompleted,
    scheduledWeekdaysJson: record.scheduledWeekdaysJson,
    lastEvaluatedDate: record.lastEvaluatedDate ?? null,
    completedDatesJson: record.completedDatesJson,
    updatedAt: new Date(record.updatedAt),
  };
}

export function toChange(row: StreakLedgerRow) {
  return Change.upsertChange(Contract.streakLedgerRecord, toRecord(row), {
    organizationId: row.organizationId,
  });
}

export function findStreakLedger(db: SqlDatabase, organizationId: string, id: string) {
  return db`
    SELECT id, organization_id, user_id, consecutive_scheduled_count, earned_shorten_tokens,
           total_completed, scheduled_weekdays_json, last_evaluated_date,
           completed_dates_json, updated_at
    FROM streak_ledger
    WHERE id = ${id} AND organization_id = ${organizationId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeRows),
    Effect.map((rows) => (rows[0] ? fromDbRow(rows[0]) : undefined)),
  );
}

export function upsertStreakLedger(db: SqlDatabase, row: StreakLedgerRow) {
  return db`
    INSERT INTO streak_ledger (
      id, organization_id, user_id, consecutive_scheduled_count, earned_shorten_tokens,
      total_completed, scheduled_weekdays_json, last_evaluated_date,
      completed_dates_json, updated_at
    )
    VALUES (
      ${row.id},
      ${row.organizationId},
      ${row.userId},
      ${row.consecutiveScheduledCount},
      ${row.earnedShortenTokens},
      ${row.totalCompleted},
      ${row.scheduledWeekdaysJson},
      ${row.lastEvaluatedDate},
      ${row.completedDatesJson},
      ${row.updatedAt.getTime()}
    )
    ON CONFLICT (id) DO UPDATE SET
      consecutive_scheduled_count = excluded.consecutive_scheduled_count,
      earned_shorten_tokens = excluded.earned_shorten_tokens,
      total_completed = excluded.total_completed,
      scheduled_weekdays_json = excluded.scheduled_weekdays_json,
      last_evaluated_date = excluded.last_evaluated_date,
      completed_dates_json = excluded.completed_dates_json,
      updated_at = excluded.updated_at
    RETURNING id, organization_id, user_id, consecutive_scheduled_count, earned_shorten_tokens,
              total_completed, scheduled_weekdays_json, last_evaluated_date,
              completed_dates_json, updated_at
  `.pipe(
    Effect.flatMap(decodeRows),
    Effect.map((rows) => rows.map(fromDbRow)),
    Effect.flatMap(storedRow('streak_ledger')),
  );
}
