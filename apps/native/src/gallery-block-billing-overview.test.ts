import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockBillingOverview } from '@/src/gallery-block-billing-overview';

const Inner = Native.component({
  name: 'NativeBillingOverviewInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockBillingOverview(h)['block-billing-overview'](),
});

const Root = Native.component({
  name: 'NativeBillingOverviewTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );

test('native billing overview switches plan and flags the seats that are over the limit', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Near the limit');

      yield* play.fire(labelled('See all plans'), 'press');
      yield* play.fire(labelled('Solo'), 'press');
      yield* play.fire(labelled('Confirm plan'), 'press');
      expect(play.root.text()).toContain(
        'Switched to Solo. The new price starts at your next renewal.',
      );
      expect(play.root.text()).toContain('Over the limit');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native billing overview checks the card form and copies a receipt', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(labelled('Update card'), 'press');
      yield* play.fire(labelled('Save card'), 'press');
      expect(play.root.text()).toContain('Enter the card number.');

      yield* play.fire(labelled('Card number'), 'input', { value: '4242 4242 4242 9876' });
      yield* play.fire(labelled('Expiry'), 'input', { value: '11/29' });
      yield* play.fire(labelled('Save card'), 'press');
      expect(play.root.text()).toContain('Card updated.');
      expect(play.root.text()).toContain('•••• 9876');

      expect(play.root.text()).toContain('Nov 1, 2026');
      yield* play.fire(labelled('Copy invoice for Nov 1, 2026'), 'press');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
