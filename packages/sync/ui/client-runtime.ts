import type { Replayable } from '@repo/sync/contract/command';
import type { Contract } from '@repo/sync/contract/define';
import type { Stamps } from '@repo/sync/contract/fields';
import * as Manifest from '@repo/sync/contract/manifest';
import * as Cache from '@repo/sync/runtime/cache';
import * as Pool from '@repo/sync/runtime/pool';
import * as Transport from '@repo/sync/runtime/transport';
import * as ReportLog from '@repo/sync/ui/report-log';
import { Deferred, Effect } from 'effect';
import type { Scope } from 'effect';
import { KeyValueStore } from 'effect/persistence';

export type ClientOptions = {
  readonly url: string;
  readonly connectionReady: Effect.Effect<void>;
  readonly stamps?: Stamps;
  readonly headers?: Readonly<globalThis.Record<string, string>>;
  /** Optional local reset signal (e.g. profile switch) that cleanly tears down and rebuilds the sync session. */
  readonly sessionReset?: (trigger: () => void) => () => void;
};

/**
 * One scope owns the reactive live-stream sync store, warm `KeyValueStore`
 * read cache, Effect RPC WebSocket transport, reports and session termination.
 */
export function acquireClient(
  contracts: ReadonlyArray<Contract>,
  commands: ReadonlyArray<Replayable>,
  options: ClientOptions,
): Effect.Effect<
  {
    readonly pool: ReturnType<typeof Pool.createPool>;
    readonly reports: ReturnType<typeof ReportLog.createReportLog>;
    readonly session: {
      readonly ended: Effect.Effect<'ended'>;
      readonly finish: (reason: 'ended') => Effect.Effect<void>;
    };
  },
  never,
  KeyValueStore.KeyValueStore | Scope.Scope
> {
  return Effect.gen(function* () {
    const reports = ReportLog.createReportLog();
    const { digest } = Manifest.manifestOf(contracts);
    const pool = Pool.createPool(commands, contracts, {
      stamps: options.stamps,
      report: reports.append,
    });
    yield* Cache.hydrateCache(pool, digest);
    const kvs = yield* KeyValueStore.KeyValueStore;
    yield* Cache.watchCache(pool, digest);

    const ended = yield* Deferred.make<'ended'>();
    const onSessionEnded = () => {
      Deferred.doneUnsafe(ended, Effect.succeed('ended' as const));
    };

    if (options.sessionReset) {
      const subscribeReset = options.sessionReset;
      yield* Effect.acquireRelease(
        Effect.sync(() => subscribeReset(onSessionEnded)),
        (unsubscribe) => Effect.sync(unsubscribe),
      );
    }

    yield* options.connectionReady.pipe(
      Effect.andThen(
        Transport.connect(pool, {
          url: options.url,
          onSessionEnded,
          contracts,
          ...(options.headers ? { headers: options.headers } : {}),
        }),
      ),
      Effect.forkScoped,
    );

    return {
      pool,
      reports,
      session: {
        ended: Deferred.await(ended),
        finish: () =>
          Effect.sync(() => {
            pool.clear();
          }).pipe(
            Effect.andThen(
              Cache.clearCache().pipe(Effect.provideService(KeyValueStore.KeyValueStore, kvs)),
            ),
          ),
      },
    };
  });
}
