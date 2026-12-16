import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryBlockEnvVariables } from '@/src/gallery-block-env-variables';

const Inner = Native.component({
  name: 'NativeEnvVariablesInner',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockEnvVariables(h)['block-env-variables'](),
});

const Root = Native.component({
  name: 'NativeEnvVariablesTest',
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

test('native env variables searches, adds variable, and switches to compare view', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      expect(play.root.text()).toContain('DATABASE_URL');
      expect(play.root.text()).toContain('6 keys in 3 environments');

      yield* play.fire(labelled('Search keys'), 'input', { value: 'SMS' });
      expect(play.root.text()).toContain('SMS_SENDER_KEY');
      expect(play.root.text()).not.toContain('DATABASE_URL');

      yield* play.fire(labelled('Search keys'), 'input', { value: '' });
      yield* play.fire(labelled('Add variable'), 'press');
      yield* play.fire(labelled('Key'), 'input', { value: 'clinic timezone' });
      yield* play.fire(labelled('Value'), 'input', { value: 'Europe/Dublin' });
      yield* play.fire(
        Locator.make('Submit add variable', (root) =>
          Locator.elements(root)
            .filter((n) => String(n.props?.['accessibilityLabel']).startsWith('Add variable'))
            .slice(1, 2),
        ),
        'press',
      );
      expect(play.root.text()).toContain('CLINIC_TIMEZONE');

      yield* play.fire(labelled('Compare'), 'press');
      expect(play.root.text()).toContain('Differs');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
