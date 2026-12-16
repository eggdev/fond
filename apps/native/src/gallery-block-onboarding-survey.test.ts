import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockOnboardingSurvey } from '@/src/gallery-block-onboarding-survey';

const Inner = Native.component({
  name: 'NativeOnboardingSurveyInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockOnboardingSurvey(h)['block-onboarding-survey'](),
});

const Root = Native.component({
  name: 'NativeOnboardingSurveyTest',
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

test('native onboarding survey picks answers and advances to setup', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Welcome to Fernhill');
      expect(play.root.text()).toContain('Step 1 of 3');

      yield* play.fire(labelled('Dental'), 'press');
      yield* play.fire(labelled('Continue'), 'press');
      expect(play.root.text()).toContain('Step 2 of 3');

      yield* play.fire(labelled('Back'), 'press');
      expect(play.root.text()).toContain('Step 1 of 3');

      yield* play.fire(labelled('Continue'), 'press');
      yield* play.fire(labelled('Skip'), 'press');
      expect(play.root.text()).toContain('Step 3 of 3');

      yield* play.fire(labelled('Skip'), 'press');
      expect(play.root.text()).toContain('Setting up your workspace');
      expect(play.root.text()).toContain('Add visit types for dental');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
