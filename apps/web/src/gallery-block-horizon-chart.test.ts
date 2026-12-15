import { expect, test } from 'bun:test';

import { horizonOptions } from '@repo/application/ui/gallery-horizon-chart';
import { blockHorizonChart } from '@repo/design-system/ui/web/block-horizon-chart';
import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { TestClock } from 'effect/testing';
import { UiSchema } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryBlockHorizonChart } from '@/src/gallery-block-horizon-chart';

const Demo = Html.component({
  name: 'BlockHorizonChartTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryBlockHorizonChart(h)['block-horizon-chart'](),
});

const run = <A>(body: Effect.Effect<A, unknown, Scope.Scope | TestHost.TestHost>) =>
  Effect.runPromise(
    Effect.scoped(body).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer()))),
  );

const first = (locator: Locator.Locator) =>
  Locator.make(`first ${locator.description}`, (root) => locator.all(root).slice(0, 1));

test('web horizon chart renders its series, switches bands and sort order', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Bookings by appointment type');
      expect(play.root.text()).toContain('Blood test');
      expect(play.root.text()).toContain('0%–20%');

      yield* play.click(first(HtmlLocator.role('radio', { name: '4' })));
      expect(play.root.text()).toContain('0%–15%');
      expect(play.root.text()).toContain('45%+');

      yield* play.click(first(HtmlLocator.role('radio', { name: 'Latest' })));
      expect(play.root.text()).toContain('Eye test');
    }),
  ));

test('web horizon chart shows loading, an error that retries and an empty state', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(Demo, {});
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Could not load the bookings. Try again.');
      expect(play.root.text()).toContain('No bookings yet');

      yield* play.click(HtmlLocator.role('button', { name: 'Retry' }));
      yield* TestClock.adjust('700 millis');
      yield* TestHost.settle;
      expect(play.root.all(HtmlLocator.role('application')).length).toBe(2);
    }),
  ));

const LONG = 'Extended follow-up consultations with the visiting specialist team';

/** A caller's series with a name far longer than its column. */
const LongName = Html.component({
  name: 'BlockHorizonChartLongNameTest',
  model: Schema.Null,
  message: UiSchema.TaggedEnum({}),
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const options = horizonOptions();
    return blockHorizonChart(h, {
      key: 'long',
      ...options,
      series: options.series.map((s, i) => (i === 0 ? { ...s, name: LONG } : s)),
    });
  },
});

test('web horizon chart keeps a long series name to one line and readable in full', () =>
  run(
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(LongName, {});
      expect(play.root.text()).toContain(LONG);
      const titled = Locator.make('long name', (root) =>
        Locator.elements(root).filter((n) => n.attrs?.['title'] === LONG),
      );
      expect(play.root.all(titled).length).toBe(1);
    }),
  ));
