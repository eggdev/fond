import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockTaskBreakdown } from '@/src/gallery-block-task-breakdown';

const Inner = Native.component({
  name: 'NativeTaskBreakdownInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockTaskBreakdown(h)['block-task-breakdown'](),
});

const Root = Native.component({
  name: 'NativeTaskBreakdownTest',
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

test('native task breakdown streams a plan, redrafts a task, and sends to tracker', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Plan a goal');

      yield* play.fire(labelled('Break it down'), 'press');
      expect(play.root.text()).toContain('Stop');

      yield* TestClock.adjust('6000 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Pilot at Harbour Street and measure filled slots');

      yield* play.fire(labelled('Draft task 1 again'), 'press');
      yield* TestClock.adjust('2000 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Sit with two front desks for a morning of cancellations');

      yield* play.fire(labelled('Send to tracker'), 'press');
      yield* TestClock.adjust('3000 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Created FH-301');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
