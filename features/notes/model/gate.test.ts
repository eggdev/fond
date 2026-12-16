import { expect, test } from 'bun:test';

import * as Gate from '@features/notes/gate';
import { AppRoute } from '@repo/application/ui/routes';
import * as Pool from '@repo/sync/runtime/pool';
import * as Client from '@repo/sync/ui/client';
import { Deferred, Effect, Layer, Schema } from 'effect';
import { Component, Router, UiSchema } from 'effect/ui';
import { TestHost } from 'effect/ui/testing';

const Message = UiSchema.TaggedEnum({ Open: { spaceId: Schema.String } });
const Entry = Component.define({ name: 'GateTest', model: Schema.Null, message: Message })
  .make({
    init: () => null,
    update: { Open: ($, { spaceId }) => $.run(Gate.OpenNotes.make({ spaceId })) },
    view: (h) => h.el('span').children('Gate'),
  })
  .pipe(Component.provide(Gate.OpenNotes.layer));

test.each(['design & planning/?', ''])(
  'the notes gate loads the requested group before navigating from %s',
  async (input) => {
    const id = input || 'general';
    const pool = Pool.createPool([], { records: [], commands: [] });
    const result = await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const requested = yield* Deferred.make<string>();
          const detach = pool.onLoadRequest((group) =>
            Deferred.doneUnsafe(requested, Effect.succeed(group)),
          );
          yield* Effect.addFinalizer(() => Effect.sync(detach));
          const router = yield* Router.Router;
          const entry = yield* TestHost.mount(Entry, {});
          entry.send(Message.Open({ spaceId: input }));
          yield* TestHost.settle;
          expect(yield* Deferred.await(requested)).toBe(`space:${id}`);
          expect(router.location().route._tag).toBe('Home');
          pool.applyGroups([`space:${id}`], []);
          yield* TestHost.settle;
          return router.location();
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
    expect(result.route).toEqual(AppRoute.Notes({ search: { space: id } }));
    expect(new URL(result.url, 'https://example.test').searchParams.get('space')).toBe(id);
  },
);
