import { expect, test } from 'bun:test';

import { waterfallOptions } from '@repo/application/ui/gallery-mrr-waterfall';
import { blockMrrWaterfall } from '@repo/design-system/ui/web/block-mrr-waterfall';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockMrrWaterfall } from '@/src/gallery-block-mrr-waterfall';

const Demo = Html.component({
  name: 'BlockMrrWaterfallTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMrrWaterfall(h)['block-mrr-waterfall'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));
const wait = Effect.gen(function* () {
  yield* TestClock.adjust('700 millis');
  yield* TestHost.settle;
});

test('web mrr waterfall picks a bar, loads a period, and switches unit', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Revenue bridge');
      expect(play.root.text()).toContain('Recurring revenue, September 2026');
      expect(play.root.text()).toContain('New accounts');
      expect(play.root.text()).toContain('Calder Physio');

      yield* play.click(first(HtmlLocator.role('button', { name: /^Upgrades: 3 accounts/u })));
      expect(play.root.text()).toContain('Accounts that upgraded');
      expect(play.root.text()).toContain('Hollin Dental');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Q3' })));
      expect(play.root.text()).toContain('Recurring revenue, the third quarter of 2026');
      yield* wait;
      expect(play.root.text()).toContain('Revenue rose from $14,820 to');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Percent' })));
      expect(play.root.text()).toContain('%');
    }),
  ));

test('web mrr waterfall shows loading, an error that retries and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the revenue. Try again.');
      expect(play.root.text()).toContain('No revenue yet');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      yield* wait;
      expect(play.root.all(HtmlLocator.role('button', { name: /^Upgrades:/u })).length).toBe(2);
    }),
  ));

/** A first month: no revenue to start from, but accounts that arrived. */
const FirstMonth = Html.component({
  name: 'BlockMrrWaterfallFirstMonthTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => blockMrrWaterfall(h, { key: 'first', ...waterfallOptions('sep'), start: 0 }),
});

test('web mrr waterfall shows a first month that starts at nothing', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(FirstMonth, {});
      expect(play.root.text()).not.toContain('No revenue yet');
      expect(play.root.text()).toContain('Calder Physio');
      expect(play.root.text()).toContain('Not measured');
      expect(play.root.text()).not.toContain('Percent');
    }),
  ));
