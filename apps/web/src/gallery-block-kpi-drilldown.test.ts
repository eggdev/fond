import { expect, test } from 'bun:test';

import * as KpiDrilldown from '@repo/design-system/fixtures/kpi-drilldown';
import { blockKpiDrilldown } from '@repo/design-system/ui/web/block-kpi-drilldown';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockKpiDrilldown } from '@/src/gallery-block-kpi-drilldown';

const Demo = Html.component({
  name: 'BlockKpiDrilldownTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockKpiDrilldown(h)['block-kpi-drilldown'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const button = (name: string | RegExp) => HtmlLocator.role('button', { name });
/** The live block's control, the first of the frames on the page. */
const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));
const wait = (ms: number) =>
  Effect.gen(function* () {
    yield* TestClock.adjust(`${ms} millis`);
    yield* TestHost.settle;
  });

test('web kpi drilldown opens a metric detail view and closes it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Clinic activity');
      expect(play.root.text()).toContain('5,455');
      expect(play.root.text()).toContain('966');

      yield* play.click(button(/^Bookings/u));
      expect(play.root.text()).toContain('By clinic');
      expect(play.root.text()).toContain('Harbour Street');
      expect(play.root.text()).toContain('All clinics');
      expect(play.root.text()).toMatch(/Bookings peaked on \w+day, Oct \d+\./u);

      yield* play.click(button('Close'));
      expect(play.root.text()).not.toContain('By clinic');
    }),
  ));

test('web kpi drilldown asks for a range, loads, then shows it', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      yield* play.click(first(HtmlLocator.role('radio', { name: '7 days' })));
      expect(play.root.text()).toContain('Oct 25 to Oct 31');
      expect(play.root.query(button(/^Bookings/u))).toBeUndefined();

      yield* wait(700);
      expect(play.root.all(button(/^Bookings/u)).length).toBe(1);
      expect(play.root.text()).not.toContain('5,455');
    }),
  ));

test('web kpi drilldown shows loading, an error that retries, and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('The diary did not answer. Try again in a moment.');
      expect(play.root.text()).toContain('No activity yet');

      yield* play.click(button('Retry'));
      expect(play.root.text()).not.toContain('The diary did not answer');
      yield* wait(700);
      expect(play.root.all(button(/^Bookings/u)).length).toBe(2);
    }),
  ));

/** A first period: the metrics have nothing before to compare against. */
const FirstPeriod = Html.component({
  name: 'BlockKpiDrilldownFirstPeriodTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    blockKpiDrilldown(h, {
      key: 'first',
      title: 'Clinic activity',
      locale: 'en-US',
      metrics: KpiDrilldown.kpiMetricsFor(30).map((m) => ({ ...m, before: m.before.map(() => 0) })),
      ranges: KpiDrilldown.kpiRanges,
      range: '30',
      breakdownTitle: 'By clinic',
      breakdownLabel: 'Clinic',
      breakdownTotalLabel: 'All clinics',
      empty: { title: 'No activity yet' },
    }),
});

test('web kpi drilldown marks a metric with nothing before as new', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(FirstPeriod, {});
      expect(play.root.text()).toContain('New');
      expect(play.root.text()).not.toContain('0.0%');
    }),
  ));
