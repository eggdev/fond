import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockOnboardingIllustration } from '@/src/gallery-block-onboarding-illustration';

const Inner = Native.component({
  name: 'NativeOnboardingIllustrationInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockOnboardingIllustration(h)['block-onboarding-illustration'](),
});

const Root = Native.component({
  name: 'NativeOnboardingIllustrationTest',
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

test('native onboarding illustration steps through tour and skips', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Step 1 of 4');
      expect(play.root.text()).toContain('Bring your clinic in');

      yield* play.fire(labelled('Next'), 'press');
      expect(play.root.text()).toContain('Step 2 of 4');
      expect(play.root.text()).toContain('Forms ready on day one');

      yield* play.fire(labelled('Back'), 'press');
      expect(play.root.text()).toContain('Step 1 of 4');

      yield* play.fire(labelled('Skip'), 'press');
      expect(play.root.text()).toContain('Your tour is done');
      expect(play.root.text()).toContain('Replay the tour');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
