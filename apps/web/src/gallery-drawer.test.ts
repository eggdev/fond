import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryDrawer } from '@/src/gallery-drawer';

const Samples = Html.component({
  name: 'DrawerSamples',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryDrawer(h).drawer(),
});

test('web drawer opens and dismisses with its close control', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples, {});
        yield* play.click(HtmlLocator.role('button', { name: 'Open Drawer' }));
        expect(play.root.all(Locator.attr('data-vaul-grip'))).toHaveLength(1);
        yield* play.expect(Locator.text('Move Goal')).toExist();
        yield* play.click(HtmlLocator.role('button', { name: 'Cancel' }));
        expect(() => play.root.get(Locator.text('Move Goal'))).toThrow();
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('a closed snap drawer reopens at its first snap point', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples, {});
        yield* play.click(HtmlLocator.role('button', { name: 'Open snap points' }));
        expect(play.root.all(Locator.attr('data-vaul-grip'))).toHaveLength(0);
        expect(play.root.all(Locator.attr('data-vaul-handle'))).toHaveLength(1);
        yield* play.click(HtmlLocator.role('button', { name: 'Half' }));
        expect(play.root.text()).toContain('Snap: 0.6');
        yield* play.click(HtmlLocator.role('button', { name: 'Close' }));
        yield* play.click(HtmlLocator.role('button', { name: 'Open snap points' }));
        expect(play.root.text()).toContain('Snap: 200px');
        expect(play.root.text()).not.toContain('Snap: 0.6');
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});
