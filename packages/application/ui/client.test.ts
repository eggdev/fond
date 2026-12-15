import { expect, test } from 'bun:test';

import * as Client from '@repo/application/ui/client';
import * as Pool from '@repo/sync/runtime/pool';
import * as UiClient from '@repo/sync/ui/client';
import * as UiReportLog from '@repo/sync/ui/report-log';
import { Effect, Layer } from 'effect';
import { KeyValueStore } from 'effect/persistence';

const pool = () => Pool.createPool([], { records: [], commands: [] });

test('client application builds cleanly over KeyValueStore and exposes sync and reports', async () => {
  const layer = Client.ClientApplication.layer([], {
    url: 'ws://127.0.0.1:1',
    connectionReady: Effect.never,
  }).pipe(Layer.provide(KeyValueStore.layerMemory));
  const built = await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const client = yield* Client.ClientApplication;
        const sync = yield* UiClient.ClientSync;
        const reports = yield* UiReportLog.ReportLog;
        return {
          samePool: client.pool === sync,
          sameReports: client.reports === reports,
        };
      }).pipe(Effect.provide(layer)),
    ),
  );
  expect(built).toEqual({ samePool: true, sameReports: true });
});

test('session termination unmounts views before clearing and disposing resources', async () => {
  const events: string[] = [];
  const model = pool();
  const reports = UiReportLog.createReportLog();
  const application = Layer.effect(
    Client.ClientApplication,
    Effect.acquireRelease(
      Effect.succeed({
        pool: model,
        reports,
        session: {
          ended: Effect.succeed('ended' as const),
          finish: () =>
            Effect.sync(() => {
              events.push('clear');
            }),
        },
      }),
      () =>
        Effect.sync(() => {
          events.push('dispose');
        }),
    ),
  ).pipe(
    Layer.merge(
      Layer.mergeAll(UiClient.ClientSync.layer(model), UiReportLog.ReportLog.layer(reports)),
    ),
  );
  const result = await Effect.runPromise(
    Client.clientLifetime(
      application,
      Effect.acquireRelease(
        Effect.sync(() => {
          events.push('mount');
        }),
        () =>
          Effect.sync(() => {
            events.push('unmount');
          }),
      ).pipe(Effect.andThen(Effect.never)),
      (_, retry) =>
        Effect.sync(() => {
          events.push('retry');
          retry();
        }),
    ),
  );
  expect(result).toBe('ended');
  expect(events).toEqual(['mount', 'unmount', 'clear', 'dispose']);
});

test('startup retry closes each failed scope before showing retry UI', async () => {
  const events: string[] = [];
  let attempts = 0;
  const model = pool();
  const reports = UiReportLog.createReportLog();
  const application = Layer.effect(
    Client.ClientApplication,
    Effect.gen(function* () {
      yield* Effect.addFinalizer(() =>
        Effect.sync(() => {
          events.push('close');
        }),
      );
      events.push('open');
      if (++attempts === 1) {
        return yield* Effect.fail(new Error('opening failed'));
      }
      return {
        pool: model,
        reports,
        session: { ended: Effect.succeed('ended' as const), finish: () => Effect.void },
      };
    }),
  ).pipe(
    Layer.merge(
      Layer.mergeAll(UiClient.ClientSync.layer(model), UiReportLog.ReportLog.layer(reports)),
    ),
  );
  expect(
    await Effect.runPromise(
      Client.clientLifetime(application, Effect.never, (_, retry) =>
        Effect.sync(() => {
          events.push('retry');
          retry();
        }),
      ),
    ),
  ).toBe('ended');
  expect(events).toEqual(['open', 'close', 'retry', 'open', 'close']);
});
