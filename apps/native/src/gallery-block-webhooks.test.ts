import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockWebhooks } from '@/src/gallery-block-webhooks';

const Inner = Native.component({
  name: 'NativeWebhooksInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockWebhooks(h)['block-webhooks'](),
});

const Root = Native.component({
  name: 'NativeWebhooksTest',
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

const exactLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );

test('native webhooks retries a failed delivery, switches endpoints and adds an endpoint', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('3 endpoints, 2 with failed deliveries');

      yield* play.fire(labelled('Retry visit.checked_in'), 'press');
      expect(play.root.text()).toContain('Retrying');
      yield* TestClock.adjust('1100 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Attempt 4 of 4');

      yield* play.fire(labelled('Billing sync'), 'press');
      expect(play.root.text()).toContain('invoice.paid');

      yield* play.fire(labelled('Add endpoint'), 'press');
      yield* play.fire(labelled('Name'), 'input', { value: 'Room display' });
      yield* play.fire(labelled('Endpoint address'), 'input', {
        value: 'https://display.clinic.example/hooks',
      });
      yield* play.fire(exactLabel('Add'), 'press');
      expect(play.root.text()).toContain('4 endpoints');
      expect(play.root.text()).toContain('Nothing has been posted to this endpoint yet.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
