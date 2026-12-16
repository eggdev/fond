import type { SqlDatabase } from '@repo/sync/service/database';
import { Effect, Schema } from 'effect';

const OldestRow = Schema.Struct({ oldest: Schema.NullOr(Schema.Number) });
const BoundRow = Schema.Struct({
  organization_id: Schema.String,
  upto: Schema.NullOr(Schema.Number),
  head: Schema.NullOr(Schema.Number),
});
const DeletedEventRow = Schema.Struct({
  organization_id: Schema.String,
  transaction_id: Schema.NullOr(Schema.String),
  sync_id: Schema.Number,
  created_at: Schema.Number,
});

const decodeOldest = Schema.decodeUnknownEffect(Schema.Array(OldestRow));
const decodeBounds = Schema.decodeUnknownEffect(Schema.Array(BoundRow));
const decodeDeleted = Schema.decodeUnknownEffect(Schema.Array(DeletedEventRow));

/** The oldest sync ID that the log of an organization still holds, or 0 when it holds none. */
export function oldestOf(db: SqlDatabase, organizationId: string): Effect.Effect<number, unknown> {
  return db`
    SELECT min(sync_id) AS oldest FROM sync_events WHERE organization_id = ${organizationId}
  `.pipe(
    Effect.flatMap(decodeOldest),
    Effect.map((rows) => rows[0]?.oldest ?? 0),
  );
}

/**
 * Trims the log of each organization inside one SQLite transaction. It deletes
 * each event up to the newest one written before `before`, keeping the newest
 * event of each organization so its head stays right. Deleted transaction IDs
 * move to `sync_transactions` in the same transaction so repeated client sends
 * still apply once. Deleted records older than the oldest kept event are pruned.
 */
export function trimLog(db: SqlDatabase, before: Date) {
  const cutoffMs = before.getTime();
  return db.withTransaction(
    Effect.gen(function* () {
      const bounds = yield* db`
        SELECT
          organization_id,
          max(CASE WHEN created_at <= ${cutoffMs} THEN sync_id END) AS upto,
          max(sync_id) AS head
        FROM sync_events
        GROUP BY organization_id
      `.pipe(Effect.flatMap(decodeBounds));

      for (const bound of bounds) {
        if (bound.upto === null || bound.head === null) {
          continue;
        }
        const gone = yield* db`
          DELETE FROM sync_events
          WHERE organization_id = ${bound.organization_id}
            AND sync_id <= ${bound.upto}
            AND sync_id < ${bound.head}
          RETURNING organization_id, transaction_id, sync_id, created_at
        `.pipe(Effect.flatMap(decodeDeleted));

        for (const row of gone) {
          if (row.transaction_id !== null) {
            yield* db`
              INSERT INTO sync_transactions (organization_id, transaction_id, sync_id, created_at)
              VALUES (${row.organization_id}, ${row.transaction_id}, ${row.sync_id}, ${row.created_at})
              ON CONFLICT (organization_id, transaction_id) DO NOTHING
            `;
          }
        }
        const oldest = yield* oldestOf(db, bound.organization_id);
        if (oldest > 0) {
          yield* db`
            DELETE FROM sync_records
            WHERE organization_id = ${bound.organization_id}
              AND deleted = 1
              AND sync_id < ${oldest}
          `;
        }
      }
    }),
  );
}
