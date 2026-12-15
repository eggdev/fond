import { expect, test } from 'bun:test';

import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { PantryProposal } from '@/src/proposals/pantry';

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const section = (id: string) => Locator.attr('aria-labelledby', `proposal-${id}`);
const figures = (id: string) => Locator.inside(section(id), Locator.tag('figure'));

test('the pantry proposal shows today and three directions, a pick and one question', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(PantryProposal, {});
      const headings = ['Today', 'A. Receipt stream', 'B. Kitchen walk', 'C. Recipe radar'];
      for (const heading of headings) {
        expect(play.root.all(HtmlLocator.role('heading', { name: heading }))).toHaveLength(1);
      }
      expect(play.root.text()).toContain('Recommended');
      const question = HtmlLocator.role('heading', { name: 'Which direction: A, B or C?' });
      expect(play.root.all(question)).toHaveLength(1);
    }),
  ));

test('each direction shows both widths, every state, and real Fond pantry data', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(PantryProposal, {});
      const expected = { today: 4, a: 7, b: 7, c: 7 };
      for (const [id, count] of Object.entries(expected)) {
        expect(play.root.all(figures(id))).toHaveLength(count);
      }
      const text = play.root.text();
      expect(text).toContain('Chicken breast');
      expect(text).toContain('Sheet pan veggies (sweet potato & Brussels sprouts)');
      expect(text).toContain('tortilla chips');
      expect(text).toContain('popcorn');
      expect(text).toContain('Hot Honey Crispy Chicken Sandwiches');
      expect(text).toContain('Garlic Butter Shrimp Pasta');
      expect(play.root.all(HtmlLocator.role('button', { name: 'Add groceries' }))).toHaveLength(7);
      expect(play.root.all(HtmlLocator.role('button', { name: 'Add to Freezer' }))).toHaveLength(5);
      expect(
        play.root.all(HtmlLocator.role('button', { name: 'Add checked to pantry' })),
      ).toHaveLength(4);
    }),
  ));
