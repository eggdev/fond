import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockUsagePricing } from '@/src/gallery-block-usage-pricing';

const Inner = Native.component({
  name: 'NativeUsagePricingInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockUsagePricing(h)['block-usage-pricing'](),
});

const Root = Native.component({
  name: 'NativeUsagePricingTest',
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

test('native usage pricing switches billing period and adjusts sliders', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Find your Fernhill plan');
      expect(play.root.text()).toContain('$144.00');
      expect(play.root.text()).toContain('Start a free trial of Practice');

      yield* play.fire(labelled('Yearly'), 'press');
      expect(play.root.text()).toContain('-$28.80');
      expect(play.root.text()).toContain('$115.20');

      yield* play.fire(labelled('Practitioners'), 'accessibilityAction', {
        actionName: 'increment',
      });
      expect(play.root.text()).toContain('7 practitioners');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
