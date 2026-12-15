import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockLayoutMorph } from '@/src/gallery-block-layout-morph';

const Inner = Native.component({
  name: 'NativeLayoutMorphInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockLayoutMorph(h)['block-layout-morph'](),
});

const Root = Native.component({
  name: 'NativeLayoutMorphTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).includes(label)),
  );

test('native layout morph switches layouts, opens a room, and requests it', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Rooms to book by the hour');
      expect(play.root.text()).toContain('Treatment room 1');

      yield* play.fire(labelled('List'), 'press');
      yield* play.fire(labelled('Stack'), 'press');

      yield* play.fire(labelled('Treatment room 1'), 'press');
      expect(play.root.text()).toContain('A couch, a sink and a window onto the quay.');

      yield* play.fire(labelled('Request this room'), 'press');
      expect(play.root.text()).toContain('Requested for tomorrow');

      yield* play.fire(labelled('Close'), 'press');
      expect(play.root.text()).not.toContain('A couch, a sink and a window onto the quay.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
