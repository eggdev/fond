import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockAvailabilityPicker } from '@/src/gallery-block-availability-picker';

const Inner = Native.component({
  name: 'NativeAvailabilityInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAvailabilityPicker(h)['block-availability-picker'](),
});

const Root = Native.component({
  name: 'NativeAvailabilityTest',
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

test('native availability picker names who would miss a slot and confirms the choice', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Wednesday, Nov 18, 9:00 AM to 9:45 AM');
      expect(play.root.text()).not.toContain('would miss it');

      yield* play.fire(labelled('Thursday, Nov 19, 1 open slot'), 'press');
      expect(play.root.text()).toContain('Thursday, Nov 19, 12:00 PM to 12:45 PM');

      yield* play.fire(labelled('10:00 AM to 10:45 AM. Ines and Noor and Lena are busy.'), 'press');
      expect(play.root.text()).toContain('3 of 4 people would miss it');

      yield* play.fire(labelled('Confirm time'), 'press');
      expect(play.root.text()).toContain('Invites sent for Thursday, Nov 19, 10:00 AM to 10:45 AM');

      yield* play.fire(labelled('Friday, Nov 20, 2 open slots'), 'press');
      expect(play.root.text()).not.toContain('Invites sent');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
