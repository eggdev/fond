import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockUsageBilling } from '@/src/gallery-block-usage-billing';

const Inner = Native.component({
  name: 'NativeUsageBillingInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockUsageBilling(h)['block-usage-billing'](),
});

const Root = Native.component({
  name: 'NativeUsageBillingTest',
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

test('native usage billing upgrades plan, edits alerts, and downloads invoices', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Usage and spend');
      expect(play.root.text()).toContain('Practice plan');
      expect(play.root.text()).toContain('Over the limit');

      yield* play.fire(labelled('Upgrade to Network'), 'press');
      expect(play.root.text()).toContain('Network plan');
      expect(play.root.text()).toContain('You are on Network from the next invoice.');

      yield* play.fire(labelled('Remove the $300 alert'), 'press');
      expect(play.root.text()).toContain('At this pace you reach the $480 alert around Nov 21.');

      yield* play.fire(labelled('Download invoice, Oct 31, 2026'), 'press');
      expect(play.root.text()).toContain('Invoice for Oct 31, 2026 is downloading.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
