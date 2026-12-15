import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockModelPicker } from '@/src/gallery-block-model-picker';

const Inner = Native.component({
  name: 'NativeModelPickerInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockModelPicker(h)['block-model-picker'](),
});
const Root = Native.component({
  name: 'NativeModelPickerTest',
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

const layer = Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'));

test('native model picker asks the server for a model and an effort', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Model for the clinic assistant');
      expect(play.root.text()).toContain('Juniper 3 from Kestrel.');
      expect(play.root.text()).toContain('400K');
      expect(play.root.text()).toContain('$3.00');

      yield* play.fire(labelled('Model: Juniper 3, Medium effort'), 'press');
      yield* play.fire(labelled('High, Thorough'), 'press');
      expect(play.root.text()).toContain('Thorough');
      expect(play.root.get(labelled('Saving the choice'))).toBeDefined();
      expect(play.root.get(labelled('Low, Fastest')).props?.['accessibilityState']).toMatchObject({
        disabled: true,
      });
      expect(play.root.get(labelled('Larch Flash')).props?.['accessibilityState']).toMatchObject({
        disabled: true,
      });
      expect(play.root.text()).toContain('Saving the choice');
      yield* TestClock.adjust('500 millis');
      yield* TestHost.settle;
      expect(Locator.all(play.root.container, labelled('Saving the choice')).length).toBe(0);
      expect(play.root.get(labelled('Larch Flash')).props?.['accessibilityState']).toMatchObject({
        disabled: false,
      });

      yield* play.fire(labelled('Larch Flash'), 'press');
      expect(play.root.text()).toContain('Larch Flash from Brightwater.');
      expect(play.root.text()).toContain('200K');
      expect(play.root.text()).toContain('$0.40');
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});

test('native model picker shows its loading, error and empty states', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.get(labelled('Loading the models'))).toBeDefined();
      expect(play.root.text()).toContain('The models did not load. Check your connection');
      expect(play.root.get(labelled('Try again'))).toBeDefined();
      expect(play.root.text()).toContain('No models are switched on');
    }).pipe(Effect.scoped, Effect.provide(layer)),
  );
});
