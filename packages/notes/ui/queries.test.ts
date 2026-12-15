import { expect, test } from 'bun:test';

import * as Notes from '@repo/notes/contract/notes';
import { notesClient } from '@repo/notes/runtime/client';
import { Note } from '@repo/notes/ui/note';
import { NoteIds } from '@repo/notes/ui/note-ids';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Deferred, Effect, Fiber, Layer, Stream } from 'effect';
import { AsyncResult } from 'effect/reactivity';
import { Query } from 'effect/ui';

test('Effect UI stream queries follow optimistic creates, renames and rejection rollback', async () => {
  const pool = Pool.createPool(notesClient.localChanges, notesClient.contract, {
    stamps: PoolState.testStamps(),
  });
  const queryLayers = Layer.merge(NoteIds.layer, Note.layer).pipe(
    Layer.provide(Client.ClientSync.layer(pool)),
  );
  const seen: (string | undefined)[] = [];
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const initial = yield* Deferred.make<null>();
        const created = yield* Deferred.make<null>();
        const renamed = yield* Deferred.make<null>();
        const rejected = yield* Deferred.make<null>();
        const fiber = yield* Note.changes({ id: 'n1' }).pipe(
          Stream.runForEach((result) =>
            Effect.gen(function* () {
              if (!AsyncResult.isSuccess(result)) {
                return;
              }
              seen.push(result.value?.title);
              const next = [initial, created, renamed, rejected][seen.length - 1];
              if (next === undefined) {
                throw new Error('The query emitted more results than expected.');
              }
              yield* Deferred.succeed(next, null);
            }),
          ),
          Effect.forkScoped,
        );
        yield* Deferred.await(initial);
        pool.run(Notes.createNote, { id: 'n1', spaceId: 'general', title: 'Draft' });
        yield* Deferred.await(created);
        expect(yield* NoteIds.get({ spaceId: 'general' })).toEqual(['n1']);
        expect(yield* NoteIds.get({ spaceId: 'other' })).toEqual([]);
        const renameId = pool.run(Notes.renameNote, { id: 'n1', title: 'Updated' });
        yield* Deferred.await(renamed);
        pool.settle([
          {
            transactionId: renameId,
            status: 'rejected',
            syncId: null,
            reason: 'Refused',
            code: 'failed',
          },
        ]);
        yield* Deferred.await(rejected);
        yield* Fiber.interrupt(fiber);
      }),
    ).pipe(Effect.provide(Layer.merge(queryLayers, Query.layer()))),
  );
  expect(seen).toEqual([undefined, 'Draft', 'Updated', 'Draft']);
  expect(pool.get(Notes.noteRecord, 'n1')?.title).toBe('Draft');
});
