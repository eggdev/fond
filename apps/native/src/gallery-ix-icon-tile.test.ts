import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryIxIconTile } from '@/src/gallery-ix-icon-tile';

const Samples = Native.component({
  name: 'IxIconTileSamples',
  model: Schema.Null,
  message: Schema.Never,
  reads: Theme.nativeThemeReads,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryIxIconTile(h)['ix-icon-tile'](),
});
const Root = Native.component({
  name: 'IxIconTileRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(h, {}) }),
});

test('native icon tile gallery tints a soft tile from its color', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      const tiles = Locator.elements(play.root.container).filter(
        (node) => node.props?.['data-slot'] === 'icon-tile',
      );
      expect(tiles).toHaveLength(36);
      const soft = tiles.filter((node) => node.props?.['data-variant'] === 'soft');
      const fills = soft.map((node) => node.props?.['backgroundColor']);
      const { accent, danger } = NativeTokens.nativeTokens.light;
      expect(fills.filter((fill) => fill === `${accent}1A`)).toHaveLength(7);
      expect(fills.filter((fill) => fill === `${danger}1A`)).toHaveLength(1);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
