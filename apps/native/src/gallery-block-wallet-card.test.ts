import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockWalletCard } from '@/src/gallery-block-wallet-card';

const Inner = Native.component({
  name: 'NativeWalletCardInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockWalletCard(h)['block-wallet-card'](),
});

const Root = Native.component({
  name: 'NativeWalletCardTest',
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

test('native wallet card switches range, hides balance, records a deposit and expands activity', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Harbour Street');
      expect(play.root.text()).toContain('$18,420.55');

      yield* play.fire(labelled('Week'), 'press');
      expect(play.root.text()).toContain('2.1%');

      yield* play.fire(labelled('Hide balance'), 'press');
      expect(play.root.text()).toContain('$•••••••');
      yield* play.fire(labelled('Show balance'), 'press');
      expect(play.root.text()).toContain('$18,420.55');

      yield* play.fire(labelled('Deposit'), 'press');
      yield* play.fire(labelled('Deposit money'), 'input', { value: '100' });
      yield* play.fire(labelled('Confirm'), 'press');
      expect(play.root.text()).toContain('$18,520.55');
      expect(play.root.text()).toContain('Deposit: $100.00');

      expect(play.root.text()).not.toContain('Harbour Street rent');
      yield* play.fire(labelled('View all'), 'press');
      expect(play.root.text()).toContain('Harbour Street rent');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
