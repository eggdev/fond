import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryDrawer } from '@/src/gallery-drawer';
import { galleryOverlays } from '@/src/gallery-overlays';

const Samples = Html.component({
  name: 'OverlaySamples',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.div.children(
      galleryOverlays(h).dialog(),
      galleryOverlays(h)['alert-dialog'](),
      galleryOverlays(h).sheet(),
      galleryDrawer(h).drawer(),
    ),
});

const run = (effect: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(effect).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('the drawer popup keeps the id its trigger controls, so an outside press is outside it', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Samples, {});
      const trigger = HtmlLocator.role('button', { name: 'Open Drawer' });
      yield* play.click(trigger);
      const popup = play.root.get(Locator.attr('data-vaul-drawer'));
      const controlled = play.root.get(trigger).attrs?.['aria-controls'];
      expect(popup.attrs?.['id']).toBe(controlled);
      expect(typeof popup.attrs?.['data-vaul-uid']).toBe('string');
    }),
  );
});

test('the drawer backdrop sits in the portal that hears outside presses', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Samples, {});
      yield* play.click(HtmlLocator.role('button', { name: 'Open Drawer' }));
      const backdrop = play.root.get(Locator.attr('data-vaul-overlay'));
      expect(typeof backdrop.parent?.attrs['data-dialog-portal']).toBe('string');
    }),
  );
});

test('the alert dialog opens as an alertdialog and closes with Cancel', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Samples, {});
      yield* play.click(HtmlLocator.role('button', { name: 'Discard draft' }));
      yield* play.expect(HtmlLocator.role('alertdialog')).toExist();
      yield* play.click(HtmlLocator.role('button', { name: 'Cancel' }));
      expect(() => play.root.get(HtmlLocator.role('alertdialog'))).toThrow();
    }),
  );
});

test('the dialog holds the profile fields and closes with its close button', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Samples, {});
      yield* play.click(HtmlLocator.role('button', { name: 'Edit profile' }));
      yield* play.expect(HtmlLocator.label('Username')).toExist();
      yield* play.click(HtmlLocator.role('button', { name: 'Close' }));
      expect(() => play.root.get(HtmlLocator.role('dialog'))).toThrow();
    }),
  );
});

test('a sheet opens from the top and closes with Save changes', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Samples, {});
      yield* play.click(HtmlLocator.role('button', { name: 'Open top' }));
      yield* play.expect(HtmlLocator.role('dialog')).toExist();
      yield* play.click(HtmlLocator.role('button', { name: 'Save changes' }));
      expect(() => play.root.get(HtmlLocator.role('dialog'))).toThrow();
    }),
  );
});
