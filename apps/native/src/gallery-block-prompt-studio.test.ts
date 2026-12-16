import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockPromptStudio } from '@/src/gallery-block-prompt-studio';

const Inner = Native.component({
  name: 'NativePromptStudioInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockPromptStudio(h)['block-prompt-studio'](),
});

const Root = Native.component({
  name: 'NativePromptStudioTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']) === label),
  );

test('native prompt studio runs a test case, compares and promotes', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Visit reminder');

      yield* play.fire(labelled('Child check-up'), 'press');
      yield* play.fire(labelled('Run test'), 'press');
      expect(play.root.text()).toContain('Thinking');

      for (let i = 0; i < 60; i++) {
        yield* TestClock.adjust('42 millis');
        yield* TestHost.settle;
      }
      expect(play.root.text()).toContain('Reply finished.');
      expect(play.root.text()).toContain('Hello Tomas');

      yield* play.fire(labelled('Compare with production'), 'press');
      expect(play.root.text()).toContain('Changes from v3 to v4');

      yield* play.fire(labelled('Promote v4'), 'press');
      expect(play.root.text()).toContain('v4 is now in production.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
