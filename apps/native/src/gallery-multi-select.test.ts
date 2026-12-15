import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryMultiSelect } from '@/src/gallery-multi-select';

const Samples = Native.component({
  name: 'MultiSelectSamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryMultiSelect(h)['multi-select'](),
});
const Root = Native.component({
  name: 'MultiSelectTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});
const label = (value: string) =>
  Locator.make(value, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === value),
  );
test('picking and removing a flavor updates the summary and native Back dismisses the picker', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(label('Remove Vanilla'), 'press');
      yield* play.expect(Locator.text('Selected: none')).toExist();
      yield* play.fire(label('Pick flavors'), 'press');
      yield* play.fire(label('Strawberry'), 'press');
      expect(play.root.get(label('Strawberry')).props?.['accessibilityState']).toMatchObject({
        selected: true,
      });
      yield* play.fire(Locator.tag('modal'), 'requestClose');
      expect(Locator.tag('modal').all(play.root.container)).toHaveLength(0);
      yield* play.expect(label('Remove Strawberry')).toExist();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
