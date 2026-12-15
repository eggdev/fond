import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockCatchUp } from '@/src/gallery-block-catch-up';

const Inner = Native.component({
  name: 'NativeCatchUpInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCatchUp(h)['block-catch-up'](),
});

const Root = Native.component({
  name: 'NativeCatchUpTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native catch-up switches range, starts reading, and stops', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Welcome back, Priya');
      expect(play.root.text()).toContain('4 tools connected');

      yield* play.fire(labelled('1 day'), 'press');
      expect(play.root.text()).toContain('for the last 1 day');

      yield* play.fire(labelled('Catch me up'), 'press');
      expect(play.root.text()).toContain('Reading your tools');

      yield* play.fire(labelled('Stop reading'), 'press');
      expect(play.root.text()).toContain('Stopped, 0 of 3 read');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
