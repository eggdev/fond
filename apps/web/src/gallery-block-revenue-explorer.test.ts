import { expect, test } from 'bun:test';

import { revenueOptions } from '@repo/application/ui/gallery-revenue-explorer';
import { blockRevenueExplorer } from '@repo/design-system/ui/web/block-revenue-explorer';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockRevenueExplorer } from '@/src/gallery-block-revenue-explorer';

const Demo = Html.component({
  name: 'BlockRevenueExplorerTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockRevenueExplorer(h)['block-revenue-explorer'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

/** The live block's control, the first of the frames on the page. */
const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));

test('web revenue explorer switches range, toggles series and nudges brush window', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Recurring revenue');
      expect(play.root.text()).toContain('Nov 2025 to Oct 2026, 12 months');

      yield* play.click(first(HtmlLocator.role('radio', { name: '6M' })));
      expect(play.root.text()).toContain('May 2026 to Oct 2026, 6 months');

      yield* play.click(HtmlLocator.role('button', { name: 'Lost' }));
      expect(
        play.root.get(HtmlLocator.role('button', { name: 'Lost' })).attrs?.['aria-pressed'],
      ).toBe('false');

      yield* play.click(HtmlLocator.role('switch', { name: 'Show earlier months' }));
      expect(
        play.root.get(HtmlLocator.role('switch', { name: 'Show earlier months' })).attrs?.[
          'aria-checked'
        ],
      ).toBe('true');
    }),
  ));

test('web revenue explorer shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the revenue. Try again.');
      expect(play.root.text()).toContain('No revenue yet');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      expect(play.root.text()).not.toContain('Could not load the revenue');
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(
        play.root.all(HtmlLocator.role('switch', { name: 'Show earlier months' })).length,
      ).toBe(2);
    }),
  ));

/** Two billed months: revenue exists, but not yet enough to draw. */
const ShortHistory = Html.component({
  name: 'BlockRevenueExplorerShortTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const options = revenueOptions();
    return blockRevenueExplorer(h, {
      key: 'short',
      ...options,
      months: options.months.slice(0, 2),
    });
  },
});

test('web revenue explorer says when there is not enough history yet', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(ShortHistory, {});
      expect(play.root.text()).toContain('Not enough history yet');
      expect(play.root.text()).not.toContain('No revenue yet');
      expect(play.root.all(HtmlLocator.role('radiogroup'))).toHaveLength(0);
    }),
  ));
