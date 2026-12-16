import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockWebhookTester } from '@/src/gallery-block-webhook-tester';

const Inner = Native.component({
  name: 'NativeWebhookTesterInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockWebhookTester(h)['block-webhook-tester'](),
});

const Root = Native.component({
  name: 'NativeWebhookTesterTest',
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

test('native webhook tester reveals secret, sends a signed event and retries a failed delivery', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Test a webhook');
      expect(play.root.text()).toContain('Valid JSON');

      yield* play.fire(labelled('Show signing secret'), 'press');
      expect(play.root.text()).toContain('a81c5e07d2b43f9a');

      yield* play.fire(labelled('Send test event'), 'press');
      yield* TestClock.adjust('500 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('200 OK');
      expect(play.root.text()).toContain('Signature verified');

      yield* play.fire(labelled('Retry patient.updated'), 'press');
      yield* TestClock.adjust('800 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('All delivered');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
