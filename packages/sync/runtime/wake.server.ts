import { SqliteClient } from '@effect/sql-sqlite-bun';
import * as ServiceWake from '@repo/sync/service/wake';
import type { WakeSignal } from '@repo/sync/service/wake';
import { Effect, Layer, PubSub, Stream } from 'effect';
import { SecureRandom } from 'effect/crypto';

type Envelope = { readonly from: string; readonly signal: WakeSignal };

/** Shared in-process wake bus per SqliteClient instance, so sibling Wake layers over one DB hear each other. */
const buses = new WeakMap<object, PubSub.PubSub<Envelope>>();

function busFor(client: object): Effect.Effect<PubSub.PubSub<Envelope>> {
  return Effect.gen(function* () {
    const existing = buses.get(client);
    if (existing) {
      return existing;
    }
    const created = yield* PubSub.unbounded<Envelope>();
    buses.set(client, created);
    return created;
  });
}

/**
 * In-process `Wake` Layer for single-node SQLite. Uses Effect SQL's native
 * `tx.afterCommit` so `sendOnCommit` publishes signals strictly after SQLite
 * commits and discards them on rollback.
 */
export const WakeSqlite = Layer.effect(ServiceWake.Wake)(
  Effect.gen(function* () {
    const client = yield* SqliteClient.SqliteClient;
    const bus = yield* busFor(client);
    const selfId = SecureRandom.uuidV4Unsafe();

    return ServiceWake.Wake.of({
      send: (signal) => PubSub.publish(bus, { from: selfId, signal }).pipe(Effect.asVoid),
      sendOnCommit: (tx, signal) =>
        tx.afterCommit(PubSub.publish(bus, { from: selfId, signal }).pipe(Effect.asVoid)),
      signals: Stream.fromPubSub(bus).pipe(
        Stream.filter((envelope) => envelope.from !== selfId),
        Stream.map((envelope) => envelope.signal),
      ),
    });
  }),
);
