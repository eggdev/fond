import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { gallerySelect } from '@/src/gallery-select';

const Samples = Native.component({
  name: 'SelectGallerySamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => gallerySelect(h).select(),
});
const Root = Native.component({
  name: 'SelectGalleryTest',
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
const backDismissTarget = Locator.tag('modal');

test('native compound select updates controlled and default values and ignores disabled items', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      const disabled = play.root.get(labelled('Locked'));
      expect(disabled.props?.['accessibilityState']).toMatchObject({ disabled: true });
      yield* play.fire(labelled('Fruit'), 'press');
      const grapes = play.root.get(labelled('Grapes'));
      expect(grapes.props?.['accessibilityState']).toMatchObject({ disabled: true });
      expect(play.root.get(labelled('Fruit')).props?.['accessibilityState']).toMatchObject({
        expanded: true,
      });
      yield* play.fire(backDismissTarget, 'requestClose');
      yield* TestHost.settle;
      expect(play.root.get(labelled('Fruit')).props?.['accessibilityState']).toMatchObject({
        expanded: false,
      });
      yield* play.fire(labelled('Priority'), 'press');
      expect(play.root.get(labelled('Medium')).props?.['accessibilityState']).toMatchObject({
        selected: true,
      });
      yield* play.fire(labelled('High'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('High')).toExist();
      yield* play.fire(labelled('Size'), 'press');
      yield* play.fire(labelled('Large'), 'press');
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Size: lg')).toExist();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
