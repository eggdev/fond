import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryIxCards } from '@/src/gallery-ix-cards';

const firstButton = (name: string) =>
  Locator.make(`first button ${name}`, (root) =>
    Locator.elements(root)
      .filter((node) => node.tag === 'button' && node.attrs?.['aria-label'] === name)
      .slice(0, 1),
  );

const route = (name: 'ix-snap-carousel' | 'ix-swipe-deck' | 'ix-poll-results') =>
  Html.component({
    name: `GalleryIxCardsTest-${name}`,
    model: Schema.Null,
    message: UiSchema.TaggedEnum({}),
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryIxCards(h)[name](),
  });

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

test('web ix-snap-carousel navigates with next, previous, and dot buttons', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-snap-carousel'), {});
      expect(play.root.text()).toContain('Slide 1 of 4');
      expect(play.root.text()).toContain('Slide 2 of 4');
      const nextButtons = play.root.all(HtmlLocator.role('button', { name: 'Next slide' }));
      expect(nextButtons).toHaveLength(2);
      yield* play.click(firstButton('Next slide'));
      expect(play.root.text()).toContain('Slide 2 of 4');
      yield* play.click(firstButton('Go to slide 4'));
      expect(play.root.text()).toContain('Slide 4 of 4');
      yield* play.click(firstButton('Previous slide'));
      expect(play.root.text()).toContain('Slide 3 of 4');
    }),
  ));

test('web ix-swipe-deck supports keep, skip, undo, and reset controls', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-swipe-deck'), {});
      expect(play.root.text()).toContain('5 left');
      expect(play.root.text()).toContain('Maple Court. Card 1 of 5.');
      yield* play.click(HtmlLocator.role('button', { name: 'Keep' }));
      expect(play.root.text()).toContain('4 left');
      expect(play.root.text()).toContain('Harbor Lofts. Card 2 of 5.');
      yield* play.click(HtmlLocator.role('button', { name: 'Skip' }));
      expect(play.root.text()).toContain('3 left');
      yield* play.click(HtmlLocator.role('button', { name: 'Undo' }));
      expect(play.root.text()).toContain('4 left');
      yield* play.click(HtmlLocator.role('button', { name: 'Reset' }));
      expect(play.root.text()).toContain('5 left');
      expect(play.root.text()).toContain('Maple Court. Card 1 of 5.');
    }),
  ));

test('web ix-poll-results reveals percentages, winner announcement, and locks after voting', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(route('ix-poll-results'), {});
      expect(play.root.text()).not.toContain('Results:');
      yield* play.click(HtmlLocator.role('button', { name: 'Lobby' }));
      expect(play.root.text()).toContain(
        'Results: Rooftop deck leads with 40 percent of 324 votes',
      );
      const voted = play.root.get(HtmlLocator.role('button', { name: 'Lobby, 13%' }));
      expect(voted.attrs?.['aria-pressed']).toBe('true');
      expect(voted.attrs?.['aria-disabled']).toBe('true');
      expect(play.root.text()).toContain('324 votes');
    }),
  ));
