import type { SqlDatabase } from '@repo/sync/service/database';
import type { Delta } from '@repo/sync/types/protocol';
import { Effect, Schema } from 'effect';

/** The key of the last record of a page. The next page starts after it. */
export type RecordCursor = { readonly model: string; readonly recordId: string };

const GroupsCodec = Schema.fromJsonString(Schema.Array(Schema.String));
const RecordDataCodec = Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown));

const LiveRecordRow = Schema.Struct({
  model: Schema.String,
  record_id: Schema.String,
  groups: GroupsCodec,
  sync_id: Schema.Number,
  data: Schema.NullOr(RecordDataCodec),
});
const decodeLiveRecords = Schema.decodeUnknownEffect(Schema.Array(LiveRecordRow));

/**
 * Up to `limit` live records of a group, after `after`, in the order of their
 * key. A deleted record is not read. A record that is also in a group of
 * `skip` is not read either, because the client gets it there.
 */
export function liveRecords(
  db: SqlDatabase,
  organizationId: string,
  group: string,
  skip: ReadonlySet<string>,
  after: RecordCursor | undefined,
  limit: number,
) {
  const skipList = [...skip];
  const conditions = [
    db`organization_id = ${organizationId}`,
    db`deleted = 0`,
    db`EXISTS (SELECT 1 FROM json_each(sync_records.groups) WHERE value = ${group})`,
  ];
  if (skipList.length > 0) {
    conditions.push(
      db`NOT EXISTS (SELECT 1 FROM json_each(sync_records.groups) WHERE ${db.in('value', skipList)})`,
    );
  }
  if (after) {
    conditions.push(db`(model, record_id) > (${after.model}, ${after.recordId})`);
  }
  return db`
    SELECT model, record_id, groups, sync_id, data
    FROM sync_records
    WHERE ${db.and(conditions)}
    ORDER BY model ASC, record_id ASC
    LIMIT ${limit}
  `.pipe(
    Effect.flatMap(decodeLiveRecords),
    Effect.map((rows) => {
      const last = rows.at(-1);
      return {
        deltas: rows.map((row): Delta => ({
          syncId: row.sync_id,
          transactionId: null,
          changes: [
            {
              model: row.model,
              id: row.record_id,
              action: 'upsert',
              data: row.data,
              groups: row.groups,
            },
          ],
        })),
        last: last ? { model: last.model, recordId: last.record_id } : undefined,
        full: rows.length === limit,
      };
    }),
  );
}
