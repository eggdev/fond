/**
 * Durable Object `Wake` adapter matching Clutch's `sync/Wake` service shape.
 *
 * - Sibling subscribers sharing the same DO `storageKey` (object reference such
 *   as `ctx.storage` or household string key) receive wake signals via an
 *   in-DO `PubSub`.
 * - A subscriber never hears its own signals (`envelope.from !== selfId`).
 * - `sendOnCommit(tx, signal)` delegates to `tx.afterCommit(...)`, so signals
 *   are published (and optional hibernated WebSocket broadcasts run) strictly
 *   after the Durable Object SQLite transaction commits, and never on rollback.
 */

import { Context, Effect, Layer, PubSub, Schema, Stream } from 'effect';
import type * as SqlClient from 'effect/sql/SqlClient';

import { DoSqliteClient } from './do-sqlite-client.ts';

export const WakeDoSignal = Schema.Union([
  Schema.Struct({ kind: Schema.Literal('commit'), organizationId: Schema.String }),
  Schema.Struct({ kind: Schema.Literal('end'), userId: Schema.String }),
  Schema.Struct({ kind: Schema.Literal('listening') }),
]);
export type WakeDoSignal = typeof WakeDoSignal.Type;

export interface WakeDoService {
  /** Broadcasts a wake signal immediately to sibling listeners (and optional DO WebSocket hook). */
  readonly send: (signal: WakeDoSignal) => Effect.Effect<void, unknown>;
  /**
   * Registers a wake signal on `tx`'s active transaction via `tx.afterCommit`.
   * Delivered strictly after commit; discarded automatically on rollback.
   */
  readonly sendOnCommit: (
    tx: SqlClient.SqlClient,
    signal: WakeDoSignal,
  ) => Effect.Effect<void, unknown>;
  /** Stream of wake signals emitted by sibling instances sharing this DO key. */
  readonly signals: Stream.Stream<WakeDoSignal>;
}

/**
 * Standalone service tag sharing Clutch's runtime key (`'sync/Wake'`).
 */
export class WakeDo extends Context.Service<WakeDo, WakeDoService>()('sync/Wake') {}

export interface MakeDoWakeOptions {
  /**
   * Optional hook fired whenever a wake signal is emitted (strictly after
   * commit for `sendOnCommit`) to wake hibernated Durable Object WebSockets.
   */
  readonly onBroadcast?: (
    signal: WakeDoSignal,
  ) => void | Promise<void> | Effect.Effect<void, unknown>;
}

interface Envelope {
  readonly from: string;
  readonly signal: WakeDoSignal;
}

const objectBuses = new WeakMap<object, PubSub.PubSub<Envelope>>();
const stringBuses = new Map<string, PubSub.PubSub<Envelope>>();

function busFor(storageKey: object | string): Effect.Effect<PubSub.PubSub<Envelope>> {
  return Effect.gen(function* () {
    if (typeof storageKey === 'string') {
      const existing = stringBuses.get(storageKey);
      if (existing !== undefined) {
        return existing;
      }
      const created = yield* PubSub.unbounded<Envelope>();
      stringBuses.set(storageKey, created);
      return created;
    }

    const existing = objectBuses.get(storageKey);
    if (existing !== undefined) {
      return existing;
    }
    const created = yield* PubSub.unbounded<Envelope>();
    objectBuses.set(storageKey, created);
    return created;
  });
}

function invokeBroadcast(
  onBroadcast: MakeDoWakeOptions['onBroadcast'],
  signal: WakeDoSignal,
): Effect.Effect<void> {
  if (onBroadcast === undefined) {
    return Effect.void;
  }
  return Effect.suspend(() => {
    try {
      const result = onBroadcast(signal);
      if (Effect.isEffect(result)) {
        return Effect.ignore(result);
      }
      if (result !== undefined && typeof (result as PromiseLike<void>).then === 'function') {
        return Effect.tryPromise(() => Promise.resolve(result)).pipe(Effect.ignore);
      }
      return Effect.void;
    } catch {
      return Effect.void;
    }
  });
}

/**
 * Builds a `WakeDoService` scoped to a Durable Object instance (`storageKey`).
 */
export function makeDoWake(
  storageKey: object | string,
  options: MakeDoWakeOptions = {},
): Effect.Effect<WakeDoService> {
  return Effect.gen(function* () {
    const bus = yield* busFor(storageKey);
    const selfId = crypto.randomUUID();

    const publish = (signal: WakeDoSignal): Effect.Effect<void> =>
      PubSub.publish(bus, { from: selfId, signal }).pipe(
        Effect.andThen(invokeBroadcast(options.onBroadcast, signal)),
        Effect.asVoid,
      );

    return {
      send: (signal) => publish(signal),
      sendOnCommit: (tx, signal) => tx.afterCommit(publish(signal)),
      signals: Stream.fromPubSub(bus).pipe(
        Stream.filter((envelope) => envelope.from !== selfId),
        Stream.map((envelope) => envelope.signal),
      ),
    };
  });
}

/**
 * Layer providing `WakeDo` (or a custom Clutch `Wake` service tag) for a
 * Durable Object `storageKey`.
 */
export function layerDoWake(
  storageKey: object | string,
  options?: MakeDoWakeOptions,
): Layer.Layer<WakeDo>;
export function layerDoWake<I>(
  storageKey: object | string,
  wakeTag: Context.Service<I, WakeDoService>,
  options?: MakeDoWakeOptions,
): Layer.Layer<I>;
export function layerDoWake<I>(
  storageKey: object | string,
  tagOrOptions?: Context.Service<I, WakeDoService> | MakeDoWakeOptions,
  maybeOptions?: MakeDoWakeOptions,
): Layer.Layer<any> {
  const hasTag = tagOrOptions !== undefined && Context.isKey(tagOrOptions);
  const tag = hasTag ? tagOrOptions : WakeDo;
  const options = hasTag ? maybeOptions : (tagOrOptions as MakeDoWakeOptions | undefined);
  return Layer.effect(tag as Context.Service<any, WakeDoService>)(
    makeDoWake(storageKey, options),
  );
}

/**
 * Convenience Layer that derives the DO wake bus from the active
 * `DoSqliteClient`'s underlying `storage` instance.
 */
export function layerDoWakeFromClient(
  options?: MakeDoWakeOptions,
): Layer.Layer<WakeDo, never, DoSqliteClient> {
  return Layer.effect(WakeDo)(
    Effect.flatMap(DoSqliteClient, (client) => makeDoWake(client.storage, options)),
  );
}
