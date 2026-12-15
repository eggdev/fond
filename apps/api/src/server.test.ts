import { expect, test } from 'bun:test';

import * as ServiceSessions from '@repo/sync/service/sessions';
import * as Protocol from '@repo/sync/types/protocol';
import { Deferred, Effect, Fiber, Stream } from 'effect';
import { HttpServer } from 'effect/http';
import { RpcClient } from 'effect/rpc';

import * as Socket from '@/test/socket';

test('the sender gets the delta of its own transaction over the socket', async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const url = yield* HttpServer.addressFormattedWith((address) =>
        Effect.succeed(`${address.replace('http', 'ws')}/sync`),
      );
      return yield* Effect.gen(function* () {
        const rpc = yield* RpcClient.make(Protocol.SyncRpcs);
        const connected = yield* Deferred.make<boolean>();
        const reading = yield* rpc.Pull({ lastSyncId: 0, groups: ['space:general'] }).pipe(
          Stream.tap(() => Deferred.succeed(connected, true)),
          Stream.map(Socket.deltasOnly),
          Stream.filter((deltas) => deltas.length > 0),
          Stream.take(1),
          Stream.runCollect,
          Effect.forkChild,
        );
        // The first message comes after the subscription, so the push cannot be missed.
        yield* Deferred.await(connected);
        const outcomes = yield* rpc.Push({
          transactions: [
            {
              id: 't1',
              command: 'access/create-space',
              input: { id: 'design', name: 'Design', at: '2026-10-28T12:00:00.000Z' },
            },
            {
              id: 't2',
              command: 'access/join-space',
              input: { spaceId: 'missing', at: '2026-10-28T12:00:00.000Z' },
            },
          ],
        });
        const [deltas] = yield* Fiber.join(reading);
        return { outcomes, deltas };
      }).pipe(Effect.scoped, Effect.provide(Socket.socketClient(url)));
    }).pipe(Effect.provide(Socket.testServer)),
  );
  expect(result.outcomes.map((outcome) => outcome.status)).toEqual(['accepted', 'rejected']);
  expect(result.deltas?.[0]?.transactionId).toBe('t1');
  expect(result.deltas?.[0]?.changes[0]).toMatchObject({
    model: 'Space',
    id: 'design',
    data: { name: 'Design' },
  });
});

/** A create-space transaction with the space ID in its transaction ID. */
const create = (id: string) => ({
  id: `t-${id}`,
  command: 'access/create-space',
  input: { id, name: id, at: '2026-10-28T12:00:00.000Z' },
});

test('another client gets the first delta live, and no copy of it', async () => {
  const received = await Effect.runPromise(
    Effect.gen(function* () {
      const url = yield* HttpServer.addressFormattedWith((address) =>
        Effect.succeed(`${address.replace('http', 'ws')}/sync`),
      );
      const send = (id: string) =>
        Effect.gen(function* () {
          const rpc = yield* RpcClient.make(Protocol.SyncRpcs);
          return yield* rpc.Push({ transactions: [create(id)] });
        }).pipe(Effect.scoped, Effect.provide(Socket.socketClient(url)));
      return yield* Effect.gen(function* () {
        const rpc = yield* RpcClient.make(Protocol.SyncRpcs);
        const connected = yield* Deferred.make<boolean>();
        // Read up to a second space. Events arrive in order, so a copy of the
        // first delta would show up before the second one.
        const reading = yield* rpc.Pull({ lastSyncId: 0, groups: ['space:general'] }).pipe(
          Stream.tap(() => Deferred.succeed(connected, true)),
          Stream.map(Socket.deltasOnly),
          Stream.filter((deltas) => deltas.length > 0),
          Stream.takeUntil((deltas) => deltas.some((delta) => delta.transactionId === 't-s2')),
          Stream.runCollect,
          Effect.forkChild,
        );
        yield* Deferred.await(connected);
        yield* send('s1');
        yield* send('s2');
        return yield* Fiber.join(reading).pipe(Effect.timeout('2 seconds'));
      }).pipe(Effect.scoped, Effect.provide(Socket.socketClient(url)));
    }).pipe(Effect.provide(Socket.testServer)),
  );
  expect(received.flat().map((delta) => delta.transactionId)).toEqual(['t-s1', 't-s2']);
});

test('a sign-out closes each socket of the user with code 4401', async () => {
  const result = await Effect.runPromise(
    Effect.gen(function* () {
      const url = yield* HttpServer.addressFormattedWith((address) =>
        Effect.succeed(`${address.replace('http', 'ws')}/sync`),
      );
      const socket = new WebSocket(url);
      const closed = Effect.callback<number>((resume) => {
        socket.addEventListener('close', (event) => resume(Effect.succeed(event.code)));
      });
      yield* Effect.callback<true>((resume) => {
        socket.addEventListener('open', () => resume(Effect.succeed(true)));
      });
      const sessions = yield* ServiceSessions.Sessions;
      const ended = yield* sessions.end('user-test');
      return { ended, code: yield* closed };
    }).pipe(Effect.provide(Socket.testServer)),
  );
  expect(result).toEqual({ ended: { closed: 1, othersTold: true }, code: 4401 });
});

test('a socket request from an origin that SYNC_ORIGINS does not list gets 403', async () => {
  const statuses = await Effect.runPromise(
    Effect.gen(function* () {
      const url = yield* HttpServer.addressFormattedWith((address) =>
        Effect.succeed(`${address}/sync`),
      );
      const upgrade = {
        connection: 'Upgrade',
        upgrade: 'websocket',
        'sec-websocket-version': '13',
      };
      const key = { 'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==' };
      // A refused origin gets a plain 403 response, so `fetch` returns.
      const refused = yield* Effect.promise(() =>
        fetch(url, { headers: { ...upgrade, ...key, origin: 'https://evil.example' } }).then(
          (response) => response.status,
        ),
      );
      // An allowed origin upgrades, and an upgraded connection never ends a
      // `fetch`. A real socket shows the upgrade, then closes.
      const opened = yield* Effect.promise(
        () =>
          new Promise<boolean>((resolve) => {
            const socket = new WebSocket(url.replace('http', 'ws'), {
              headers: { origin: 'http://localhost:5173' },
            });
            socket.addEventListener('open', () => {
              socket.close();
              resolve(true);
            });
            socket.addEventListener('error', () => resolve(false));
          }),
      );
      return [refused, opened] as const;
    }).pipe(Effect.provide(Socket.testServer)),
  );
  expect(statuses[0]).toBe(403);
  expect(statuses[1]).toBe(true);
});

test('a pull from a sync ID past the log end fails with ServerBehind, as after a restore', async () => {
  const failure = await Effect.runPromise(
    Effect.gen(function* () {
      const url = yield* HttpServer.addressFormattedWith((address) =>
        Effect.succeed(`${address.replace('http', 'ws')}/sync`),
      );
      return yield* Effect.gen(function* () {
        const rpc = yield* RpcClient.make(Protocol.SyncRpcs);
        return yield* rpc.Pull({ lastSyncId: 99, groups: [] }).pipe(Stream.runCollect, Effect.flip);
      }).pipe(Effect.scoped, Effect.provide(Socket.socketClient(url)));
    }).pipe(Effect.provide(Socket.testServer)),
  );
  expect(failure).toMatchObject({ _tag: 'ServerBehind', head: 0 });
});
