import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxDisclosure } from '@/src/gallery-ix-disclosure';

const AccordionRoot = Html.component({
  name: 'GalleryIxAccordionTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryIxDisclosure(h)['ix-accordion'](),
});

const BannerRoot = Html.component({
  name: 'GalleryIxBannerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryIxDisclosure(h)['ix-collapsible-banner'](),
});

const ShowMoreRoot = Html.component({
  name: 'GalleryIxShowMoreTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryIxDisclosure(h)['ix-show-more'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web ix-accordion toggles single and multiple disclosures with aria wiring', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(AccordionRoot, {});
      const deposit = HtmlLocator.role('button', { name: 'How is the security deposit handled?' });
      const pets = HtmlLocator.role('button', { name: /Are pets allowed\?/u });
      const utilities = HtmlLocator.role('button', { name: 'Utilities' });

      expect(play.root.get(deposit).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.get(pets).attrs?.['aria-expanded']).toBe('false');
      expect(play.root.get(deposit).attrs?.['aria-controls']).toBeTruthy();

      yield* play.click(pets);
      expect(play.root.get(deposit).attrs?.['aria-expanded']).toBe('false');
      expect(play.root.get(pets).attrs?.['aria-expanded']).toBe('true');

      // Multiple accordion keeps earlier panels open when opening another row.
      expect(play.root.get(utilities).attrs?.['aria-expanded']).toBe('false');
      yield* play.click(utilities);
      expect(play.root.get(utilities).attrs?.['aria-expanded']).toBe('true');
      expect(
        play.root.get(HtmlLocator.role('button', { name: 'Amenities' })).attrs?.['aria-expanded'],
      ).toBe('true');
    }),
  ));

test('web ix-collapsible-banner folds, dismisses with live status, and restores', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(BannerRoot, {});
      const maintenance = HtmlLocator.role('button', { name: 'Scheduled maintenance on Friday' });
      const parking = HtmlLocator.role('button', { name: 'New guest parking policy' });
      const restore = HtmlLocator.role('button', { name: 'Restore' });

      expect(play.root.get(maintenance).attrs?.['aria-expanded']).toBe('true');
      expect(play.root.get(maintenance).attrs?.['aria-controls']).toBeTruthy();
      expect(play.root.get(parking).attrs?.['aria-expanded']).toBe('false');
      expect(play.root.text()).toContain('state open');

      yield* play.click(maintenance);
      expect(play.root.get(maintenance).attrs?.['aria-expanded']).toBe('false');
      expect(play.root.text()).toContain('state folded');

      const dismissButtons = Locator.make('dismiss buttons', (root) =>
        Locator.elements(root).filter((node) => node.attrs?.['aria-label'] === 'Dismiss notice'),
      );
      expect(play.root.all(dismissButtons)).toHaveLength(2);

      yield* play.click(
        Locator.make('first dismiss button', (root) =>
          Locator.elements(root)
            .filter((node) => node.attrs?.['aria-label'] === 'Dismiss notice')
            .slice(0, 1),
        ),
      );
      expect(play.root.text()).toContain('state dismissed');
      expect(play.root.text()).toContain('Notice dismissed.');

      yield* play.click(restore);
      expect(play.root.text()).toContain('state open');
      expect(play.root.get(maintenance).attrs?.['aria-expanded']).toBe('true');
    }),
  ));

test('web ix-show-more toggles expanded state and aria-controls', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(ShowMoreRoot, {});
      const firstToggle = Locator.make('first show-more toggle', (root) =>
        Locator.elements(root)
          .filter((node) => node.attrs?.['aria-controls'] !== undefined && node.tag === 'button')
          .slice(0, 1),
      );

      expect(play.root.get(firstToggle).attrs?.['aria-expanded']).toBe('false');
      expect(play.root.get(firstToggle).attrs?.['aria-controls']).toBeTruthy();

      yield* play.click(firstToggle);
      expect(play.root.get(firstToggle).attrs?.['aria-expanded']).toBe('true');

      yield* play.click(firstToggle);
      expect(play.root.get(firstToggle).attrs?.['aria-expanded']).toBe('false');
    }),
  ));
