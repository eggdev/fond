import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockResearchRun } from '@/src/gallery-block-research-run';

const Inner = Native.component({
  name: 'NativeResearchRunInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockResearchRun(h)['block-research-run'](),
});

const Root = Native.component({
  name: 'NativeResearchRunTest',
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

test('native research run completes, launches follow-up and stops', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain(
        'Why do Harbour Street and Mill Lane lose so many bookings to late cancellations?',
      );

      for (let i = 0; i < 210; i++) {
        yield* TestClock.adjust('30 millis');
        yield* TestHost.settle;
      }
      expect(play.root.text()).toContain('Researched in');
      expect(play.root.text()).toContain('6 sources read');

      yield* play.fire(labelled('What would earlier reminder texts change?'), 'press');
      expect(play.root.text()).toContain('Researching for 00:00');

      yield* play.fire(labelled('Stop'), 'press');
      expect(play.root.text()).toContain('Stopped after');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
