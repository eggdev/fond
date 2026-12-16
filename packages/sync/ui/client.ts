import type { Waits } from '@repo/sync/contract/command';
import type { CallOf, Fields } from '@repo/sync/contract/fields';
import type { Load, Model, RecordRow } from '@repo/sync/contract/record';
import type { Pool } from '@repo/sync/runtime/pool';
import type { Order, ReadablePool, Where } from '@repo/sync/types/records';
import { Context, Effect, Layer, Option, Queue, Stream } from 'effect';

/** The client boundary shared by web and native; persistence remains owned by the sync engine. */
export type SyncClient = ReadablePool &
  Pick<
    Pool,
    | 'run'
    | 'isPending'
    | 'pendingCount'
    | 'actorKey'
    | 'keepForRetry'
    | 'refusedInputs'
    | 'dismissRefusal'
    | 'loadGroup'
    | 'onPending'
    | 'onChange'
  >;

export class ClientSync extends Context.Service<ClientSync, SyncClient>()('sync/ClientSync') {
  static layer(pool: SyncClient) {
    return Layer.succeed(ClientSync, pool);
  }
}

/** Capture the client once for a query factory; subscriptions retain their own scopes. */
export function clientQuery<Args, A>(query: (args: Args) => Stream.Stream<A, never, ClientSync>) {
  return ClientSync.pipe(
    Effect.map((pool) => (args: Args) => query(args).pipe(Stream.provideService(ClientSync, pool))),
  );
}

/** Subscribe before the first read so a change cannot fall between the snapshot and its watcher. */
export function watchSnapshot<A>(
  read: () => A,
  subscribe: (changed: () => void) => () => void,
): Stream.Stream<A> {
  return Stream.callback<A>((queue) => {
    const changed = () => Queue.offerUnsafe(queue, read());
    return Effect.acquireRelease(
      Effect.sync(() => {
        const stop = subscribe(changed);
        changed();
        return stop;
      }),
      (stop) => Effect.sync(stop),
    );
  }).pipe(Stream.changes);
}

export function recordIds<Row extends RecordRow>(
  model: Model<Row>,
  order?: Order<Row>,
  where?: Where<Row>,
) {
  return Stream.unwrap(
    ClientSync.pipe(
      Effect.map((pool) =>
        watchSnapshot(
          () => pool.ids(model, order, where),
          (changed) => pool.watchModel(model, changed),
        ),
      ),
    ),
  );
}

export function recordValue<Row extends RecordRow>(model: Model<Row>, id: string) {
  return Stream.unwrap(
    ClientSync.pipe(
      Effect.map((pool) =>
        watchSnapshot(
          () => pool.get(model, id),
          (changed) => pool.watchRecord(model, id, changed),
        ),
      ),
    ),
  );
}

export const lastRejection = Stream.unwrap(
  ClientSync.pipe(Effect.map((pool) => watchSnapshot(pool.lastRejection, pool.watchRejection))),
);

export function pendingTransaction(transactionId: string) {
  return Stream.unwrap(
    ClientSync.pipe(
      Effect.map((pool) =>
        watchSnapshot(
          () => pool.isPending(transactionId),
          (changed) => {
            const stopPending = pool.onPending(changed);
            const stopChange = pool.onChange(changed);
            return () => {
              stopPending();
              stopChange();
            };
          },
        ),
      ),
    ),
  );
}

export function runCommand<F extends Fields>(
  command: { readonly name: string; readonly input: F; readonly waits: Waits },
  input: CallOf<F>,
) {
  return ClientSync.pipe(Effect.map((pool) => pool.run(command, input)));
}

/** Loading a group must not prevent navigation while the client is offline. */
export function loadGroup(load: Load, id: string) {
  return ClientSync.pipe(
    Effect.flatMap((pool) =>
      Effect.promise((signal) => pool.loadGroup(load.group(id), signal)).pipe(
        Effect.timeoutOption('3 seconds'),
        Effect.map((result) => Option.isSome(result) && result.value),
      ),
    ),
  );
}
