import * as Access from '@repo/access/contract/access';
import * as Notes from '@repo/notes/contract/notes';
import * as Client from '@repo/sync/ui/client';
import type { ClientSync } from '@repo/sync/ui/client';
import { Array, Clock, Effect, Schema, Stream } from 'effect';
import type { Layer } from 'effect';
import { Query } from 'effect/ui';

export const Change = Schema.Union([
  Schema.Struct({ kind: Schema.Literal('new'), title: Schema.String }),
  Schema.Struct({ kind: Schema.Literal('edit'), id: Schema.String, title: Schema.String }),
  Schema.Struct({ kind: Schema.Literal('delete'), id: Schema.String }),
]);
const Failure = Schema.Struct({
  transactionId: Schema.String,
  actorKey: Schema.String,
  spaceId: Schema.String,
  change: Change,
});
const isFailure = Schema.is(Failure);

const Collection = Schema.Struct({
  actorKey: Schema.String,
  available: Schema.Boolean,
  spaceName: Schema.String,
  now: Schema.Number,
  rows: Schema.Array(Schema.declare(Notes.noteRecord.is)),
  failures: Schema.Array(Failure),
});

export function canReadSpace(pool: Client.SyncClient, spaceId: string) {
  return (
    spaceId === Access.generalSpaceId ||
    (pool.get(Access.spaceRecord, spaceId) !== undefined &&
      Array.isReadonlyArrayNonEmpty(
        pool.ids(Access.membershipRecord, undefined, { field: 'spaceId', equals: spaceId }),
      ))
  );
}

/** Membership, retry input and rows come from one snapshot, including rejection rollback. */
function readCollection(pool: Client.SyncClient, spaceId: string) {
  const actorKey = pool.actorKey();
  const space = pool.get(Access.spaceRecord, spaceId);
  const available = canReadSpace(pool, spaceId);
  const where = { field: 'spaceId', equals: spaceId } as const;
  const ids = available
    ? pool.ids(Notes.noteRecord, { by: 'createdAt', direction: 'desc' }, where)
    : [];
  const rows = Array.map(ids, (id) => pool.get(Notes.noteRecord, id)).filter(
    (note) => note !== undefined,
  );

  return {
    actorKey,
    available,
    spaceName: spaceId === Access.generalSpaceId ? 'General' : (space?.name ?? 'Space unavailable'),
    rows,
    failures: available
      ? Array.filter(
          Array.filter(pool.refusedInputs(), isFailure),
          (failure) => failure.spaceId === spaceId && failure.actorKey === actorKey,
        )
      : [],
  };
}

/** Search follows title changes even when a rename leaves every ID in the same place. */
export class NoteRows extends Query.StreamService<NoteRows>()('notes/NoteRows', {
  args: { spaceId: Schema.String },
  success: Collection,
  idleTimeToLive: '0 seconds',
}) {
  static readonly layer: Layer.Layer<NoteRows, never, ClientSync> = this.toLayer(
    Effect.map(
      Client.ClientSync,
      (pool) =>
        ({ spaceId }: { spaceId: string }) =>
          Client.watchSnapshot(
            () => readCollection(pool, spaceId),
            (changed) => {
              const stopNotes = pool.watchModel(Notes.noteRecord, changed);
              const stopSpace = pool.watchRecord(Access.spaceRecord, spaceId, changed);
              const stopMembership = pool.watchModel(Access.membershipRecord, changed);
              // A refusal or account change can leave all records identical.
              let actorKey = pool.actorKey();
              let failures = pool.refusedInputs();
              const stopSession = pool.onChange(() => {
                const next = pool.actorKey();
                if (next !== actorKey || failures !== pool.refusedInputs()) {
                  actorKey = next;
                  failures = pool.refusedInputs();
                  changed();
                }
              });
              return () => {
                stopNotes();
                stopSpace();
                stopMembership();
                stopSession();
              };
            },
          ).pipe(
            Stream.changesWith(
              (a, b) =>
                a.actorKey === b.actorKey &&
                a.available === b.available &&
                a.spaceName === b.spaceName &&
                a.failures.length === b.failures.length &&
                Array.every(a.failures, (entry, i) => entry === b.failures[i]) &&
                a.rows.length === b.rows.length &&
                Array.every(a.rows, (row, i) => row === b.rows[i]),
            ),
            Stream.mapEffect((collection) =>
              Effect.map(Clock.currentTimeMillis, (now) => ({ ...collection, now })),
            ),
          ),
    ),
  );
}
