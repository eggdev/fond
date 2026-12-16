import { TestDevice } from '@effect/ui-native/testing';
import { accessClient } from '@repo/access/runtime/client';
import { AppRoute } from '@repo/application/ui/routes';
import * as Auth from '@repo/identity/ui/auth';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import * as UiReportLog from '@repo/sync/ui/report-log';
import { workoutClient } from '@repo/workout/runtime/client';
import * as WorkoutApi from '@repo/workout/ui/workout-api';
import { Deferred, Effect, Fiber, Layer } from 'effect';
import { RouterStack } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { App, routed } from '@/src/app';

const mount = (props: Effect.Success<ReturnType<typeof RouterStack.props<typeof AppRoute>>>) =>
  Play.make(App, props);

const back = Locator.make('button Back', (root) =>
  Locator.elements(root).filter(
    (node) =>
      node.props?.['accessibilityRole'] === 'button' &&
      node.props?.['accessibilityLabel'] === 'Back',
  ),
);

test('the app opens Home at the root of its stack, with no Back', async () => {
  const client = Define.clientOf([accessClient, workoutClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({ lastSyncId: 1, tables: {}, groups: [], meta: {}, pending: [] });
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* Deferred.make<Effect.Success<ReturnType<typeof mount>>>();
        const app = yield* Effect.forkScoped(
          routed(
            RouterStack.props(AppRoute).pipe(
              Effect.flatMap(mount),
              Effect.flatMap((play) => Deferred.succeed(mounted, play)),
            ),
          ),
        );
        const play = yield* Deferred.await(mounted);
        yield* play.expect(Locator.text('Today', { exact: true })).toExist();
        yield* TestHost.settle;
        expect(play.root.all(back)).toHaveLength(0);
        yield* Fiber.interrupt(app);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('ios'),
          Client.ClientSync.layer(pool),
          UiReportLog.ReportLog.layer(UiReportLog.createReportLog()),
          Auth.AuthClientNoop,
          WorkoutApi.WorkoutApiNoop,
        ),
      ),
    ),
  );
});
