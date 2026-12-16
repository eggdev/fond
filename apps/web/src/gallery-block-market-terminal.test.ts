import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockMarketTerminal } from '@/src/gallery-block-market-terminal';

const Demo = Html.component({
  name: 'BlockMarketTerminalTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMarketTerminal(h)['block-market-terminal'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string) => HtmlLocator.role('button', { name });
const radio = (name: string) => HtmlLocator.role('radio', { name });

test('web market terminal switches symbol, toggles range, validates and places order', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Fernhill Health, Northbridge exchange');
      expect(play.root.text()).toContain('Order FERN');

      yield* play.click(HtmlLocator.role('button', { name: /MDBK/u }));
      expect(play.root.text()).toContain('Order MDBK');

      yield* play.click(radio('1M'));
      yield* play.click(radio('Limit'));
      yield* play.type(HtmlLocator.role('textbox', { name: 'Shares' }), '0');
      expect(play.root.text()).toContain('Shares must be at least 1.');

      yield* play.type(HtmlLocator.role('textbox', { name: 'Shares' }), '5');
      yield* play.click(button('Place buy order'));
      expect(play.root.text()).toContain('Buy order for 5 MDBK sent.');
      expect(play.root.get(button('Place buy order')).attrs?.['disabled']).toBeDefined();
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Buy 5 MDBK');
      expect(play.root.text()).toContain('Buy order for 5 MDBK filled.');

      // A second order reads as sent, not as the last one's fill, until the exchange answers.
      yield* play.type(HtmlLocator.role('textbox', { name: 'Shares' }), '5');
      yield* play.click(button('Place buy order'));
      expect(play.root.text()).toContain('Buy order for 5 MDBK sent.');
      expect(play.root.text()).not.toContain('Buy order for 5 MDBK filled.');
    }),
  ));

test('web market terminal shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the listings. Try again.');
      expect(play.root.text()).toContain('No listings yet');

      yield* play.click(button('Retry'));
      expect(play.root.text()).not.toContain('Could not load the listings');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.all(button('Place buy order')).length).toBe(2);
      // The terminal that mounted with no listings opens on three months once they arrive.
      const opening = play.root
        .all(HtmlLocator.role('radio', { name: '3M' }))
        .filter((node) => node.attrs?.['aria-checked'] === 'true');
      expect(opening).toHaveLength(2);
      // Each ticket's Shares label names its own input.
      const ids = play.root
        .all(HtmlLocator.role('textbox', { name: 'Shares' }))
        .map((node) => node.attrs?.['id']);
      expect(ids).toHaveLength(2);
      expect(new Set(ids).size).toBe(2);
    }),
  ));
