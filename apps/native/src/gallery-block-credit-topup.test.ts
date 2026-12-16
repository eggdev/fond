import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockCreditTopup } from '@/src/gallery-block-credit-topup';

const Inner = Native.component({
  name: 'NativeCreditTopupInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCreditTopup(h)['block-credit-topup'](),
});

const Root = Native.component({
  name: 'NativeCreditTopupTest',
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

test('native credit topup selects packs, toggles auto top-up, changes card, and buys credits', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Reminder credits');
      expect(play.root.text()).toContain('412');
      expect(play.root.text()).toContain('Running low');

      yield* play.fire(labelled('12,000 credits'), 'press');
      expect(play.root.text()).toContain('Buy 14,000 credits');

      yield* play.fire(labelled('Change'), 'press');
      expect(play.root.text()).toContain('Mastercard ending 4444');

      yield* play.fire(labelled('Top up on its own'), 'change', { checked: true });
      expect(play.root.text()).toContain('Auto top-up is on: 12,000 credits');

      yield* play.fire(labelled('Buy 14,000 credits'), 'press');
      expect(play.root.text()).toContain('Added 14,000 credits for $200.00.');
      expect(play.root.text()).toContain('14,412');
      expect(play.root.text()).toContain('Well stocked');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
