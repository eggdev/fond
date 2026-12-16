import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryNativeSelect } from '@/src/gallery-native-select';

const Samples = Native.component({
  name: 'NativeSelectGallerySamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryNativeSelect(h)['native-select'](),
});
const Root = Native.component({
  name: 'NativeSelectGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});
const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native select changes selection and keeps disabled sample inert', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      const disabled = play.root.get(labelled('Disabled'));
      expect(disabled.props?.['accessibilityState']).toMatchObject({ disabled: true });
      yield* play.fire(labelled('Fruit'), 'press');
      yield* play.fire(labelled('Cherry'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Selected: cherry')).toExist();
      expect(disabled.props?.['accessibilityState']).toMatchObject({ disabled: true });
      yield* play.expect(Locator.text('Selected: cherry')).toExist();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
