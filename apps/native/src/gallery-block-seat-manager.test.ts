import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSeatManager } from '@/src/gallery-block-seat-manager';

const Inner = Native.component({
  name: 'NativeSeatManagerInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSeatManager(h)['block-seat-manager'](),
});

const Root = Native.component({
  name: 'NativeSeatManagerTest',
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

test('native seat manager increments seats, confirms, and revokes invite', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('11 of 12 seats used');

      yield* play.fire(labelled('More seats'), 'press');
      expect(play.root.text()).toContain('$16.00');

      yield* play.fire(labelled('Review change'), 'press');
      yield* play.fire(labelled('Confirm change'), 'press');
      expect(play.root.text()).toContain('Added 1 seat. $16.00 charged today.');

      yield* play.fire(labelled('Revoke invite for k.adeyemi@harbourstreet.example'), 'press');
      expect(play.root.text()).toContain('Invite revoked.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
