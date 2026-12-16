import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockIntegrations } from '@/src/gallery-block-integrations';

const Inner = Native.component({
  name: 'NativeIntegrationsInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockIntegrations(h)['block-integrations'](),
});

const Root = Native.component({
  name: 'NativeIntegrationsTest',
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

test('native integrations searches, configures, and disconnects', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Tidewell Calendar');
      expect(play.root.text()).toContain('Daybreak');

      yield* play.fire(labelled('Search tools'), 'input', { value: 'daybreak' });
      expect(play.root.text()).toContain('Daybreak');
      expect(play.root.text()).not.toContain('Tidewell Calendar');

      yield* play.fire(labelled('Clear search'), 'press');
      expect(play.root.text()).toContain('Tidewell Calendar');

      yield* play.fire(labelled('Configure Tidewell Calendar, connected'), 'press');
      expect(play.root.text()).toContain('Sync changes both ways');

      yield* play.fire(labelled('Disconnect Tidewell Calendar'), 'press');
      expect(play.root.text()).toContain('Tidewell Calendar disconnected.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
