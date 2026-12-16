import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockAiFeatureLaunch } from '@/src/gallery-block-ai-feature-launch';

const Inner = Native.component({
  name: 'NativeFeatureLaunchInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAiFeatureLaunch(h)['block-ai-feature-launch'](),
});
const Root = Native.component({
  name: 'NativeFeatureLaunchTest',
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

test('native launch card tours its steps, goes back to a picked one and answers its buttons', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('1 of 3');
      expect(play.root.text()).toContain('Spots the gap');

      yield* TestClock.adjust('3700 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('2 of 3');
      expect(play.root.get(labelled('Show step 2 of 3'))).toBeDefined();

      yield* play.fire(labelled('Show step 1 of 3'), 'press');
      expect(play.root.text()).toContain('1 of 3');

      yield* play.fire(labelled('Try it now'), 'press');
      expect(play.root.text()).toContain('A sample cancellation is on your calendar');
      yield* play.fire(labelled('Learn more'), 'press');
      expect(play.root.text()).toContain('The Gap filler guide opened in a new tab');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
