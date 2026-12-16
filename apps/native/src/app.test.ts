import { TestDevice } from '@effect/ui-native/testing';
import * as Access from '@repo/access/contract/access';
import { accessClient } from '@repo/access/runtime/client';
import { AppRoute } from '@repo/application/ui/routes';
import * as Fond from '@repo/fond/contract/fond';
import * as PersonalContract from '@repo/fond/contract/personal';
import { fondClient } from '@repo/fond/runtime/client';
import * as Auth from '@repo/identity/ui/auth';
import * as Notes from '@repo/notes/contract/notes';
import { notesClient } from '@repo/notes/runtime/client';
import * as Define from '@repo/sync/contract/define';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import * as UiReportLog from '@repo/sync/ui/report-log';
import { Deferred, Effect, Fiber, Layer } from 'effect';
import { Router, RouterStack } from 'effect/ui';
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

const field = (label: string): Locator.Locator =>
  Locator.make(`field ${label}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

const tab = (label: string): Locator.Locator =>
  Locator.make(`tab ${label}`, (root) =>
    Locator.elements(root).filter(
      (node) =>
        node.props?.['accessibilityRole'] === 'tab' && node.props?.['accessibilityLabel'] === label,
    ),
  );

const tabBar = Locator.make('primary navigation tabbar', (root) =>
  Locator.elements(root).filter(
    (node) =>
      node.props?.['accessibilityRole'] === 'tablist' &&
      node.props?.['accessibilityLabel'] === 'Primary navigation',
  ),
);

const pageSheetModal = Locator.make('pageSheet modal', (root) =>
  Locator.elements(root).filter(
    (node) => node.tag === 'modal' && node.props?.['presentationStyle'] === 'pageSheet',
  ),
);

// main.ts mounts the app through `routed`. The mount returns once the root is up, so this proves that
// bottom tabs replace routes without piling up Back history, and pushing Gallery hides tabs until Back pops.
test('native bottom tabs switch routes without Back history and Gallery hides tabs until Back returns', async () => {
  const client = Define.clientOf([accessClient, notesClient, fondClient]);
  const pool = Pool.createPool(client.commands, {
    records: client.contracts.flatMap((contract) => contract.records),
    commands: client.contracts.flatMap((contract) => contract.commands),
  });
  pool.load({
    lastSyncId: 1,
    tables: {},
    groups: [
      Notes.notesOf.group(Access.generalSpaceId),
      Fond.pantryOf.group(Access.generalSpaceId),
      Fond.profilesOf.group(Access.generalSpaceId),
      Fond.checkinsOf.group(Access.generalSpaceId),
      Fond.mealVotesOf.group(Access.generalSpaceId),
      Fond.mealLogsOf.group(Access.generalSpaceId),
      Fond.shoppingListOf.group(Access.generalSpaceId),
      PersonalContract.mealPlanOf.group(Access.generalSpaceId),
    ],
    meta: {},
    pending: [],
  });
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const mounted = yield* Deferred.make<{
          readonly play: Effect.Success<ReturnType<typeof mount>>;
          readonly router: Effect.Success<typeof Router.Router>;
        }>();
        const app = yield* Effect.forkScoped(
          routed(
            Effect.gen(function* () {
              const router = yield* Router.Router;
              const props = yield* RouterStack.props(AppRoute);
              const play = yield* mount(props);
              yield* Deferred.succeed(mounted, { play, router });
            }),
          ),
        );
        const { play, router } = yield* Deferred.await(mounted);

        yield* play.expect(button('Back')).toBeAbsent();
        yield* play.expect(tabBar).toExist();
        for (const label of ['Today', 'Pantry', 'Meals', 'Train']) {
          yield* play.expect(tab(label)).toExist();
        }
        yield* play.expect(button('Quick actions')).toExist();
        yield* play.expect(button('Account')).toExist();
        expect(play.root.all(tab('Today'))[0]?.props?.['accessibilityState']).toEqual({
          selected: true,
        });

        yield* play.fire(tab('Pantry'), 'press', {});
        yield* TestHost.settle;
        yield* play.expect(button('Back')).toBeAbsent();
        yield* play.expect(tabBar).toExist();
        expect(router.location().route._tag).toBe('Pantry');
        expect(play.root.all(tab('Pantry'))[0]?.props?.['accessibilityState']).toEqual({
          selected: true,
        });

        // Header Account button jumps to Account while keeping the bottom tab bar mounted
        yield* play.fire(button('Account'), 'press', {});
        yield* TestHost.settle;
        expect(router.location().route._tag).toBe('Account');
        yield* play.expect(tabBar).toExist();

        // Account "Sign in" button opens the SignIn route and Back returns cleanly
        yield* play.fire(button('Sign in'), 'press', {});
        yield* TestHost.settle;
        expect(router.location().route._tag).toBe('SignIn');
        yield* play.expect(tabBar).toBeAbsent();
        yield* play.fire(button('Back'), 'press', {});
        yield* TestHost.settle;
        expect(router.location().route._tag).toBe('Account');
        yield* play.expect(tabBar).toExist();

        // Quick actions + opens the sheet and navigates across modes & Shopping list
        yield* play.fire(button('Quick actions'), 'press', {});
        yield* TestHost.settle;
        yield* play.expect(Locator.text('Quick actions', { exact: true })).toExist();
        yield* play.expect(button('Ask Fond Agent')).toExist();
        yield* play.expect(button('Track meal')).toExist();
        yield* play.expect(button('Add groceries')).toExist();
        yield* play.expect(button('Shopping list')).toExist();

        yield* play.fire(button('Track meal'), 'press', {});
        yield* TestHost.settle;
        yield* play.expect(button('Take photo')).toExist();
        yield* play.expect(button('Analyze photo')).toExist();

        yield* play.fire(button('Back'), 'press', {});
        yield* TestHost.settle;
        yield* play.fire(button('Add groceries'), 'press', {});
        yield* TestHost.settle;
        yield* play.expect(button('Snap receipt')).toExist();
        yield* play.expect(button('Scan groceries')).toExist();

        yield* play.fire(button('Back'), 'press', {});
        yield* TestHost.settle;
        yield* play.fire(button('Ask Fond Agent'), 'press', {});
        yield* TestHost.settle;
        yield* play.expect(pageSheetModal).toExist();
        yield* play
          .expect(Locator.text('What are we cooking or grabbing?', { exact: true }))
          .toExist();
        yield* play.expect(field('Message Fond')).toExist();
        yield* play.expect(button('Take photo for Fond Agent')).toExist();
        yield* play.expect(button('Choose photo for Fond Agent')).toExist();
        yield* play.expect(button('Close')).toExist();
        expect(play.root.all(button('Send'))[0]?.props?.['accessibilityState']).toEqual({
          disabled: true,
        });
        yield* play.fire(field('Message Fond'), 'input', { value: 'Plan dinner tonight' });
        yield* TestHost.settle;
        expect(play.root.all(button('Send'))[0]?.props?.['accessibilityState']).toEqual({
          disabled: false,
        });

        yield* play.fire(button('Back'), 'press', {});
        yield* TestHost.settle;
        yield* play.fire(button('Shopping list'), 'press', {});
        yield* TestHost.settle;
        expect(router.location().route._tag).toBe('Pantry');
        yield* play.expect(Locator.text('Shopping list is empty', { exact: true })).toExist();

        yield* router.push(AppRoute.Gallery());
        yield* TestHost.settle;
        yield* play.expect(Locator.text('Design system gallery', { exact: true })).toExist();
        yield* play.expect(button('Back')).toExist();
        yield* play.expect(tabBar).toBeAbsent();

        yield* play.fire(button('Back'), 'press', {});
        yield* TestHost.settle;
        expect(play.root.all(button('Back'))).toHaveLength(0);
        yield* play.expect(tabBar).toExist();
        expect(router.location().route._tag).toBe('Pantry');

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
        ),
      ),
    ),
  );
});
