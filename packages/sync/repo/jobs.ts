import type { JobRow } from '@repo/sync/repo/schema';
import type { SqlDatabase } from '@repo/sync/service/database';
import { Effect, Schema } from 'effect';

/** A job to write in the outbox. */
export type NewJob = {
  readonly id: string;
  readonly organizationId: string | null;
  readonly name: string;
  readonly payload: unknown;
  readonly runAt: Date;
};

const JobStatusSchema = Schema.Literals(['pending', 'running', 'done', 'failed']);
const RawJobRow = Schema.Struct({
  id: Schema.String,
  organization_id: Schema.NullOr(Schema.String),
  name: Schema.String,
  payload: Schema.String,
  status: JobStatusSchema,
  attempts: Schema.Number,
  run_at: Schema.Number,
  locked_until: Schema.NullOr(Schema.Number),
  last_error: Schema.NullOr(Schema.String),
  created_at: Schema.Number,
  finished_at: Schema.NullOr(Schema.Number),
});
const decodeJobs = Schema.decodeUnknownEffect(Schema.Array(RawJobRow));
const IdRow = Schema.Struct({ id: Schema.String });
const decodeIds = Schema.decodeUnknownEffect(Schema.Array(IdRow));

function toJobRow(row: typeof RawJobRow.Type): JobRow {
  return {
    id: row.id,
    organizationId: row.organization_id,
    name: row.name,
    payload: JSON.parse(row.payload),
    status: row.status,
    attempts: row.attempts,
    runAt: new Date(row.run_at),
    lockedUntil: row.locked_until === null ? null : new Date(row.locked_until),
    lastError: row.last_error,
    createdAt: new Date(row.created_at),
    finishedAt: row.finished_at === null ? null : new Date(row.finished_at),
  };
}

/** Writes a job. A job with the same ID already in the outbox stays as it is. */
export function insertJob(db: SqlDatabase, job: NewJob, now: Date): Effect.Effect<void, unknown> {
  return db`
    INSERT INTO sync_jobs (
      id, organization_id, name, payload, status, attempts, run_at, created_at
    )
    VALUES (
      ${job.id},
      ${job.organizationId},
      ${job.name},
      ${JSON.stringify(job.payload)},
      'pending',
      0,
      ${job.runAt.getTime()},
      ${now.getTime()}
    )
    ON CONFLICT (id) DO NOTHING
  `.pipe(Effect.asVoid);
}

/**
 * Claims up to `limit` due jobs and marks them running until `lockedUntil`.
 * A running job whose lock ended, because its server stopped, is due again.
 * An explicit SQLite write transaction serializes concurrent claimers atomically.
 */
export function claimJobs(
  db: SqlDatabase,
  now: Date,
  lockedUntil: Date,
  limit: number,
): Effect.Effect<ReadonlyArray<JobRow>, unknown> {
  const nowMs = now.getTime();
  const lockedMs = lockedUntil.getTime();
  return db.withTransaction(
    Effect.gen(function* () {
      const due = yield* db`
        SELECT id FROM sync_jobs
        WHERE (status = 'pending' AND run_at <= ${nowMs})
           OR (status = 'running' AND locked_until < ${nowMs})
        ORDER BY run_at ASC
        LIMIT ${limit}
      `.pipe(Effect.flatMap(decodeIds));
      if (due.length === 0) {
        return [];
      }
      const ids = due.map((row) => row.id);
      const rows = yield* db`
        UPDATE sync_jobs
        SET status = 'running', locked_until = ${lockedMs}
        WHERE ${db.in('id', ids)}
          AND ((status = 'pending' AND run_at <= ${nowMs})
            OR (status = 'running' AND locked_until < ${nowMs}))
        RETURNING *
      `.pipe(Effect.flatMap(decodeJobs));
      return rows.map(toJobRow);
    }),
  );
}

/** Marks a job done. */
export function finishJob(db: SqlDatabase, id: string, now: Date): Effect.Effect<void, unknown> {
  return db`
    UPDATE sync_jobs
    SET status = 'done', locked_until = NULL, last_error = NULL, finished_at = ${now.getTime()}
    WHERE id = ${id}
  `.pipe(Effect.asVoid);
}

/**
 * Records a failed attempt. The job runs again at `retryAt`, or stays
 * `failed` when `retryAt` is `null`, for a person to read `last_error`.
 */
export function failJob(
  db: SqlDatabase,
  job: JobRow,
  error: string,
  retryAt: Date | null,
  now: Date,
): Effect.Effect<void, unknown> {
  if (retryAt) {
    return db`
      UPDATE sync_jobs
      SET status = 'pending',
          attempts = ${job.attempts + 1},
          run_at = ${retryAt.getTime()},
          locked_until = NULL,
          last_error = ${error}
      WHERE id = ${job.id}
    `.pipe(Effect.asVoid);
  }
  return db`
    UPDATE sync_jobs
    SET status = 'failed',
        attempts = ${job.attempts + 1},
        locked_until = NULL,
        last_error = ${error},
        finished_at = ${now.getTime()}
    WHERE id = ${job.id}
  `.pipe(Effect.asVoid);
}

/** Deletes done jobs that finished before `before`. Failed jobs stay for a person to read. */
export function deleteDoneJobs(db: SqlDatabase, before: Date): Effect.Effect<void, unknown> {
  return db`
    DELETE FROM sync_jobs
    WHERE status = 'done' AND finished_at < ${before.getTime()}
  `.pipe(Effect.asVoid);
}

/** Every job of one name. Tests read it. */
export function jobsNamed(
  db: SqlDatabase,
  name: string,
): Effect.Effect<ReadonlyArray<JobRow>, unknown> {
  return db`
    SELECT * FROM sync_jobs WHERE name = ${name}
  `.pipe(
    Effect.flatMap(decodeJobs),
    Effect.map((rows) => rows.map(toJobRow)),
  );
}
