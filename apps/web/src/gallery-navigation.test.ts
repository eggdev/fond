import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryNavigation } from '@/src/gallery-navigation';

const sample = (route: 'mega-menu' | 'navigation-menu-variants') =>
  Html.component({
    name: `GalleryNavigation-${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryNavigation(h)[route](),
  });
const run = (body: Effect.Effect<void, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    body.pipe(Effect.scoped, Effect.provide(Layer.mergeAll(TestHost.layer()))) as Effect.Effect<
      void,
      unknown,
      never
    >,
  );
const button = (name: string) => HtmlLocator.role('button', { name: new RegExp(`^${name}`, 'u') });

test('the mega menu opens on hover, switches trigger, and closes on a link or Escape', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(sample('mega-menu'), {});
      const products = button('Products');
      const solutions = button('Solutions');
      expect(play.root.text()).not.toContain('Templates');

      yield* play.fire(products, 'pointerenter');
      expect(play.root.text()).toContain('Templates');
      expect(play.root.get(products).attrs?.['aria-expanded']).toBe('true');

      yield* play.fire(solutions, 'pointerenter');
      expect(play.root.text()).toContain('Retail');
      expect(play.root.get(solutions).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.get(products).attrs?.['aria-expanded']).toBe('false');

      yield* play.click(button('Retail'));
      expect(play.root.get(solutions).attrs?.['aria-expanded']).toBe('false');

      yield* play.fire(products, 'pointerenter');
      yield* play.keydown(products, 'Escape');
      expect(play.root.get(products).attrs?.['aria-expanded']).toBe('false');
    }),
  );
});

test('the controlled navigation menu follows its buttons', async () => {
  await run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(sample('navigation-menu-variants'), {});
      expect(play.root.text()).toContain('value: none');
      yield* play.click(button('Open guides'));
      expect(play.root.text()).toContain('value: guides');
      yield* play.click(button('Open reference'));
      expect(play.root.text()).toContain('value: reference');
      yield* play.click(button('Close'));
      expect(play.root.text()).toContain('value: none');
    }),
  );
});
