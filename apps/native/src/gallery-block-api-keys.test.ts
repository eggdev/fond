import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockApiKeys } from '@/src/gallery-block-api-keys';

const Inner = Native.component({
  name: 'NativeApiKeysInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockApiKeys(h)['block-api-keys'](),
});

const Root = Native.component({
  name: 'NativeApiKeysTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
});

const labelled = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );

test('native api keys creates a key with a one-time secret and then masks it', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('Unused for 143 days');

      yield* play.fire(labelled('Create key'), 'press');
      yield* play.fire(labelled('Create key from form'), 'press');
      expect(play.root.text()).toContain('Name the key so you can tell it apart later.');

      yield* play.fire(labelled('Key name'), 'input', { value: 'Front desk tablet' });
      yield* play.fire(labelled('Create key from form'), 'press');
      expect(play.root.text()).toContain('Front desk tablet is ready');
      expect(play.root.text()).toMatch(/fh_test_[a-z2-7]{32}/u);

      yield* play.fire(labelled('I saved it'), 'press');
      expect(play.root.text()).not.toContain('Copy the secret now.');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('native api keys revokes a key in two steps, each button named for its key', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* play.fire(labelled('Show details for Staging checks'), 'press');
      expect(play.root.text()).toContain('912');

      yield* play.fire(labelled('Revoke Staging checks'), 'press');
      yield* play.fire(labelled('Keep Staging checks'), 'press');
      expect(play.root.text()).toContain('fh_test_••••a71c');

      yield* play.fire(labelled('Revoke Staging checks'), 'press');
      yield* play.fire(labelled('Revoke Staging checks now'), 'press');
      expect(play.root.text()).not.toContain('fh_test_••••a71c');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
