import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { gallerySidebar } from '@/src/gallery-sidebar';

const Gallery = Html.component({
  name: 'SidebarGalleryTest',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => h.div.children(gallerySidebar(h).sidebar(), gallerySidebar(h)['sidebar-nav']()),
});

test('web sidebar collapses, expands, and selects an item', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Gallery, {});
        yield* play.click(HtmlLocator.role('button', { name: 'Collapse' }));
        expect(play.root.get(HtmlLocator.role('button', { name: 'Expand' }))).toBeDefined();
        yield* play.click(HtmlLocator.role('button', { name: 'Expand' }));
        yield* play.click(HtmlLocator.role('link', { name: 'Calendar' }));
        expect(
          play.root.get(HtmlLocator.role('link', { name: 'Calendar' })).attrs?.['aria-current'],
        ).toBe('page');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

test('web sidebar nav switches active item and increments New task badge', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Gallery, {});
        yield* play.click(HtmlLocator.role('button', { name: 'Inbox' }));
        expect(
          play.root.get(HtmlLocator.role('button', { name: 'Inbox' })).attrs?.['aria-current'],
        ).toBe('page');
        yield* play.click(HtmlLocator.role('button', { name: 'New task' }));
        expect(play.root.text()).toContain('5');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});

/** A primary click with modifier keys, as the browser sends it. */
const clickWith = (keys: { readonly ctrl?: boolean; readonly meta?: boolean }) => ({
  button: 0,
  x: 0,
  y: 0,
  shift: false,
  ctrl: keys.ctrl ?? false,
  alt: false,
  meta: keys.meta ?? false,
  pointerId: 1,
  pointerType: 'mouse' as const,
});

test('web sidebar items are links: a plain click selects, a modified click leaves it to a new tab', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Gallery, {});
        const documents = HtmlLocator.role('link', { name: 'Documents' });
        expect(play.root.get(documents).attrs?.['href']).toBe('#documents');
        yield* play.fire(documents, 'click', clickWith({ ctrl: true }));
        yield* play.expectIgnored();
        yield* play.fire(documents, 'click', clickWith({ meta: true }));
        yield* play.expectIgnored();
        expect(play.root.get(documents).attrs?.['aria-current']).toBeUndefined();
        yield* play.fire(documents, 'click', clickWith({}));
        expect(play.root.get(documents).attrs?.['aria-current']).toBe('page');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ) as Effect.Effect<void, unknown, never>,
  );
});
