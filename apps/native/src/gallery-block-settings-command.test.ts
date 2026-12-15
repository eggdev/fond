import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSettingsCommand } from '@/src/gallery-block-settings-command';

const Inner = Native.component({
  name: 'NativeSettingsCommandInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSettingsCommand(h)['block-settings-command'](),
});

const Root = Native.component({
  name: 'NativeSettingsCommandTest',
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

test('native settings command switches sections and opens search', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Workspace settings');
      expect(play.root.text()).toContain('Workspace name');

      yield* play.fire(labelled('Booking'), 'press');
      expect(play.root.text()).toContain('Online booking');

      yield* play.fire(labelled('Search settings'), 'press');
      expect(play.root.text()).toContain('Approved email domain');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
