/**
 * Real Clutch Sync + Auth runtime inside a Cloudflare Durable Object (`FondHouseholdSyncDO`).
 *
 * Bridges Cloudflare Durable Object WebSocket Hibernation (`ctx.acceptWebSocket`,
 * `webSocketMessage`, `webSocketClose`, `webSocketError`) directly into Effect 4's
 * `RpcServer.Protocol` serving Clutch's `SyncRpcs` (`Push`, `Pull`, `Load`),
 * backed by `DoSqliteClient` (`ctx.storage.sql`), `WakeDo`, `EventLog`, `feed`,
 * `Settle.settle`, and all Access + Workout server changes.
 */

import { createSpaceServer } from '@repo/access/commands/create-space.server';
import { joinSpaceServer } from '@repo/access/commands/join-space.server';
import { leaveSpaceServer } from '@repo/access/commands/leave-space.server';
import * as AccessContract from '@repo/access/contract/access';
import * as AccessService from '@repo/access/service/access';
import type { Actor } from '@repo/identity/types/actor';
import type { ServerChange } from '@repo/sync/commands/server-change.server';
import * as Manifest from '@repo/sync/contract/manifest';
import { Database } from '@repo/sync/service/database';
import * as ServiceEventLog from '@repo/sync/service/event-log';
import { feed } from '@repo/sync/service/feed';
import type { LoadRequest } from '@repo/sync/service/feed';
import * as Settle from '@repo/sync/service/settle';
import { SyncGroups } from '@repo/sync/service/sync-groups';
import { Wake } from '@repo/sync/service/wake';
import { GroupNotAllowed } from '@repo/sync/types/group-not-allowed';
import * as Protocol from '@repo/sync/types/protocol';
import type { Outcome, Transaction } from '@repo/sync/types/protocol';
import { ServerBehind } from '@repo/sync/types/server-behind';
import { completeWorkoutServer } from '@repo/workout/commands/complete-workout.server';
import { saveEquipmentServer } from '@repo/workout/commands/save-equipment.server';
import { saveQueuedWorkoutServer } from '@repo/workout/commands/save-queued-workout.server';
import { saveStreakServer } from '@repo/workout/commands/save-streak.server';
import { syncLivePlaybackServer } from '@repo/workout/commands/sync-live-playback.server';
import * as WorkoutContract from '@repo/workout/contract/workout';
import { Deferred, Effect, Layer, ManagedRuntime, Queue, Stream } from 'effect';
import * as Reactivity from 'effect/reactivity/Reactivity';
import { RpcSerialization, RpcServer } from 'effect/rpc';
import type { FromClientEncoded, FromServerEncoded } from 'effect/rpc/RpcMessage';

import type { DurableObjectStateLike, WebSocketLike } from './do-sql-storage.ts';
import { layerDatabaseFromDo } from './do-sqlite-client.ts';
import { layerDoWake } from './do-wake.ts';
import { INTERNAL_HOUSEHOLD_HEADER, INTERNAL_USER_HEADER } from './household-do.ts';
import { applyFondDoSchema } from './migrations-sql.ts';

export interface HibernatedSocketAttachment {
  readonly clientId: number;
  readonly householdId: string;
  readonly userId: string;
}

export interface CloudflareWebSocket extends WebSocketLike {
  serializeAttachment?(value: unknown): void;
  deserializeAttachment?(): unknown;
}

interface AttachedSocket {
  readonly id: number;
  readonly ws: CloudflareWebSocket;
  readonly headers: ReadonlyArray<[string, string]>;
  readonly parser: RpcSerialization.Parser;
}

const CONTRACTS = [AccessContract.accessContract, WorkoutContract.workoutContract] as const;
const SERVER_CHANGES: ReadonlyArray<ServerChange<Database | SyncGroups>> = [
  createSpaceServer,
  joinSpaceServer,
  leaveSpaceServer,
  saveEquipmentServer,
  saveQueuedWorkoutServer,
  completeWorkoutServer,
  saveStreakServer,
  syncLivePlaybackServer,
];
const MANIFEST_DIGEST = Manifest.manifestOf(CONTRACTS).digest;

export interface DoSyncBridge {
  readonly attachSocket: (
    ws: CloudflareWebSocket,
    actor: Actor,
    existingClientId?: number,
  ) => number;
  readonly handleMessage: (ws: CloudflareWebSocket, raw: string | ArrayBuffer) => Promise<void>;
  readonly handleClose: (ws: CloudflareWebSocket) => Promise<void>;
  readonly dispose: () => Promise<void>;
}

/**
 * Starts the long-lived Effect runtime for one household Durable Object,
 * running migrations, `EventLog`, `SyncGroups`, and `RpcServer` for `SyncRpcs`.
 */
export async function createDoSyncBridge(ctx: DurableObjectStateLike): Promise<DoSyncBridge> {
  // Ensure SQLite schema exists before any queries or RPC handlers execute.
  applyFondDoSchema(ctx.storage.sql);

  let nextClientId = 1;
  const socketsById = new Map<number, AttachedSocket>();
  const idBySocket = new WeakMap<CloudflareWebSocket, number>();
  const clientIds = new Set<number>();

  let serialization!: RpcSerialization.RpcSerialization['Service'];
  let writeRequest!: (clientId: number, data: FromClientEncoded) => Effect.Effect<void>;
  let disconnectsQueue!: Queue.Queue<number>;

  const doRpcProtocolLayer = Layer.effect(RpcServer.Protocol)(
    Effect.gen(function* () {
      serialization = yield* RpcSerialization.RpcSerialization;
      disconnectsQueue = yield* Queue.unbounded<number>();

      return yield* RpcServer.Protocol.make((write) => {
        writeRequest = write;
        return Effect.succeed({
          disconnects: disconnectsQueue,
          send: (clientId: number, response: FromServerEncoded) =>
            Effect.sync(() => {
              const attached = socketsById.get(clientId);
              if (!attached) {
                return;
              }
              try {
                const encoded = attached.parser.encode(response);
                if (encoded === undefined) {
                  return;
                }
                attached.ws.send(encoded);
              } catch {
                // Socket closed or errored; Cloudflare will trigger webSocketClose.
              }
            }),
          end: (_clientId: number) => Effect.void,
          clientIds: Effect.sync(() => clientIds),
          initialMessage: Effect.succeedNone,
          supportsAck: true,
          supportsTransferables: false,
          supportsSpanPropagation: false,
          supportsNotifications: false,
          codecFor: serialization.codecFor,
        });
      });
    }),
  );

  const byName = new Map(SERVER_CHANGES.map((change) => [change.name, change]));

  const syncHandlersLayer = Protocol.SyncRpcs.toLayer(
    Effect.gen(function* () {
      const log = yield* ServiceEventLog.EventLog;
      const services = yield* Effect.context<Database | SyncGroups>();
      const syncGroups = yield* SyncGroups;

      const actorFromHeaders = (
        headers: Readonly<globalThis.Record<string, string>>,
      ): Actor => ({
        organizationId: headers[INTERNAL_HOUSEHOLD_HEADER] ?? 'household-fond',
        userId: headers[INTERNAL_USER_HEADER] ?? 'local-athlete',
      });

      const requests = new Map<number, Deferred.Deferred<Queue.Queue<LoadRequest>>>();
      const requestsOf = (id: number) =>
        Effect.gen(function* () {
          const known = requests.get(id);
          if (known) {
            return known;
          }
          const made = yield* Deferred.make<Queue.Queue<LoadRequest>>();
          requests.set(id, made);
          return made;
        });

      const positions = new Map<number, Queue.Queue<number>>();

      const pushOne = (transaction: Transaction, actor: Actor) =>
        Settle.settle(byName.get(transaction.command), transaction, actor).pipe(
          Effect.provideContext(services),
          Effect.provideService(ServiceEventLog.EventLog, log),
        );

      return {
        Push: ({ transactions }, { client, headers }) =>
          Effect.gen(function* () {
            if (transactions.length > Protocol.transactionsPerPush) {
              return yield* Effect.die(
                new Error(
                  `A push holds ${transactions.length} transactions (max ${Protocol.transactionsPerPush}).`,
                ),
              );
            }
            const actor = actorFromHeaders(headers);
            const outcomes: Outcome[] = [];
            for (const transaction of transactions) {
              const outcome = yield* pushOne(transaction, actor).pipe(
                Effect.catchTag('ServerUnavailable', () => Effect.void),
              );
              if (!outcome) {
                break;
              }
              outcomes.push(outcome);
            }
            const position = positions.get(client.id);
            if (position) {
              yield* Queue.offerAll(
                position,
                outcomes.flatMap((outcome) =>
                  outcome.status === 'accepted' && outcome.syncId !== null ? [outcome.syncId] : [],
                ),
              );
            }
            return outcomes;
          }),

        Pull: ({ lastSyncId, groups, contract, pages }, { client, headers }) =>
          Stream.unwrap(
            Effect.gen(function* () {
              const actor = actorFromHeaders(headers);
              if (contract !== undefined && contract !== MANIFEST_DIGEST) {
                yield* Effect.logInfo('Client connected with older contract digest').pipe(
                  Effect.annotateLogs({ client: contract, server: MANIFEST_DIGEST }),
                );
              }
              const head = yield* log.head(actor.organizationId).pipe(Effect.orDie);
              if (lastSyncId > head) {
                return yield* new ServerBehind({ head });
              }
              const granted = syncGroups.groupsFor(actor);
              const allowed = yield* granted.pipe(Effect.orDie);
              const queue = yield* Queue.unbounded<LoadRequest>();
              const waiting = requests.get(client.id);
              const entry =
                waiting && !Deferred.isDoneUnsafe(waiting)
                  ? waiting
                  : yield* Deferred.make<Queue.Queue<LoadRequest>>();
              requests.set(client.id, entry);
              yield* Deferred.succeed(entry, queue);
              const accepted = yield* Queue.unbounded<number>();
              positions.set(client.id, accepted);

              return feed(log, {
                organizationId: actor.organizationId,
                userId: actor.userId,
                lastSyncId,
                loaded: [
                  ...allowed.eager,
                  ...groups.filter((group) => allowed.lazy.includes(group)),
                ],
                fill:
                  lastSyncId > 0 ? allowed.eager.filter((group) => !groups.includes(group)) : [],
                pages: pages ?? false,
                granted,
                requests: queue,
                accepted,
              }).pipe(
                Stream.catchIf(
                  (error): error is ServerBehind => error instanceof ServerBehind,
                  (behind) => Stream.fail(behind),
                  (other) => Stream.die(other),
                ),
                Stream.ensuring(
                  Effect.sync(() => {
                    if (requests.get(client.id) === entry) {
                      requests.delete(client.id);
                    }
                    if (positions.get(client.id) === accepted) {
                      positions.delete(client.id);
                    }
                  }),
                ),
              );
            }),
          ),

        Load: ({ group, pages }, { client, headers }) =>
          Effect.gen(function* () {
            const actor = actorFromHeaders(headers);
            const allowed = yield* syncGroups.groupsFor(actor).pipe(Effect.orDie);
            if (![...allowed.eager, ...allowed.lazy].includes(group)) {
              return yield* new GroupNotAllowed({ group });
            }
            const queue = yield* Deferred.await(yield* requestsOf(client.id));
            yield* Queue.offer(queue, { group, pages: pages ?? false });
          }),
      };
    }),
  );

  const databaseLayer = layerDatabaseFromDo(ctx.storage, Database).pipe(
    Layer.provide(Reactivity.layer),
  );
  const wakeLayer = layerDoWake(ctx.storage, Wake);
  const dbAndWakeLayer = Layer.merge(databaseLayer, wakeLayer);
  const syncGroupsLayer = AccessService.SyncGroupsFromAccess.pipe(Layer.provide(databaseLayer));
  const eventLogLayer = ServiceEventLog.eventLog(CONTRACTS).pipe(Layer.provide(dbAndWakeLayer));

  const serverLayer = RpcServer.layer(Protocol.SyncRpcs).pipe(
    Layer.provide(doRpcProtocolLayer),
    Layer.provide(syncHandlersLayer),
    Layer.provide(RpcSerialization.layerJson),
    Layer.provide(eventLogLayer),
    Layer.provide(syncGroupsLayer),
    Layer.provide(databaseLayer),
  );

  const runtime = ManagedRuntime.make(serverLayer);
  // Boot the scoped RpcServer fiber immediately so writeRequest & serialization are ready.
  await runtime.runPromise(Effect.void);

  const attachSocket = (
    ws: CloudflareWebSocket,
    actor: Actor,
    existingClientId?: number,
  ): number => {
    const known = idBySocket.get(ws);
    if (known !== undefined && socketsById.has(known)) {
      return known;
    }
    const id = existingClientId ?? nextClientId++;
    if (id >= nextClientId) {
      nextClientId = id + 1;
    }
    const attached: AttachedSocket = {
      id,
      ws,
      headers: [
        [INTERNAL_HOUSEHOLD_HEADER, actor.organizationId],
        [INTERNAL_USER_HEADER, actor.userId],
      ],
      parser: serialization.makeUnsafe(),
    };
    socketsById.set(id, attached);
    idBySocket.set(ws, id);
    clientIds.add(id);
    return id;
  };

  const resolveAttached = (ws: CloudflareWebSocket): AttachedSocket | undefined => {
    const existingId = idBySocket.get(ws);
    if (existingId !== undefined) {
      return socketsById.get(existingId);
    }
    const attachment = ws.deserializeAttachment?.() as Partial<HibernatedSocketAttachment> | null;
    if (
      attachment &&
      typeof attachment.householdId === 'string' &&
      typeof attachment.userId === 'string'
    ) {
      const id = attachSocket(
        ws,
        { organizationId: attachment.householdId, userId: attachment.userId },
        typeof attachment.clientId === 'number' ? attachment.clientId : undefined,
      );
      return socketsById.get(id);
    }
    return undefined;
  };

  const handleMessage = async (
    ws: CloudflareWebSocket,
    raw: string | ArrayBuffer,
  ): Promise<void> => {
    const attached = resolveAttached(ws);
    if (!attached) {
      return;
    }
    const data = typeof raw === 'string' ? raw : new Uint8Array(raw);
    let decoded: ReadonlyArray<FromClientEncoded>;
    try {
      decoded = attached.parser.decode(data) as ReadonlyArray<FromClientEncoded>;
    } catch {
      return;
    }
    if (decoded.length === 0) {
      return;
    }
    await runtime.runPromise(
      Effect.forEach(
        decoded,
        (message) => {
          if (message._tag === 'Request') {
            const existingHeaders = message.headers ?? [];
            const mergedHeaders: Array<[string, string]> = [
              ...attached.headers.map(([k, v]): [string, string] => [k, v]),
              ...existingHeaders.map(([k, v]): [string, string] => [k, v]),
            ];
            return writeRequest(attached.id, {
              ...message,
              headers: mergedHeaders,
            });
          }
          return writeRequest(attached.id, message);
        },
        { discard: true },
      ),
    );
  };

  const handleClose = async (ws: CloudflareWebSocket): Promise<void> => {
    const id = idBySocket.get(ws);
    if (id === undefined) {
      return;
    }
    socketsById.delete(id);
    clientIds.delete(id);
    idBySocket.delete(ws);
    await runtime.runPromise(Queue.offer(disconnectsQueue, id).pipe(Effect.asVoid));
  };

  // Close any stale sockets left from a prior DO hibernation/eviction with 1012
  // so Clutch clients immediately reconnect and resume their Pull stream from lastSyncId.
  const priorSockets = ctx.getWebSockets?.('sync') ?? [];
  for (const oldSocket of priorSockets) {
    try {
      oldSocket.close?.(1012, 'Resuming sync session');
    } catch {
      // Ignore already-closed sockets.
    }
  }

  return {
    attachSocket,
    handleMessage,
    handleClose,
    dispose: () => runtime.dispose(),
  };
}
