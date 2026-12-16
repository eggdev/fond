import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { TestClock } from 'effect/testing';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockProfilePage } from '@/src/gallery-block-profile-page';

const Inner = Native.component({
  name: 'NativeProfilePageInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockProfilePage(h)['block-profile-page'](),
});

const Root = Native.component({
  name: 'NativeProfilePageTest',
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

test('native profile page switches tabs and stars projects', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Amara Okafor');
      expect(play.root.text()).toContain('Signed off the new knee rehab plan');

      yield* play.fire(
        Locator.make('Projects tab', (root) =>
          Locator.elements(root)
            .filter((n) => n.props?.['accessibilityRole'] === 'tab')
            .slice(1, 2),
        ),
        'press',
      );
      expect(play.root.text()).toContain('Knee rehab protocol');

      yield* play.fire(labelled('Star Knee rehab protocol'), 'press');
      expect(play.root.text()).toContain('19');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), TestDevice.layer('ios'))),
    ),
  );
});
