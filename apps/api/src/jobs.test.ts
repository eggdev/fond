import { expect, test } from 'bun:test';

import * as Protocol from '@repo/sync/types/protocol';
import { Deferred, Effect, Fiber, Stream } from 'effect';
import { HttpServer } from 'effect/http';
import { RpcClient } from 'effect/rpc';

import * as Socket from '@/test/socket';

test('a route commit reaches each client, and the job runner then sends the job it asked for', async () => {
  const models = await Effect.runPromise(
    Effect.gen(function* () {
      const address = yield* HttpServer.addressFormattedWith((value) => Effect.succeed(value));
      const url = `${address.replace('http', 'ws')}/sync`;
      return yield* Effect.gen(function* () {
        const rpc = yield* RpcClient.make(Protocol.SyncRpcs);
        const connected = yield* Deferred.make<boolean>();
        const reading = yield* rpc.Pull({ lastSyncId: 0, groups: ['space:general'] }).pipe(
          Stream.tap(() => Deferred.succeed(connected, true)),
          Stream.map(Socket.deltasOnly),
          Stream.flatMap((deltas) => Stream.fromIterable(deltas)),
          Stream.flatMap((delta) => Stream.fromIterable(delta.changes)),
          Stream.map((change) => change.model),
          Stream.take(2),
          Stream.runCollect,
          Effect.forkChild,
        );
        // The first message comes after the subscription, so the route's item cannot be missed.
        yield* Deferred.await(connected);
        const response = yield* Effect.promise(() =>
          fetch(`${address}/probe/items`, {
            method: 'POST',
            body: JSON.stringify({
              eventId: 'evt-api',
              organizationId: 'org-test',
              spaceId: 'general',
              title: 'Imported',
            }),
          }),
        );
        expect(response.status).toBe(200);
        return yield* Fiber.join(reading).pipe(Effect.timeout('5 seconds'));
      }).pipe(Effect.scoped, Effect.provide(Socket.socketClient(url)));
    }).pipe(Effect.provide(Socket.testServer)),
  );
  // The probe package's route writes an item, and its job marks the item after the commit.
  expect(models).toEqual(['Item', 'ItemMark']);
}, 15_000);
