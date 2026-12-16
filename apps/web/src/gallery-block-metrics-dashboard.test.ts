import { expect, test } from 'bun:test';

import { dashboardOptions } from '@repo/application/ui/gallery-metrics-dashboard';
import { blockMetricsDashboard } from '@repo/design-system/ui/web/block-metrics-dashboard';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockMetricsDashboard } from '@/src/gallery-block-metrics-dashboard';

const Demo = Html.component({
  name: 'BlockMetricsDashboardTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockMetricsDashboard(h)['block-metrics-dashboard'](),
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

test('web metrics dashboard switches figure, loads a range, and toggles the comparison', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Fernhill clinics');
      expect(play.root.text()).toContain('Bookings by day');
      expect(play.root.text()).toContain('Busiest clinics');
      expect(play.root.text()).toContain('Harbour Street');

      yield* play.click(first(HtmlLocator.role('button', { name: /New patients/u })));
      expect(play.root.text()).toContain('New patients by day');

      yield* play.click(first(HtmlLocator.role('radio', { name: '7 days' })));
      expect(play.root.text()).toContain('Oct 25 to Oct 31');
      yield* wait;
      expect(play.root.text()).toContain('Compare with the 7 days before');

      const compare = HtmlLocator.role('switch', { name: 'Compare with the 7 days before' });
      yield* play.click(compare);
      expect(play.root.get(compare).attrs?.['aria-checked']).toBe('false');
    }),
  ));

test('web metrics dashboard shows loading, an error that retries and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the figures. Try again.');
      expect(play.root.text()).toContain('No figures yet');
      // Every frame, with figures or not, shows the caller's range: 30 days.
      const chosen = play.root
        .all(HtmlLocator.role('radio', { name: /days/u }))
        .filter((node) => node.attrs?.['aria-checked'] === 'true')
        .map((node) => Locator.textOf(node));
      expect(chosen).toEqual(['30 days', '30 days', '30 days', '30 days']);

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      yield* wait;
      expect(play.root.all(HtmlLocator.role('link', { name: /Download data/u })).length).toBe(2);
    }),
  ));

/** A first period: no figure has anything before it to compare against. */
const FirstPeriod = Html.component({
  name: 'BlockMetricsDashboardFirstPeriodTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const options = dashboardOptions('30');
    return blockMetricsDashboard(h, {
      key: 'first',
      ...options,
      metrics: options.metrics.map((m, i) => ({
        ...m,
        before: i === 0 ? [] : m.before.map(() => 0),
      })),
    });
  },
});

test('web metrics dashboard marks a figure with no period before as new, and one from zero as from 0', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(FirstPeriod, {});
      // The first figure has no period before; the others had one that summed to zero.
      expect(play.root.text()).toContain('New');
      expect(play.root.text()).toContain('from 0');
      expect(play.root.text()).not.toContain('0.0%');
    }),
  ));
