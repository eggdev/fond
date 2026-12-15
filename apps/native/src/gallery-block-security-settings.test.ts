import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockSecuritySettings } from '@/src/gallery-block-security-settings';

const Inner = Native.component({
  name: 'NativeSecuritySettingsInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockSecuritySettings(h)['block-security-settings'](),
});

const Root = Native.component({
  name: 'NativeSecuritySettingsTest',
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

const exact = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => String(n.props?.['accessibilityLabel']) === label),
  );

test('native security settings walks through 2FA and revokes a device', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Security for Amara Osei');

      yield* play.fire(labelled('Enable'), 'press');
      expect(play.root.text()).toContain('How should codes reach you?');

      yield* play.fire(labelled('Continue'), 'press');
      yield* play.fire(labelled('6-digit code'), 'input', { value: '654321' });
      yield* play.fire(exact('Confirm'), 'press');
      expect(play.root.text()).toContain('7Q4M-2KXD');

      yield* play.fire(labelled('Turn on'), 'press');
      expect(play.root.text()).toContain('Two-factor sign-in is on.');

      yield* play.fire(labelled('Revoke Windows desktop'), 'press');
      expect(play.root.text()).not.toContain('Edge on Windows');
      yield* play.fire(labelled('Undo'), 'press');
      expect(play.root.text()).toContain('Edge on Windows');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
