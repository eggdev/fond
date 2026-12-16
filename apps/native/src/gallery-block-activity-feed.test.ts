import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockActivityFeed } from '@/src/gallery-block-activity-feed';

const Inner = Native.component({
  name: 'NativeActivityFeedInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockActivityFeed(h)['block-activity-feed'](),
});
const Root = Native.component({
  name: 'NativeActivityFeedTest',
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

test('native feed filters, opens an event, marks all read and brings in new updates', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('5');
      expect(play.root.text()).toContain('unread');
      expect(play.root.text()).toContain('Tomás Reyes');
      expect(play.root.text()).toContain('1 new update');

      yield* play.fire(labelled('Comments'), 'press');
      expect(play.root.text()).toContain('Amara Osei');
      expect(play.root.text()).not.toContain('Tomás Reyes');

      const row = labelled('Amara Osei commented on Reminder timing');
      expect(play.root.get(row).props?.['accessibilityState']).toEqual({ expanded: false });
      yield* play.fire(row, 'press');
      expect(play.root.get(row).props?.['accessibilityState']).toEqual({ expanded: true });
      expect(play.root.text()).toContain('Harbour Street lost four slots');

      yield* play.fire(labelled('Mark all read'), 'press');
      expect(play.root.text()).toContain('All read');

      yield* play.fire(labelled('Show 1 new update'), 'press');
      expect(play.root.text()).not.toContain('new update');
      expect(play.root.text()).toContain('Priya Nair');

      yield* TestClock.adjust('4500 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('1 new update');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
