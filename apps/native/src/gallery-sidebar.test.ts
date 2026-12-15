import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { gallerySidebar } from '@/src/gallery-sidebar';

const GallerySamples = Native.component({
  name: 'SidebarGallerySamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => h.view.children(gallerySidebar(h).sidebar(), gallerySidebar(h)['sidebar-nav']()),
});
const Root = Native.component({
  name: 'SidebarGalleryRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => GallerySamples(h, {}) }),
});
const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((el) => el.props?.['accessibilityLabel'] === label),
  );

test('native sidebar collapses, expands, and selects an item', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.fire(labelled('Collapse'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelled('Expand'), 'press');
      yield* TestHost.settle;
      yield* play.fire(labelled('Calendar'), 'press');
      yield* TestHost.settle;
      // A destination item opens a place, so it takes the link role; Account has no href.
      expect(play.root.get(labelled('Calendar')).props?.['accessibilityRole']).toBe('link');
      expect(play.root.get(labelled('Account')).props?.['accessibilityRole']).toBe('button');
      expect(play.root.get(labelled('Calendar')).props?.['accessibilityState']).toMatchObject({
        selected: true,
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('native sidebar nav switches active item and increments New task badge', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.fire(labelled('Inbox'), 'press');
      yield* TestHost.settle;
      expect(play.root.get(labelled('Inbox')).props?.['accessibilityState']).toMatchObject({
        selected: true,
      });
      yield* play.fire(labelled('New task'), 'press');
      yield* TestHost.settle;
      expect(play.root.get(Locator.text('5'))).toBeDefined();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
