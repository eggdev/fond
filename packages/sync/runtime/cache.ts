import type { Pool } from '@repo/sync/runtime/pool';
import { syncCacheKey } from '@repo/sync/types/records';
import type { PoolState } from '@repo/sync/types/records';
import { Effect, Option, Queue, Schema, Stream } from 'effect';
import { KeyValueStore } from 'effect/persistence';

/** Browser `KeyValueStore` layer backed by `localStorage` for warm sync reads. */
export const webCacheLayer = KeyValueStore.layerStorage(() => globalThis.localStorage);

const CachedMeta = Schema.Struct({
  groups: Schema.Array(Schema.String),
  syncId: Schema.Number,
});

const CachedRow = Schema.Record(Schema.String, Schema.Unknown).pipe(
  Schema.refine(
    (value): value is { readonly id: string } & globalThis.Record<string, unknown> =>
      typeof value['id'] === 'string',
  ),
);

const CachedActor = Schema.Struct({
  userId: Schema.String,
  organizationId: Schema.String,
});

const CachedTransaction = Schema.Struct({
  id: Schema.String,
  command: Schema.String,
  input: Schema.Unknown,
});

const CachedSnapshot = Schema.Struct({
  contract: Schema.optionalKey(Schema.String),
  actor: Schema.optionalKey(CachedActor),
  lastSyncId: Schema.Number,
  groups: Schema.Array(Schema.String),
  tables: Schema.Record(Schema.String, Schema.Array(CachedRow)),
  meta: Schema.Record(Schema.String, CachedMeta),
  pending: Schema.Array(CachedTransaction),
});

const decodeSnapshot = Schema.decodeUnknownEffect(Schema.fromJsonString(CachedSnapshot));

const signalQueue = (queue: Queue.Enqueue<true>) => () => {
  Queue.offerUnsafe(queue, true);
};

/**
 * Hydrates confirmed records from `KeyValueStore` for warm initial reads when
 * the cached contract digest matches this build. Never replays prior-session
 * pending writes (server-first Option A) and ignores corrupt or missing entries.
 */
export function hydrateCache(pool: Pool, contractDigest: string) {
  return Effect.gen(function* () {
    const kvs = yield* KeyValueStore.KeyValueStore;
    const raw = yield* kvs.get(syncCacheKey).pipe(Effect.option);
    if (Option.isNone(raw) || raw.value === undefined) {
      return;
    }
    const decoded = yield* decodeSnapshot(raw.value).pipe(Effect.option);
    if (Option.isNone(decoded) || decoded.value.contract !== contractDigest) {
      return;
    }
    const cached: PoolState = {
      ...decoded.value,
      pending: [],
    };
    pool.load(cached);
  });
}

/** Writes the current confirmed records and live in-flight status to `KeyValueStore`. */
export function writeCache(pool: Pool, contractDigest: string) {
  return Effect.gen(function* () {
    const kvs = yield* KeyValueStore.KeyValueStore;
    const state: PoolState = { ...pool.snapshot(), contract: contractDigest };
    yield* kvs.set(syncCacheKey, JSON.stringify(state)).pipe(Effect.ignore);
  });
}

/** Keeps the warm read cache in `KeyValueStore` up to date in a scoped background fiber. */
export function watchCache(pool: Pool, contractDigest: string) {
  return Stream.callback<true>((queue) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const notify = signalQueue(queue);
        const stopChange = pool.onChange(notify);
        const stopPending = pool.onPending(notify);
        notify();
        return () => {
          stopChange();
          stopPending();
        };
      }),
      (stop) => Effect.sync(stop),
    ),
  ).pipe(
    Stream.runForEach(() => writeCache(pool, contractDigest)),
    Effect.forkScoped,
  );
}

/** Removes the cached snapshot from `KeyValueStore`, such as on sign-out. */
export function clearCache() {
  return KeyValueStore.KeyValueStore.pipe(
    Effect.flatMap((kvs) => kvs.remove(syncCacheKey)),
    Effect.ignore,
  );
}
