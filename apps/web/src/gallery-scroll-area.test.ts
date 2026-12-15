import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryScrollArea } from '@/src/gallery-scroll-area';

const Gallery = Html.component({
  name: 'ScrollAreaGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({ init: () => null, update: {}, view: (h) => galleryScrollArea(h)['scroll-area']() });

type Session = { readonly root: { readonly container: Locator.Node } };
const elements = (play: Session) => Locator.elements(play.root.container);
const withAttr = (play: Session, name: string) =>
  elements(play).filter((node) => node.attrs?.[name] !== undefined);
/** The scrollbars: a separator also has an orientation, but no state. */
const bars = (play: Session, orientation: string) =>
  withAttr(play, 'data-orientation').filter(
    (node) => node.attrs?.['data-orientation'] === orientation && node.attrs['data-state'],
  );

test('web scroll area draws a viewport and the bars of each orientation', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Gallery, {});
        const viewports = withAttr(play, 'data-radix-scroll-area-viewport');
        expect(viewports).toHaveLength(3);
        // A vertical area, a horizontal one, and one that scrolls both ways with a corner.
        expect(bars(play, 'vertical')).toHaveLength(2);
        expect(bars(play, 'horizontal')).toHaveLength(2);
        expect(withAttr(play, 'data-scroll-area-corner')).toHaveLength(1);
        // Each bar starts hidden, with the thumb inside it.
        for (const bar of [...bars(play, 'vertical'), ...bars(play, 'horizontal')]) {
          expect(bar.attrs?.['data-state']).toBe('hidden');
          expect(bar.children?.some((child) => child.tag !== undefined)).toBe(true);
        }
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('web scroll area keeps the content in the viewport and draws every item', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Gallery, {});
        for (const text of ['Tags', 'v1.2.0-beta.50', 'v1.2.0-beta.1', 'Cell 1', 'Cell 40']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
        // A separator follows each of the fifty tags.
        expect(elements(play).filter((node) => node.attrs?.['role'] === 'none')).toHaveLength(50);
        expect(elements(play).filter((node) => node.tag === 'figure')).toHaveLength(6);
        expect(play.root.text()).toContain('Photo by Sebastian Pichler');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
