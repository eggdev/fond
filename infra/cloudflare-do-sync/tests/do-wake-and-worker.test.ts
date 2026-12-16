import { describe, expect, test } from 'bun:test';

import { Context, Deferred, Effect, Fiber, Layer, Stream } from 'effect';

import type {
  AssetsFetcher,
  DurableObjectIdLike,
  DurableObjectNamespaceLike,
  DurableObjectStubLike,
  R2Bucket,
  R2ObjectBody,
  WebSocketLike,
} from '../src/do-sql-storage.ts';
import { layerDoSqlite } from '../src/do-sqlite-client.ts';
import { WakeDo, layerDoWake } from '../src/do-wake.ts';
import type { WakeDoSignal } from '../src/do-wake.ts';
import {
  HouseholdSyncDO,
  INTERNAL_HOUSEHOLD_HEADER,
  INTERNAL_USER_HEADER,
  createHouseholdWorkerHandler,
  isPrivateR2Key,
  resolveSanitizedMotionKey,
} from '../src/household-do.ts';
import type { HouseholdWorkerEnv } from '../src/household-do.ts';
import * as SqlClient from 'effect/sql/SqlClient';
import { FakeDurableObjectStorage } from './fake-do-storage.ts';

describe('WakeDo', () => {
  test('sendOnCommit wakes sibling listeners strictly after commit, never wakes self, and never wakes on rollback', async () => {
    const storage = new FakeDurableObjectStorage();
    const broadcasted: Array<WakeDoSignal> = [];

    try {
      const result = await Effect.runPromise(
        Effect.gen(function* () {
          const db = yield* SqlClient.SqlClient;
          const sender = Context.get(
            yield* Layer.build(
              Layer.fresh(
                layerDoWake(storage, {
                  onBroadcast: (signal) => {
                    broadcasted.push(signal);
                  },
                }),
              ),
            ),
            WakeDo,
          );
          const hearer = Context.get(
            yield* Layer.build(Layer.fresh(layerDoWake(storage))),
            WakeDo,
          );

          const selfHeard: Array<WakeDoSignal> = [];
          const selfFiber = yield* sender.signals.pipe(
            Stream.runForEach((signal) =>
              Effect.sync(() => {
                selfHeard.push(signal);
              }),
            ),
            Effect.forkChild,
          );

          const listening = yield* Deferred.make<true>();
          const reading = yield* hearer.signals.pipe(
            Stream.flatMap((signal) =>
              Stream.fromIterable(signal.kind === 'commit' ? [signal.organizationId] : []),
            ),
            Stream.tap((id) => (id === 'probe' ? Deferred.succeed(listening, true) : Effect.void)),
            Stream.filter((id) => id !== 'probe'),
            Stream.takeUntil((id) => id === 'kept'),
            Stream.runCollect,
            Effect.forkChild,
          );

          const sendInTx = (organizationId: string, after: Effect.Effect<void, string>) =>
            db.withTransaction(
              sender
                .sendOnCommit(db, { kind: 'commit', organizationId })
                .pipe(Effect.andThen(after)),
            );

          // Wait until sibling subscription fiber is attached
          yield* sendInTx('probe', Effect.void).pipe(
            Effect.andThen(Deferred.await(listening).pipe(Effect.timeout('100 millis'))),
            Effect.retry({ times: 20 }),
          );

          broadcasted.length = 0;

          // Rolled-back transaction must NOT wake sibling OR broadcast
          yield* Effect.flip(sendInTx('rolled-back', Effect.fail('rollback')));
          expect(broadcasted).toEqual([]);

          // Committed transaction wakes sibling AND broadcasts
          yield* sendInTx('kept', Effect.void);

          const heard = yield* Fiber.join(reading).pipe(Effect.timeout('5 seconds'));
          yield* Fiber.interrupt(selfFiber);

          return { heard, selfHeard };
        }).pipe(Effect.scoped, Effect.provide(layerDoSqlite(storage))),
      );

      expect(result.heard).toEqual(['kept']);
      expect(result.selfHeard).toEqual([]);
      expect(broadcasted).toEqual([{ kind: 'commit', organizationId: 'kept' }]);
    } finally {
      storage.close();
    }
  });
});

function makeR2Object(key: string, bodyText: string): R2ObjectBody {
  const bytes = new TextEncoder().encode(bodyText);
  return {
    key,
    size: bytes.byteLength,
    etag: `"etag-${key}"`,
    httpMetadata: { contentType: 'application/json; charset=utf-8' },
    body: new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes);
        controller.close();
      },
    }),
    text: async () => bodyText,
    json: async () => JSON.parse(bodyText),
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  };
}

function makeTestEnv() {
  const doRequests: Array<{
    householdName: string;
    url: string;
    upgrade: string | null;
    householdHeader: string | null;
    userHeader: string | null;
    spoofedHeader: string | null;
  }> = [];
  const r2Gets: Array<string> = [];
  const assetRequests: Array<string> = [];

  const r2Objects = new Map<string, string>([
    [
      'motions/sanitized/back-squat.json',
      JSON.stringify({ id: 'back-squat', name: 'Back Squat', cues: ['Brace core'] }),
    ],
    [
      'sources/mobility-bundle/raw.json',
      JSON.stringify({ secret: 'must-never-be-served' }),
    ],
    [
      'sources/sugarwod-catalyst/raw.json',
      JSON.stringify({ secret: 'must-never-be-served' }),
    ],
    [
      'motions/sanitized/back-squat_source.json',
      JSON.stringify({ secret: 'must-never-be-served' }),
    ],
  ]);

  const namespace: DurableObjectNamespaceLike = {
    idFromName(name: string): DurableObjectIdLike {
      return {
        name,
        toString: () => `do:${name}`,
      };
    },
    get(id: DurableObjectIdLike): DurableObjectStubLike {
      return {
        id,
        async fetch(input: Request | string): Promise<Response> {
          const req = typeof input === 'string' ? new Request(input) : input;
          doRequests.push({
            householdName: id.name ?? id.toString(),
            url: req.url,
            upgrade: req.headers.get('upgrade'),
            householdHeader: req.headers.get(INTERNAL_HOUSEHOLD_HEADER),
            userHeader: req.headers.get(INTERNAL_USER_HEADER),
            spoofedHeader: req.headers.get('x-fond-spoofed'),
          });
          return new Response(
            JSON.stringify({
              routedTo: id.name,
              path: new URL(req.url).pathname,
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          );
        },
      };
    },
  };

  const r2: R2Bucket = {
    async get(key: string): Promise<R2ObjectBody | null> {
      r2Gets.push(key);
      const body = r2Objects.get(key);
      return body === undefined ? null : makeR2Object(key, body);
    },
  };

  const assets: AssetsFetcher = {
    async fetch(input: Request | string): Promise<Response> {
      const req = typeof input === 'string' ? new Request(input) : input;
      assetRequests.push(new URL(req.url).pathname);
      return new Response('<html>apps/web</html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    },
  };

  const env: HouseholdWorkerEnv = {
    HOUSEHOLD_SYNC: namespace,
    FOND_DATA: r2,
    ASSETS: assets,
  };

  return { env, doRequests, r2Gets, assetRequests };
}

describe('createHouseholdWorkerHandler & R2 privacy guards', () => {
  const worker = createHouseholdWorkerHandler({
    authenticate: (request) => {
      const auth = request.headers.get('authorization');
      if (auth === 'Bearer token-household-a') {
        return { householdId: 'household-a', userId: 'user-1' };
      }
      if (auth === 'Bearer token-household-b') {
        return { householdId: 'household-b', userId: 'user-2' };
      }
      return null;
    },
  });

  test('isPrivateR2Key and resolveSanitizedMotionKey reject traversal and raw source paths', () => {
    expect(isPrivateR2Key('sources/mobility-bundle/item.json')).toBe(true);
    expect(isPrivateR2Key('sources/sugarwod-catalyst/item.json')).toBe(true);
    expect(isPrivateR2Key('motions/sanitized/squat_source.json')).toBe(true);
    expect(isPrivateR2Key('motions/sanitized/../sources/mobility-bundle')).toBe(true);
    expect(isPrivateR2Key('motions/sanitized/back-squat.json')).toBe(false);

    expect(resolveSanitizedMotionKey('https://fond.app/media/motions/back-squat')).toBe(
      'motions/sanitized/back-squat.json',
    );
    expect(
      resolveSanitizedMotionKey('https://fond.app/media/motions/sources/mobility-bundle'),
    ).toBeNull();
    expect(
      resolveSanitizedMotionKey('https://fond.app/media/motions/sources/sugarwod-catalyst'),
    ).toBeNull();
    expect(
      resolveSanitizedMotionKey('https://fond.app/media/motions/..%2Fsources%2Fmobility-bundle'),
    ).toBeNull();
    expect(
      resolveSanitizedMotionKey('https://fond.app/media/motions/back-squat_source'),
    ).toBeNull();
  });

  test('routes authenticated /api/* and /sync WebSocket upgrade to the right household DO and strips spoofed headers', async () => {
    const { env, doRequests } = makeTestEnv();

    const apiResp = await worker.fetch(
      new Request('https://fond.app/api/workouts', {
        headers: {
          authorization: 'Bearer token-household-a',
          'x-fond-household-id': 'evil-other-household',
          'x-fond-spoofed': 'inject',
        },
      }),
      env,
    );
    expect(apiResp.status).toBe(200);
    expect(await apiResp.json()).toEqual({ routedTo: 'household-a', path: '/api/workouts' });

    const syncResp = await worker.fetch(
      new Request('https://fond.app/sync', {
        headers: {
          authorization: 'Bearer token-household-b',
          upgrade: 'websocket',
        },
      }),
      env,
    );
    expect(syncResp.status).toBe(200);
    expect(await syncResp.json()).toEqual({ routedTo: 'household-b', path: '/sync' });

    expect(doRequests).toEqual([
      {
        householdName: 'household-a',
        url: 'https://fond.app/api/workouts',
        upgrade: null,
        householdHeader: 'household-a',
        userHeader: 'user-1',
        spoofedHeader: null,
      },
      {
        householdName: 'household-b',
        url: 'https://fond.app/sync',
        upgrade: 'websocket',
        householdHeader: 'household-b',
        userHeader: 'user-2',
        spoofedHeader: null,
      },
    ]);
  });

  test('rejects unauthenticated /api/*, /sync, and /media/* requests with 401', async () => {
    const { env, doRequests, r2Gets } = makeTestEnv();

    for (const url of [
      'https://fond.app/api/workouts',
      'https://fond.app/sync',
      'https://fond.app/media/motions/back-squat',
    ]) {
      const resp = await worker.fetch(new Request(url), env);
      expect(resp.status).toBe(401);
    }

    expect(doRequests).toEqual([]);
    expect(r2Gets).toEqual([]);
  });

  test('serves sanitized motion JSON from private R2 and blocks private sources, traversal, and *_source keys with 403', async () => {
    const { env, r2Gets } = makeTestEnv();

    // Valid sanitized motion
    const okResp = await worker.fetch(
      new Request('https://fond.app/media/motions/back-squat', {
        headers: { authorization: 'Bearer token-household-a' },
      }),
      env,
    );
    expect(okResp.status).toBe(200);
    expect(okResp.headers.get('cache-control')).toContain('private');
    expect(okResp.headers.get('x-content-type-options')).toBe('nosniff');
    expect(await okResp.json()).toEqual({
      id: 'back-squat',
      name: 'Back Squat',
      cues: ['Brace core'],
    });
    expect(r2Gets).toEqual(['motions/sanitized/back-squat.json']);

    // Missing sanitized motion -> 404
    const missingResp = await worker.fetch(
      new Request('https://fond.app/media/motions/unknown-motion', {
        headers: { authorization: 'Bearer token-household-a' },
      }),
      env,
    );
    expect(missingResp.status).toBe(404);

    r2Gets.length = 0;

    // Blocked private paths & traversal attempts -> 403 and NEVER touch R2!
    const forbiddenUrls = [
      'https://fond.app/media/sources/mobility-bundle/raw.json',
      'https://fond.app/media/sources/sugarwod-catalyst/raw.json',
      'https://fond.app/media/motions/sources/mobility-bundle',
      'https://fond.app/media/motions/sources/sugarwod-catalyst',
      'https://fond.app/media/motions/../sources/mobility-bundle/raw.json',
      'https://fond.app/media/motions/%2e%2e%2fsources%2fmobility-bundle',
      'https://fond.app/media/motions/back-squat_source',
      'https://fond.app/media/motions/back-squat_source.json',
    ];

    for (const url of forbiddenUrls) {
      const resp = await worker.fetch(
        new Request(url, {
          headers: { authorization: 'Bearer token-household-a' },
        }),
        env,
      );
      expect(resp.status).toBe(403);
    }

    expect(r2Gets).toEqual([]);
  });

  test('falls back to ASSETS.fetch for web app routes and broadcasts post-commit wakes to DO WebSockets', async () => {
    const { env, assetRequests } = makeTestEnv();

    const webResp = await worker.fetch(new Request('https://fond.app/workouts/today'), env);
    expect(webResp.status).toBe(200);
    expect(await webResp.text()).toBe('<html>apps/web</html>');
    expect(assetRequests).toEqual(['/workouts/today']);

    // Verify HouseholdSyncDO wires DoSqliteClient + WakeDo + hibernated WebSocket broadcast
    const storage = new FakeDurableObjectStorage();
    const sentFrames: Array<string> = [];
    const fakeWs: WebSocketLike = {
      send(message) {
        sentFrames.push(String(message));
      },
    };

    try {
      const doInstance = new HouseholdSyncDO(
        {
          id: { name: 'household-a', toString: () => 'do:household-a' },
          storage,
          getWebSockets: () => [fakeWs],
        },
        env,
      );

      const services = await doInstance.getServices();
      await Effect.runPromise(
        services.db.withTransaction(
          services.wake.sendOnCommit(services.db, {
            kind: 'commit',
            organizationId: 'household-a',
          }),
        ),
      );

      expect(sentFrames).toEqual([
        JSON.stringify({
          type: 'wake',
          signal: { kind: 'commit', organizationId: 'household-a' },
        }),
      ]);
    } finally {
      storage.close();
    }
  });
});
