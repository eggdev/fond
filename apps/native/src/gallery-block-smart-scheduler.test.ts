import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSmartScheduler } from '@/src/gallery-block-smart-scheduler';

const Inner = Native.component({
  name: 'NativeSmartSchedulerInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSmartScheduler(h)['block-smart-scheduler'](),
});
const Root = Native.component({
  name: 'NativeSmartSchedulerTest',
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

test('native smart scheduler finds times, drafts and sends an invite', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Find a time');

      yield* play.fire(labelled('Find times'), 'press');
      expect(play.root.text()).toContain('Checking 3 calendars');

      yield* TestClock.adjust('1800 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Best');

      yield* play.fire(labelled('Draft invite'), 'press');
      expect(play.root.text()).toContain('3 guests');

      yield* play.fire(labelled('Send invite'), 'press');
      expect(play.root.text()).toContain('Invite sent to 3 people');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
