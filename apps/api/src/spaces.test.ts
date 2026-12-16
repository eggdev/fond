import { expect, test } from 'bun:test';

import * as Protocol from '@repo/sync/types/protocol';
import type { SyncMessage } from '@repo/sync/types/protocol';
import { Deferred, Effect, Fiber, Stream } from 'effect';
import type { Scope } from 'effect';
import { RpcClient } from 'effect/rpc';

import * as Socket from '@/test/socket';

const at = '2026-10-28T12:00:00.000Z';

/** An item of the probe package, in a space. */
const item = (id: string, spaceId: string) => ({
  id: `t-${id}`,
  command: 'probe/add-item',
  input: { id, spaceId, title: id },
});

/** The changes in one message. A Groups message holds none outside its backfill. */
const changesOf = (message: SyncMessage) =>
  message._tag === 'Deltas' ? message.deltas.flatMap((delta) => delta.changes) : [];

/** A short form of each message: the records it adds, or the loaded groups and the backfill. */
function summary(message: SyncMessage) {
  if (message._tag === 'Deltas') {
    return `deltas ${message.deltas.flatMap((delta) => delta.changes.map((change) => change.id)).join(',')}`;
  }
  const backfill = message.backfill.flatMap((delta) => delta.changes.map((change) => change.id));
  return message._tag === 'Page'
    ? `page ${message.group} backfill ${backfill.join(',')}`
    : `groups ${message.loaded.toSorted().join(',')} backfill ${backfill.join(',')}`;
}

test('two users in different spaces get only the records of their groups', async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const url = yield* Socket.syncUrl;
      const asUser = <A, E>(
        userId: string,
        body: Effect.Effect<A, E, RpcClient.Protocol | Scope.Scope>,
      ) => body.pipe(Effect.scoped, Effect.provide(Socket.socketClient(url, userId)));
      const push = (userId: string, transaction: ReturnType<typeof item> | object) =>
        asUser(
          userId,
          Effect.flatMap(RpcClient.make(Protocol.SyncRpcs), (rpc) =>
            rpc.Push({ transactions: [transaction as never] }),
          ),
        );
      // User A makes a space before user B connects.
      yield* push('user-a', {
        id: 't-space',
        command: 'access/create-space',
        input: { id: 'design', name: 'Design', at },
      });
      // The mark is a job that runs after each item. Wait until user A, a
      // member of design, sees the mark of the secret item, so it is in B's backfill every time.
      const countWritten = asUser(
        'user-a',
        Effect.gen(function* () {
          const rpc = yield* RpcClient.make(Protocol.SyncRpcs);
          yield* rpc.Pull({ lastSyncId: 0, groups: ['space:design'] }).pipe(
            Stream.takeUntil((message) =>
              changesOf(message).some(
                (change) => change.model === 'ItemMark' && change.id === 'mark:secret',
              ),
            ),
            Stream.runDrain,
            Effect.timeout('3 seconds'),
          );
        }),
      );
      return yield* asUser(
        'user-b',
        Effect.gen(function* () {
          const rpc = yield* RpcClient.make(Protocol.SyncRpcs);
          const connected = yield* Deferred.make<boolean>();
          const sawHello = yield* Deferred.make<boolean>();
          const sawJoin = yield* Deferred.make<boolean>();
          const reading = yield* rpc
            .Pull({ lastSyncId: 0, groups: ['space:general', 'space:design'] })
            .pipe(
              Stream.tap((message) =>
                Effect.gen(function* () {
                  yield* Deferred.succeed(connected, true);
                  const changes = changesOf(message);
                  if (changes.some((change) => change.id === 'hello')) {
                    yield* Deferred.succeed(sawHello, true);
                  }
                  if (changes.some((change) => change.model === 'Membership')) {
                    yield* Deferred.succeed(sawJoin, true);
                  }
                }),
              ),
              Stream.takeUntil(
                (message) => message._tag === 'Groups' && message.loaded.includes('space:design'),
              ),
              Stream.runCollect,
              Effect.forkChild,
            );
          // The first message comes after the subscription, so no later push can be missed.
          yield* Deferred.await(connected);
          yield* push('user-a', item('secret', 'design'));
          yield* push('user-a', item('hello', 'general'));
          // Events arrive in order, so B has seen the secret item's event once hello arrives.
          yield* Deferred.await(sawHello);
          yield* countWritten;
          const refused = yield* rpc.Load({ group: 'space:design' }).pipe(Effect.flip);
          yield* push('user-b', {
            id: 't-join',
            command: 'access/join-space',
            input: { spaceId: 'design', at },
          });
          // The membership change makes the server ask access again, so B may load design.
          yield* Deferred.await(sawJoin);
          yield* rpc.Load({ group: 'space:design' });
          const messages = yield* Fiber.join(reading).pipe(Effect.timeout('3 seconds'));
          return { refused, messages };
        }),
      );
    }).pipe(Effect.provide(Socket.testServer)),
  );
  expect(result.refused).toMatchObject({ _tag: 'GroupNotAllowed', group: 'space:design' });
  const summaries = result.messages.map(summary);
  // B loads its organization, its user group and the general space. It may not load design.
  // The first message holds the snapshot of those groups: the space record.
  expect(summaries[0]).toBe('groups org:org-test,space:general,user:user-b backfill design');
  // B sees the space record and the general item, never the design item while outside.
  const seen = result.messages
    .slice(0, -1)
    .flatMap((message) =>
      (message._tag === 'Deltas' ? message.deltas : message.backfill).flatMap((delta) =>
        delta.changes.map((change) => change.id),
      ),
    );
  expect(seen).toContain('design');
  expect(seen).toContain('hello');
  expect(seen).not.toContain('secret');
  // After B joins, loading design sends the last state of each record of the
  // group as the backfill: the secret item and its mark.
  expect(summaries.at(-1)).toBe(
    'groups org:org-test,space:design,space:general,user:user-b backfill secret,mark:secret',
  );
});
