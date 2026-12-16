import { BunHttpServer } from '@effect/platform-bun';
import type { Actors } from '@repo/identity/service/actors';
import * as Actor from '@repo/identity/testing/actor';
import * as Webhook from '@repo/notes/testing/webhook';
import * as RuntimeDatabase from '@repo/sync/runtime/database.server';
import { WakeSqlite } from '@repo/sync/runtime/wake.server';
import { Database } from '@repo/sync/service/database';
import type { Wake } from '@repo/sync/service/wake';
import type { SyncMessage } from '@repo/sync/types/protocol';
import { Deferred, Effect, Layer } from 'effect';
import { HttpServer } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import { Socket } from 'effect/socket';

import { api } from '@/server';
import * as Probe from '@/test/probe';

/**
 * The whole API and the probe package on a test HTTP server, over `database`,
 * with these actors. Each package's service gets its test version.
 */
function testApi<E, R>(
  database: Layer.Layer<Database | Wake, E, R>,
  actors: Layer.Layer<Actors> = Actor.ActorsTest(),
) {
  return api(database, [Probe.probeServer]).pipe(
    Layer.provide(actors),
    Layer.provide(Webhook.WebhookSignatureTest),
    Layer.provideMerge(BunHttpServer.layerTest),
  );
}

/** The whole API on a test HTTP server, over a fresh in-memory database, with these actors. */
export const testServerWith = (actors: Layer.Layer<Actors>) =>
  testApi(RuntimeDatabase.DatabaseSqlite(), actors);

/** The whole API on a test HTTP server, over a fresh in-memory database. */
export const testServer = testServerWith(Actor.ActorsTest());

/**
 * One process of the API over a database that the test provides, such as
 * `DatabaseTest()`. Each process gets its own wake over that database, so a
 * test can run two processes over one database, and reach the database too.
 * A test can give a wake of its own, such as one that cannot send.
 */
export const apiProcess = (wake = WakeSqlite) =>
  testApi(
    Layer.merge(
      Layer.effect(Database)(
        Effect.gen(function* () {
          return yield* Database;
        }),
      ),
      Layer.fresh(wake),
    ),
  );

/** The sync socket URL of the test server. */
export const syncUrl = HttpServer.addressFormattedWith((address) =>
  Effect.succeed(`${address.replace('http', 'ws')}/sync`),
);

/** An RPC client over a real socket. `userId` names the development actor of the connection. */
export function socketClient(url: string, userId?: string) {
  const constructor = Layer.succeed(Socket.WebSocketConstructor)(
    (target) => new WebSocket(target, { headers: userId ? { 'x-dev-user-id': userId } : {} }),
  );
  return RpcClient.layerProtocolSocket().pipe(
    Layer.provide(Socket.layerWebSocket(url)),
    Layer.provide(constructor),
    Layer.provide(RpcSerialization.layerJson),
  );
}

/**
 * An RPC client over a real socket, as `socketClient` gives, and the close
 * code of its first socket. `closed` waits for that close.
 */
export const watchedSocketClient = (url: string) =>
  Effect.gen(function* () {
    const code = yield* Deferred.make<number>();
    const constructor = Layer.succeed(Socket.WebSocketConstructor)((target) => {
      const socket = new WebSocket(target);
      socket.addEventListener('close', (event) => {
        Deferred.doneUnsafe(code, Effect.succeed(event.code));
      });
      return socket;
    });
    const client = RpcClient.layerProtocolSocket().pipe(
      Layer.provide(Socket.layerWebSocket(url)),
      Layer.provide(constructor),
      Layer.provide(RpcSerialization.layerJson),
    );
    return { client, code };
  });

/** The deltas of a message, for tests that only read deltas. */
export const deltasOnly = (message: SyncMessage) =>
  message._tag === 'Deltas' ? message.deltas : [];

/** Opens a socket to `url`. The effect that it returns gives the close code, even of a close before it runs. */
export const openSocket = (url: string) =>
  Effect.gen(function* () {
    const socket = new WebSocket(url);
    const code = new Promise<number>((resolve) => {
      socket.addEventListener('close', (event) => resolve(event.code));
    });
    yield* Effect.callback<true>((resume) => {
      socket.addEventListener('open', () => resume(Effect.succeed(true)));
    });
    return Effect.promise(() => code);
  });
