import { expect, test } from 'bun:test';

import * as Gate from '@features/notes/gate';
import * as ModelHome from '@features/notes/model/home';
import * as Access from '@repo/access/contract/access';
import { AppRoute } from '@repo/application/ui/routes';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import { Deferred, Effect, Layer } from 'effect';
import { Component, Router } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

const Home = Component.define(ModelHome.notesHomeDefinition)
  .make({
    ...ModelHome.notesHomeLogic,
    view: (h) => h.el('span').children('Home'),
  })
  .pipe(Component.provide(Gate.OpenNotes.layer));

test('the shared Home opens General through the loading gate before navigating', async () => {
  const pool = Pool.createPool([], { records: [], commands: [] });
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const requested = yield* Deferred.make<string>();
        const detach = pool.onLoadRequest((group) =>
          Deferred.doneUnsafe(requested, Effect.succeed(group)),
        );
        yield* Effect.addFinalizer(() => Effect.sync(detach));
        const router = yield* Router.Router;
        const home = yield* TestHost.mount(Home, {});
        home.send(ModelHome.HomeMessage.ClickedOpenNotes());
        yield* TestHost.settle;
        expect(yield* Deferred.await(requested)).toBe(`space:${Access.generalSpaceId}`);
        expect(router.location().route).toEqual(AppRoute.Home());
        pool.applyGroups([`space:${Access.generalSpaceId}`], []);
        yield* TestHost.settle;
        expect(router.location().route).toEqual(
          AppRoute.Notes({ search: { space: Access.generalSpaceId } }),
        );
      }),
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          Client.ClientSync.layer(pool),
          Router.memory({ routes: AppRoute, url: '/' }),
        ),
      ),
    ),
  );
});

test('route space resolution preserves explicit spaces and defaults missing or empty ones', () => {
  expect(ModelHome.notesSpaceId()).toBe(Access.generalSpaceId);
  expect(ModelHome.notesSpaceId('')).toBe(Access.generalSpaceId);
  expect(ModelHome.notesSpaceId('design & planning/?')).toBe('design & planning/?');
});
