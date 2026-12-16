import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIconButton } from '@/src/gallery-icon-button';

const Samples = Native.component({
  name: 'IconButtonGallerySamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({ init: () => null, update: {}, view: (h) => galleryIconButton(h)['icon-button']() });
const Root = Native.component({
  name: 'IconButtonGalleryTest',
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

test('native icon button gallery exposes all variants and disabled state', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      for (const variant of ['default', 'secondary', 'outline', 'ghost', 'destructive']) {
        for (const size of ['xs', 'sm', 'default', 'lg', 'xl']) {
          expect(play.root.get(labelled(`${variant} ${size}`)).props?.['accessibilityRole']).toBe(
            'button',
          );
        }
      }
      expect(play.root.get(labelled('Disabled')).props?.['accessibilityState']).toMatchObject({
        disabled: true,
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
