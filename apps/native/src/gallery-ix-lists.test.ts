import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxLists } from '@/src/gallery-ix-lists';

const route = (name: 'ix-reorder-list' | 'ix-load-more') => {
  const Inner = Native.component({
    name: `NativeGalleryIxListsInner-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxLists(h)[name](),
  });
  return Native.component({
    name: `NativeGalleryIxListsRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};

const run = <A>(
  body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost | TestDevice.TestDevice>,
) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

const firstLoadMore = Locator.make('first Load more', (root) =>
  Locator.elements(root)
    .filter((node) => node.props?.['accessibilityLabel'] === 'Load more')
    .slice(0, 1),
);

test('native ix-reorder-list moves items up and down and commits the new order', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-reorder-list'), {});
      yield* TestHost.settle;

      expect(play.root.text()).toContain('Committed: none');

      yield* play.fire(labelled('Move Unit walkthrough down'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Committed: keys, walk, photos, meter, lease');

      yield* play.fire(labelled('Move Unit walkthrough up'), 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Committed: walk, keys, photos, meter, lease');
    }),
  ));

test('native ix-load-more loads incrementally through error retry and complete state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* Play.make(route('ix-load-more'), {});
      yield* TestHost.settle;

      yield* play.fire(firstLoadMore, 'press');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Loading');

      yield* Effect.sleep(100);
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Could not load. Try again');

      yield* play.fire(labelled('Could not load. Try again'), 'press');
      yield* Effect.sleep(100);
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Item 9');

      yield* play.fire(firstLoadMore, 'press');
      yield* Effect.sleep(100);
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Item 12');
      expect(play.root.text()).toContain('You are all caught up');
    }),
  ));
