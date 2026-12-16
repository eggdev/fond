import { TestDevice } from '@effect/ui-native/testing';
import * as Access from '@repo/access/contract/access';
import { accessClient } from '@repo/access/runtime/client';
import { AppRoute } from '@repo/application/ui/routes';
import * as Notes from '@repo/notes/contract/notes';
import { notesClient } from '@repo/notes/runtime/client';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import * as UiReportLog from '@repo/sync/ui/report-log';
import { Deferred, Effect, Fiber, Layer } from 'effect';
import { RouterStack } from 'effect/ui';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { App, routed } from '@/src/app';

const mount = (props: Effect.Success<ReturnType<typeof RouterStack.props<typeof AppRoute>>>) =>
  Play.make(App, props);

const button = (label: string): Locator.Locator =>
  Locator.make(`button ${label}`, (root) =>
    Locator.elements(root).filter(
      (node) =>
        node.props?.['accessibilityRole'] === 'button' &&
        node.props?.['accessibilityLabel'] === label,
    ),
  );

// main.ts mounts the app through `routed`. The mount returns once the root is up, so this proves that the
// Router still hears Back after that, as the iOS edge swipe needs too: both pop the Router's history.
test('Back restores the Spaces tab and the original list still shows queued work', async () => {
  const client = Define.clientOf([accessClient, notesClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  const at = '2026-12-06T12:00:00Z';
  pool.load({
    lastSyncId: 1,
    tables: {
      Space: [{ id: 'harbor', name: 'Harbor', createdAt: at, updatedAt: at }],
      Membership: [{ id: 'harbor:u', spaceId: 'harbor', userId: 'u', joinedAt: at }],
    },
    groups: [Notes.notesOf.group(Access.generalSpaceId), Notes.notesOf.group('harbor')],
    meta: {},
    pending: [],
  });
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
        yield* play.expect(button('Back')).toBeAbsent();
        yield* play.expect(button('New note')).toExist();
        yield* play.fire(Locator.text('Spaces', { exact: true }), 'press', {});
        yield* play.fire(button('General'), 'press', {});
        yield* play.expect(button('New space')).toBeAbsent();
        yield* play.expect(button('Back')).toBeAbsent();
        yield* play.fire(Locator.text('Spaces', { exact: true }), 'press', {});
        yield* play.fire(button('Harbor'), 'press', {});
        yield* play.expect(button('Back')).toExist();
        yield* play.expect(button('Home')).toBeAbsent();
        const transactionId = pool.run(Notes.createNote, {
          spaceId: 'harbor',
          title: 'Meet the morning crew at Pier 4',
        });
        yield* TestHost.settle;
        yield* play.fire(button('Back'), 'press', {});
        yield* TestHost.settle;
        expect(play.root.all(button('New space'))).toHaveLength(1);
        expect(play.root.all(button('Back'))).toHaveLength(0);
        yield* play.fire(button('General'), 'press', {});
        const waiting = Locator.text('Waiting to sync', { exact: true });
        yield* play.expect(waiting).toExist();
        pool.settle([{ transactionId, status: 'accepted', syncId: 1, reason: null }]);
        yield* TestHost.settle;
        yield* play.expect(waiting).toBeAbsent();
        yield* Fiber.interrupt(app);
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          TestDevice.layer('ios'),
          Client.ClientSync.layer(pool),
          UiReportLog.ReportLog.layer(UiReportLog.createReportLog()),
        ),
      ),
    ),
  );
});
