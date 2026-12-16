import * as Define from '@repo/sync/contract/define';
import type { ClientPackage } from '@repo/sync/contract/define';
import * as Client from '@repo/sync/ui/client';
import { acquireClient } from '@repo/sync/ui/client-runtime';
import type { ClientOptions } from '@repo/sync/ui/client-runtime';
import * as UiReportLog from '@repo/sync/ui/report-log';
import type { Scope } from 'effect';
import { Context, Deferred, Effect, Layer, Result } from 'effect';

export class ClientApplication extends Context.Service<
  ClientApplication,
  Effect.Success<ReturnType<typeof acquireClient>>
>()('application/ClientApplication') {
  static layer(packages: ReadonlyArray<ClientPackage>, options: ClientOptions) {
    const { contracts, commands } = Define.clientOf(packages);
    const application = Layer.effect(
      ClientApplication,
      acquireClient(contracts, commands, options),
    );
    return Layer.mergeAll(
      Layer.effect(Client.ClientSync, ClientApplication.pipe(Effect.map((client) => client.pool))),
      Layer.effect(
        UiReportLog.ReportLog,
        ClientApplication.pipe(Effect.map((client) => client.reports)),
      ),
    ).pipe(Layer.provideMerge(application));
  }
}

/**
 * Shows the start failure with its reason until its Scope closes. The host calls
 * `retry` when the person asks for the next attempt.
 */
export type ShowFailure<RHost> = (
  reason: string,
  retry: () => void,
) => Effect.Effect<unknown, never, Scope.Scope | RHost>;

/** Failed attempts release their resources; successful sessions unmount before clearing. */
export function clientLifetime<E, R, RHost>(
  application: Layer.Layer<ClientApplication | Client.ClientSync | UiReportLog.ReportLog, E, R>,
  mount: Effect.Effect<never, never, Client.ClientSync | UiReportLog.ReportLog | RHost>,
  showFailure: ShowFailure<RHost>,
): Effect.Effect<'ended', never, Exclude<R | RHost, Scope.Scope>> {
  const failure = (reason: string) =>
    Effect.scoped(
      Effect.gen(function* () {
        const retry = yield* Deferred.make<null>();
        yield* showFailure(reason, () => Deferred.doneUnsafe(retry, Effect.succeed(null)));
        yield* Deferred.await(retry);
      }),
    );
  return Effect.gen(function* () {
    while (true) {
      const attempt = yield* Effect.scoped(
        Effect.gen(function* () {
          const context = yield* Layer.build(application);
          const client = Context.get(context, ClientApplication);
          const reason = yield* Effect.scoped(
            mount.pipe(Effect.provideContext(context), Effect.raceFirst(client.session.ended)),
          );
          while (true) {
            const finished = yield* client.session.finish(reason).pipe(Effect.result);
            if (Result.isSuccess(finished)) {
              return reason;
            }
            yield* failure(String(finished.failure));
          }
        }),
      ).pipe(Effect.result);
      if (Result.isSuccess(attempt)) {
        return attempt.success;
      }
      yield* failure(String(attempt.failure));
    }
  }).pipe(Effect.scoped);
}
