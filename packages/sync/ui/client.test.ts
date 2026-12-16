import { expect, test } from 'bun:test';

import * as ContractCommand from '@repo/sync/contract/command';
import * as Pool from '@repo/sync/runtime/pool';
import * as PoolState from '@repo/sync/testing/pool-state';
import * as Client from '@repo/sync/ui/client';
import { Deferred, Effect, Fiber, Stream } from 'effect';

const card = PoolState.testModel('Card', { id: 'string', title: 'string' });
const put = PoolState.testCommand('cards/put', { id: 'string', title: 'string' }, 'local');
const local = ContractCommand.localChange(put, (draft, input) => draft.put(card, input));
const makePool = () =>
  Pool.createPool(
    [local],
    { records: [card], commands: [put] },
    { stamps: PoolState.testStamps() },
  );

test('snapshot streams subscribe before reading and release the watcher when interrupted', async () => {
  let value = 'first';
  let stopCount = 0;
  let changed: () => void = () => {
    throw new Error(`Watcher not registered: ${value}`);
  };
  const seen: string[] = [];
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const first = yield* Deferred.make<null>();
        const second = yield* Deferred.make<null>();
        const fiber = yield* Client.watchSnapshot(
          () => value,
          (listener) => {
            changed = listener;
            value = 'registered';
            return () => {
              stopCount += 1;
            };
          },
        ).pipe(
          Stream.runForEach((next) =>
            Effect.gen(function* () {
              seen.push(next);
              yield* Deferred.succeed(seen.length === 1 ? first : second, null);
            }),
          ),
          Effect.forkScoped,
        );
        yield* Deferred.await(first);
        changed();
        value = 'updated';
        changed();
        yield* Deferred.await(second);
        yield* Fiber.interrupt(fiber);
      }),
    ),
  );
  expect(seen).toEqual(['registered', 'updated']);
  expect(stopCount).toBe(1);
});

test('the Effect command uses the same optimistic pool and stamps as the existing client', async () => {
  const pool = makePool();
  const id = await Effect.runPromise(
    Client.runCommand(put, { id: 'a', title: 'Draft' }).pipe(
      Effect.provide(Client.ClientSync.layer(pool)),
    ),
  );
  expect(id).toBe('id-1');
  expect(pool.get(card, 'a')?.title).toBe('Draft');
  const [ids, row, pending] = await Effect.runPromise(
    Effect.all([
      Stream.runCollect(Client.recordIds(card).pipe(Stream.take(1))),
      Stream.runCollect(Client.recordValue(card, 'a').pipe(Stream.take(1))),
      Stream.runCollect(Client.pendingTransaction(id).pipe(Stream.take(1))),
    ]).pipe(Effect.provide(Client.ClientSync.layer(pool))),
  );
  expect(ids).toEqual([['a']]);
  expect(row).toEqual([{ id: 'a', title: 'Draft' }]);
  expect(pending).toEqual([true]);
});

test('a rejected queued write rolls back through the record stream', async () => {
  const pool = makePool();
  const titles: (string | undefined)[] = [];
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const initial = yield* Deferred.make<null>();
        const added = yield* Deferred.make<null>();
        const rejected = yield* Deferred.make<null>();
        const fiber = yield* Client.recordValue(card, 'a').pipe(
          Stream.runForEach((row) =>
            Effect.gen(function* () {
              titles.push(row?.title);
              const observed = [initial, added, rejected][titles.length - 1];
              if (!observed) {
                throw new Error('The record emitted more updates than this journey expects.');
              }
              yield* Deferred.succeed(observed, null);
            }),
          ),
          Effect.forkScoped,
        );
        yield* Deferred.await(initial);
        const transactionId = yield* Client.runCommand(put, { id: 'a', title: 'Draft' });
        yield* Deferred.await(added);
        pool.settle([
          { transactionId, status: 'rejected', syncId: null, code: 'failed', reason: 'Refused' },
        ]);
        yield* Deferred.await(rejected);
        yield* Fiber.interrupt(fiber);
      }),
    ).pipe(Effect.provide(Client.ClientSync.layer(pool))),
  );
  expect(titles).toEqual([undefined, 'Draft', undefined]);
});
