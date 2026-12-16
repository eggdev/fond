import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSupportWidget } from '@/src/gallery-block-support-widget';

const Inner = Native.component({
  name: 'NativeSupportWidgetInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSupportWidget(h)['block-support-widget'](),
});
const Root = Native.component({
  name: 'NativeSupportWidgetTest',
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

test('native support widget opens, searches articles, opens chat and receives a reply', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Scheduled exports');

      yield* play.fire(labelled('Help, 1 unread'), 'press');
      expect(play.root.text()).toContain('Hi Lena, how can we help?');

      yield* play.fire(labelled('Search help articles'), 'input', { value: 'pause' });
      expect(play.root.text()).toContain('1 article found');

      yield* play.fire(labelled('Pause or resume'), 'press');
      expect(play.root.text()).toContain('Did this help?');

      yield* play.fire(labelled('Yes'), 'press');
      expect(play.root.text()).toContain('Thanks. Glad it helped.');

      yield* play.fire(labelled('Back'), 'press');
      yield* play.fire(labelled('Chat with the team'), 'press');
      yield* play.fire(labelled('Message the team'), 'input', { value: 'Yes please' });
      yield* play.fire(labelled('Send'), 'press');
      expect(play.root.text()).toContain('Priya is writing');

      yield* TestClock.adjust('2000 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('The insurer connection expired on Friday.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
