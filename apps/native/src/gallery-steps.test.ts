import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { gallerySteps } from '@/src/gallery-steps';

const Samples = Native.component({
  name: 'StepsSamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => gallerySteps(h).steps(),
});
const Root = Native.component({
  name: 'StepsRoot',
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

test('native steps expose completed and current labels in both orientations', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});

      yield* play.expect(labelled('Account, Create a login, Completed')).toExist();
      const property = labelled('Property, Pick a building, Current step');
      yield* play.expect(property).toExist();
      expect(play.root.get(property).props?.['accessibilityState']).toMatchObject({
        selected: true,
      });
      yield* play.expect(labelled('Lease, Review terms, Current step')).toExist();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
