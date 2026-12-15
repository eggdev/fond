import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockAiSearchBar } from '@/src/gallery-block-ai-search-bar';

const Demo = Html.component({
  name: 'BlockAiSearchBarTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockAiSearchBar(h)['block-ai-search-bar'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const box = HtmlLocator.role('combobox', { name: 'Search Fernhill' });
const key = (name: string) => ({ key: name });

test('web search bar moves with the arrows, asks with Enter and walks Escape back out', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Arrows move, Enter opens, Escape clears');

      yield* play.fire(box, 'input', { value: 'mill lane' });
      expect(play.root.text()).toContain('Ask Fernhill about “mill lane”');
      yield* play.fire(box, 'keydown', key('ArrowDown'));
      expect(play.root.get(box).attrs?.['aria-activedescendant']).toBe('search-option-0');
      yield* play.fire(box, 'keydown', key('Enter'));
      expect(play.root.text()).toContain('Asking Fernhill');
      yield* TestClock.adjust('6 seconds');
      yield* TestHost.settle;
      expect(play.root.text()).toMatch(/records? match/u);
      expect(play.root.text()).not.toContain('Asking Fernhill');

      yield* play.fire(box, 'keydown', key('Escape'));
      expect(play.root.text()).not.toMatch(/records? match/u);
      yield* play.fire(box, 'keydown', key('Escape'));
      expect(play.root.text()).toContain('Arrows move, Enter opens, Escape clears');
    }),
  ));

test('web search bar opens the record under the arrow and stops an answer with Escape', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.fire(box, 'input', { value: 'Maya' });
      yield* play.fire(box, 'keydown', key('ArrowDown'));
      yield* play.fire(box, 'keydown', key('ArrowDown'));
      yield* play.fire(box, 'keydown', key('Enter'));
      expect(play.root.text()).toContain('Opened Maya Lindqvist');

      yield* play.fire(box, 'keydown', key('ArrowUp'));
      yield* play.fire(box, 'keydown', key('Enter'));
      expect(play.root.text()).toContain('Asking Fernhill');
      yield* TestClock.adjust('400 millis');
      yield* TestHost.settle;
      yield* play.fire(box, 'keydown', key('Escape'));
      expect(play.root.text()).toContain('Answer stopped');
    }),
  ));
