import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { blockMultiStepForm } from '@repo/design-system/ui/native/block-multi-step-form';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockMultiStepForm } from '@/src/gallery-block-multi-step-form';

const Inner = Native.component({
  name: 'NativeMultiStepFormInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMultiStepForm(h)['block-multi-step-form'](),
});

const FastInner = Native.component({
  name: 'NativeMultiStepFormFastInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => blockMultiStepForm(h, { key: 'multi-step-form-fast', createMs: 50 }),
});

const wrap = (inner: typeof Inner | typeof FastInner) =>
  Native.component({
    name: 'NativeMultiStepFormTest',
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => inner(h, {}) }),
  });

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']).startsWith(label)),
  );

test('native multi-step form validates clinic name and completes all 4 steps', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(wrap(Inner), {});
      expect(play.root.text()).toContain('Set up your clinic');
      expect(play.root.text()).toContain('Your clinic');

      yield* play.fire(labelled('Continue'), 'press');
      expect(play.root.text()).toContain('Enter the clinic name.');

      const fast = yield* Play.make(wrap(FastInner), {});
      yield* fast.fire(labelled('Clinic name'), 'input', { value: 'Harbour Street Physio' });
      yield* fast.fire(labelled('Continue'), 'press');
      expect(fast.root.text()).toContain('Opening hours');

      yield* fast.fire(labelled('Continue'), 'press');
      expect(fast.root.text()).toContain('Rooms and team');

      yield* fast.fire(labelled('Continue'), 'press');
      expect(fast.root.text()).toContain('Check and create');
      expect(fast.root.text()).toContain('Harbour Street Physio');

      yield* fast.fire(labelled('Create Harbour Street Physio'), 'press');
      yield* TestClock.adjust('200 millis');
      yield* TestHost.settle;
      expect(fast.root.text()).toContain('Harbour Street Physio is ready');

      yield* fast.fire(labelled('Start again'), 'press');
      expect(fast.root.text()).toContain('Your clinic');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'), TestClock.layer())),
    ),
  );
});
