import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxIconTile } from '@/src/gallery-ix-icon-tile';

const Samples = Html.component({
  name: 'IxIconTileGallerySamples',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryIxIconTile(h)['ix-icon-tile'](),
});

test('web icon tile gallery draws five variants of seven tiles and a link tile', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples, {});
        const tiles = Locator.all(play.root.container, Locator.attr('data-slot', 'icon-tile'));
        expect(tiles).toHaveLength(36);
        const variants = ['outline', 'elevated', 'soft', 'solid', 'frame'];
        for (const variant of variants) {
          const row = tiles.filter((tile) => tile.attrs?.['data-variant'] === variant);
          expect(row.length).toBeGreaterThanOrEqual(7);
          // The tinted tile retints itself, so a soft tile's fill follows its color.
          const tinted = row.filter((tile) => tile.attrs?.['style'] === 'color:var(--danger)');
          expect(tinted).toHaveLength(1);
        }
        const link = tiles.find((tile) => tile.tag === 'a');
        expect(link?.attrs?.['href']).toBe('#docs');
        expect(link?.attrs?.['aria-label']).toBe('Search documentation');
        expect(link?.attrs?.['data-variant']).toBe('soft');
      }).pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
