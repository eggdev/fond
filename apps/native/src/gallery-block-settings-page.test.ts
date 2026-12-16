import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSettingsPage } from '@/src/gallery-block-settings-page';

const Inner = Native.component({
  name: 'NativeSettingsPageInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSettingsPage(h)['block-settings-page'](),
});

const Root = Native.component({
  name: 'NativeSettingsPageTest',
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

test('native settings page switches tabs and saves changes', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Account settings');
      expect(play.root.text()).toContain('Your profile');

      yield* play.fire(labelled('Remove'), 'press');
      expect(play.root.text()).toContain('1 unsaved change');

      yield* play.fire(labelled('Save'), 'press');
      expect(play.root.text()).toContain('1 change saved.');

      yield* play.fire(labelled('Notifications'), 'press');
      expect(play.root.text()).toContain('New bookings');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
