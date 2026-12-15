import type { SqlDatabase } from '@repo/sync/service/database';
import * as Protocol from '@repo/sync/types/protocol';
import type { Delta } from '@repo/sync/types/protocol';
import { Clock, Effect, Schema } from 'effect';

const ChangesCodec = Schema.fromJsonString(Schema.Array(Protocol.Change));
const GroupsCodec = Schema.fromJsonString(Schema.Array(Schema.String));

const SyncIdRow = Schema.Struct({ sync_id: Schema.Number });
const HeadRow = Schema.Struct({ head: Schema.NullOr(Schema.Number) });
const CounterRow = Schema.Struct({ next_sync_id: Schema.Number });
const GroupBeforeRow = Schema.Struct({
  model: Schema.String,
  record_id: Schema.String,
  groups: GroupsCodec,
  deleted: Schema.Number,
});
const EventQueryRow = Schema.Struct({
  organization_id: Schema.String,
  sync_id: Schema.Number,
  transaction_id: Schema.NullOr(Schema.String),
  changes: ChangesCodec,
});

const decodeSyncIds = Schema.decodeUnknownEffect(Schema.Array(SyncIdRow));
const decodeHeads = Schema.decodeUnknownEffect(Schema.Array(HeadRow));
const decodeCounters = Schema.decodeUnknownEffect(Schema.Array(CounterRow));
const decodeGroupsBefore = Schema.decodeUnknownEffect(Schema.Array(GroupBeforeRow));
const decodeEventRows = Schema.decodeUnknownEffect(Schema.Array(EventQueryRow));

/**
 * The sync ID of a transaction that the server applied, so a transaction that
 * a client sends again applies once. Its event holds it, or, once the trim
 * deleted that event, `sync_transactions` does. One statement reads both, so
 * a trim that runs at the same time cannot hide it.
 */
export function findTransaction(
  db: SqlDatabase,
  organizationId: string,
  transactionId: string,
): Effect.Effect<number | undefined, unknown> {
  return db`
    SELECT sync_id FROM sync_events
    WHERE organization_id = ${organizationId} AND transaction_id = ${transactionId}
    UNION ALL
    SELECT sync_id FROM sync_transactions
    WHERE organization_id = ${organizationId} AND transaction_id = ${transactionId}
    LIMIT 1
  `.pipe(
    Effect.flatMap(decodeSyncIds),
    Effect.map((rows) => rows[0]?.sync_id),
  );
}

/** One key for each record of an organization. */
const recordKey = (change: { readonly model: string; readonly id: string }) =>
  `${change.model}\u0000${change.id}`;

/** The groups of each record before this event, from its stored state. A deleted record had none. */
function groupsBefore(
  db: SqlDatabase,
  organizationId: string,
  changes: ReadonlyArray<Protocol.Change>,
) {
  const keys = [...new Map(changes.map((change) => [recordKey(change), change])).values()];
  if (keys.length === 0) {
    return Effect.succeed(new Map<string, ReadonlyArray<string>>());
  }
  return Effect.gen(function* () {
    const result = new Map<string, ReadonlyArray<string>>();
    for (const change of keys) {
      const raw = yield* db`
        SELECT model, record_id, groups, deleted
        FROM sync_records
        WHERE organization_id = ${organizationId}
          AND model = ${change.model}
          AND record_id = ${change.id}
      `;
      const rows = yield* decodeGroupsBefore(raw);
      const row = rows[0];
      if (row) {
        result.set(
          recordKey({ model: row.model, id: row.record_id }),
          row.deleted === 0 ? row.groups : [],
        );
      }
    }
    return result;
  });
}

/**
 * Each change with the groups that its record leaves: the groups it was in
 * before, and is not in after.
 */
function withLeft(
  changes: ReadonlyArray<Protocol.Change>,
  groups: Map<string, ReadonlyArray<string>>,
) {
  return changes.map((change): Protocol.Change => {
    const key = recordKey(change);
    const left = (groups.get(key) ?? []).filter((group) => !change.groups.includes(group));
    groups.set(key, change.action === 'delete' ? [] : change.groups);
    const { left: _given, ...rest } = change;
    return left.length ? { ...rest, left } : rest;
  });
}

/** Writes the last state of each record that the changes touch. The last change of a record wins. */
function saveRecords(
  db: SqlDatabase,
  organizationId: string,
  syncId: number,
  changes: ReadonlyArray<Protocol.Change>,
) {
  const last = new Map(changes.map((change) => [recordKey(change), change]));
  return Effect.forEach(
    [...last.values()],
    (change) =>
      db`
        INSERT INTO sync_records (organization_id, model, record_id, groups, sync_id, data, deleted)
        VALUES (
          ${organizationId},
          ${change.model},
          ${change.id},
          ${JSON.stringify(change.groups)},
          ${syncId},
          ${change.data === null ? null : JSON.stringify(change.data)},
          ${change.action === 'delete' ? 1 : 0}
        )
        ON CONFLICT (organization_id, model, record_id) DO UPDATE SET
          groups = excluded.groups,
          sync_id = excluded.sync_id,
          data = excluded.data,
          deleted = excluded.deleted
      `,
    { discard: true },
  );
}

/**
 * Appends one event. Run it inside the write transaction that wrote the
 * changes so two writes in one organization get sync IDs in commit order.
 */
export function appendEvent(
  db: SqlDatabase,
  organizationId: string,
  transactionId: string | null,
  given: ReadonlyArray<Protocol.Change>,
) {
  return Effect.gen(function* () {
    yield* db`
      INSERT INTO sync_counters (organization_id, next_sync_id)
      VALUES (${organizationId}, 1)
      ON CONFLICT (organization_id) DO NOTHING
    `;
    const counters = yield* db`
      SELECT next_sync_id FROM sync_counters WHERE organization_id = ${organizationId}
    `.pipe(Effect.flatMap(decodeCounters));
    const syncId = counters[0]?.next_sync_id ?? 1;
    yield* db`
      UPDATE sync_counters SET next_sync_id = ${syncId + 1}
      WHERE organization_id = ${organizationId}
    `;
    const changes = withLeft(given, yield* groupsBefore(db, organizationId, given));
    yield* saveRecords(db, organizationId, syncId, changes);
    const groups = [
      ...new Set(changes.flatMap((change) => [...change.groups, ...(change.left ?? [])])),
    ];
    const createdAt = yield* Clock.currentTimeMillis;
    yield* db`
      INSERT INTO sync_events (organization_id, sync_id, transaction_id, changes, groups, created_at)
      VALUES (
        ${organizationId},
        ${syncId},
        ${transactionId},
        ${JSON.stringify(changes)},
        ${JSON.stringify(groups)},
        ${createdAt}
      )
    `;
    return { syncId, changes };
  });
}

/**
 * Builds the state of each record from the events of the log, when the log
 * has events and no state yet.
 */
export function fillRecords(db: SqlDatabase) {
  return Effect.gen(function* () {
    const existing = yield* db`SELECT record_id FROM sync_records LIMIT 1`;
    if (existing.length > 0) {
      return;
    }
    const events = yield* db`
      SELECT organization_id, sync_id, transaction_id, changes
      FROM sync_events
      ORDER BY organization_id ASC, sync_id ASC
    `.pipe(Effect.flatMap(decodeEventRows));
    const latest = new Map<
      string,
      {
        organizationId: string;
        model: string;
        recordId: string;
        groups: ReadonlyArray<string>;
        syncId: number;
        data: Readonly<globalThis.Record<string, unknown>> | null;
        deleted: boolean;
      }
    >();
    for (const event of events) {
      for (const change of event.changes) {
        const key = `${event.organization_id}\u0000${change.model}\u0000${change.id}`;
        latest.set(key, {
          organizationId: event.organization_id,
          model: change.model,
          recordId: change.id,
          groups: change.groups,
          syncId: event.sync_id,
          data: change.data,
          deleted: change.action === 'delete',
        });
      }
    }
    yield* Effect.forEach(
      [...latest.values()],
      (row) =>
        db`
          INSERT INTO sync_records (organization_id, model, record_id, groups, sync_id, data, deleted)
          VALUES (
            ${row.organizationId},
            ${row.model},
            ${row.recordId},
            ${JSON.stringify(row.groups)},
            ${row.syncId},
            ${row.data === null ? null : JSON.stringify(row.data)},
            ${row.deleted ? 1 : 0}
          )
          ON CONFLICT (organization_id, model, record_id) DO NOTHING
        `,
      { discard: true },
    );
  });
}

/** The newest sync ID of an organization, or 0 when its log is empty. */
export function headOf(db: SqlDatabase, organizationId: string): Effect.Effect<number, unknown> {
  return db`
    SELECT max(sync_id) AS head FROM sync_events WHERE organization_id = ${organizationId}
  `.pipe(
    Effect.flatMap(decodeHeads),
    Effect.map((rows) => rows[0]?.head ?? 0),
  );
}

function toDeltas(rows: ReadonlyArray<typeof EventQueryRow.Type>): ReadonlyArray<Delta> {
  return rows.map((row) => ({
    syncId: row.sync_id,
    transactionId: row.transaction_id,
    changes: row.changes,
  }));
}

/**
 * Up to `limit` events after `lastSyncId` that touch `groups`, oldest first,
 * with every change they store.
 */
export function eventsAfter(
  db: SqlDatabase,
  organizationId: string,
  lastSyncId: number,
  groups: ReadonlySet<string>,
  limit: number,
) {
  const groupList = [...groups];
  if (groupList.length === 0) {
    const empty: ReadonlyArray<Delta> = [];
    return Effect.succeed({ deltas: empty, last: undefined, full: false });
  }
  return db`
    SELECT organization_id, sync_id, transaction_id, changes
    FROM sync_events
    WHERE organization_id = ${organizationId}
      AND sync_id > ${lastSyncId}
      AND EXISTS (
        SELECT 1 FROM json_each(sync_events.groups)
        WHERE ${db.in('value', groupList)}
      )
    ORDER BY sync_id ASC
    LIMIT ${limit}
  `.pipe(
    Effect.flatMap(decodeEventRows),
    Effect.map((rows) => ({
      deltas: toDeltas(rows),
      last: rows.at(-1)?.sync_id,
      full: rows.length === limit,
    })),
  );
}

/**
 * Up to `limit` events of an organization after `lastSyncId`, oldest first,
 * whatever their groups.
 */
export function eventsSince(
  db: SqlDatabase,
  organizationId: string,
  lastSyncId: number,
  limit: number,
) {
  return db`
    SELECT organization_id, sync_id, transaction_id, changes
    FROM sync_events
    WHERE organization_id = ${organizationId}
      AND sync_id > ${lastSyncId}
    ORDER BY sync_id ASC
    LIMIT ${limit}
  `.pipe(
    Effect.flatMap(decodeEventRows),
    Effect.map((rows) => ({
      deltas: toDeltas(rows),
      last: rows.at(-1)?.sync_id,
      full: rows.length === limit,
    })),
  );
}
