import { expect, test } from 'bun:test';

import * as BlockCallInsightsData from '@repo/design-system/ui/block-call-insights-data';
import { blockCallInsights } from '@repo/design-system/ui/web/block-call-insights';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { TestHost } from 'effect/ui/testing';

import { galleryBlockCallInsights } from '@/src/gallery-block-call-insights';

const Demo = Html.component({
  name: 'BlockCallInsightsTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockCallInsights(h)['block-call-insights'](),
});

const Fast = Html.component({
  name: 'BlockCallInsightsFast',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => blockCallInsights(h, { key: 'fast', beatMs: 0, writeMs: 0 }),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))));

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });
const moment = (name: RegExp) => HtmlLocator.role('radio', { name });
const step = (name: RegExp) => HtmlLocator.role('checkbox', { name });

test('web call insights shows the second moment and its quote at first', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      const text = play.root.text();
      expect(text).toContain('Discovery call with Lakeside Physio');
      expect(text).toContain('Paying per practitioner gets expensive');
      expect(text).toContain('High risk');
      expect(text).toContain('0:00 / 0:11');
      expect(play.root.get(moment(/^Pricing at 11:40/u))).toBeDefined();
    }),
  ));

test('web call insights picks a moment and plays its quote to the end', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* play.click(moment(/^Interest at 26:30/u));
      expect(play.root.text()).toContain('If the waitlist fills even three slots a week');
      yield* play.click(button('Play the quote'));
      yield* TestHost.settle;
      expect(play.root.text()).toMatch(/(\d:\d\d) \/ \1/u);
      expect(play.root.text()).not.toContain('0:00 / ');
      expect(play.root.get(button('Play the quote'))).toBeDefined();
    }),
  ));

test('web call insights lowers the risk as next steps are ticked', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* play.click(step(/Send pricing/u));
      expect(play.root.text()).toContain('High risk');
      yield* play.click(step(/Book a records import/u));
      expect(play.root.text()).toContain('Medium risk');
      yield* play.click(step(/Share the Northgate/u));
      expect(play.root.text()).toContain('Low risk');
    }),
  ));

test('web call insights writes the summary again', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Fast, {});
      yield* play.click(button('Write the summary again'));
      yield* TestHost.settle;
      expect(play.root.text()).toContain(BlockCallInsightsData.SUMMARY);
      expect(play.root.get(button('Write the summary again'))).toBeDefined();
    }),
  ));
