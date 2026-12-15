import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryChartsSeriesB } from '@/src/gallery-charts-series-b';

type RouteName = keyof ReturnType<typeof galleryChartsSeriesB>;

const ALL_ROUTES: ReadonlyArray<RouteName> = [
  'charts-line-date-ranges',
  'charts-line-deadline',
  'charts-line-loading',
  'charts-line-markers',
  'charts-line-phase',
  'charts-line-profit-loss',
  'charts-line-projection',
  'charts-line-reference-area',
  'charts-line-tooltip-entrance',
  'charts-line-trend-line',
  'charts-line-weekends',
  'charts-markers',
  'charts-patterns',
  'charts-segment',
];

const Sample = (name: RouteName) =>
  Html.component({
    name: `ChartsSeriesB-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryChartsSeriesB(h)[name]() });

const run = <E>(
  name: RouteName,
  body: (
    play: HtmlPlay.HtmlPlay<null, never, never, globalThis.Record<never, never>>,
  ) => Effect.Effect<void, E, TestHost.TestHost>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Sample(name), {});
        yield* body(play);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );

const column = (row: number) =>
  Locator.make(`hit column ${row}`, (root) =>
    Locator.elements(root)
      .filter((node) => node.tag === 'rect' && node.attrs?.['data-row'] === String(row))
      .slice(0, 1),
  );

test('web galleryChartsSeriesB mounts all 14 routes cleanly', async () => {
  for (const route of ALL_ROUTES) {
    await run(route, (play) =>
      Effect.sync(() => {
        expect(Locator.elements(play.root.container).length).toBeGreaterThan(0);
      }),
    );
  }
});

test('web charts-line-date-ranges switches date windows and shows weekend ranges', () =>
  run('charts-line-date-ranges', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Jan 6')).toExist();
      yield* play.fire(HtmlLocator.role('button', { name: '7D' }), 'click');
      expect(play.root.text()).not.toContain('Jan 6');
      yield* play.expect(Locator.text('Jan 20')).toExist();
      yield* play.fire(HtmlLocator.role('button', { name: '21D' }), 'click');
      yield* play.expect(Locator.text('Jan 6')).toExist();
    }),
  ));

test('web charts-line-phase toggles loading phase and increments pulse cycles', () =>
  run('charts-line-phase', (play) =>
    Effect.gen(function* () {
      expect(play.root.text()).toContain('phase none, pulse cycles 0');
      yield* play.fire(HtmlLocator.role('button', { name: 'Load' }), 'click');
      expect(play.root.text()).toContain('phase loading, pulse cycles 1');
      yield* play.fire(HtmlLocator.role('button', { name: 'Finish' }), 'click');
      expect(play.root.text()).toContain('phase ready, pulse cycles 1');
    }),
  ));

test('web charts-line-profit-loss highlights profit or loss side and supports keyboard inspection', () =>
  run('charts-line-profit-loss', (play) =>
    Effect.gen(function* () {
      yield* play.fire(HtmlLocator.role('button', { name: 'Profit' }), 'click');
      const lossPath = Locator.elements(play.root.container).find(
        (n) => n.tag === 'path' && n.attrs?.['stroke'] === '#ef4444',
      );
      expect(lossPath?.attrs?.['opacity']).toBe('0.25');

      const chart = HtmlLocator.role('img', { name: 'Profit and loss line' });
      yield* play.fire(chart, 'keydown', { key: 'ArrowRight' });
      yield* play.expect(Locator.text('Wed, Jan 1')).toExist();
      yield* play.fire(chart, 'keydown', { key: 'End' });
      yield* play.expect(Locator.text('Fri, Jan 24')).toExist();
      yield* play.fire(chart, 'keydown', { key: 'Escape' });
      expect(play.root.text()).not.toContain('Fri, Jan 24');
    }),
  ));

test('web charts-line-deadline, charts-markers, charts-patterns, and charts-line-trend-line render key elements', async () => {
  await run('charts-line-deadline', (play) =>
    Effect.sync(() => {
      expect(play.root.text()).toContain('Due');
      expect(play.root.text()).toContain('Window');
    }),
  );
  await run('charts-markers', (play) =>
    Effect.gen(function* () {
      expect(play.root.text()).toContain('A·B·C (3)');
      expect(play.root.text()).toContain('D Outage');
      yield* play.fire(column(5), 'pointerenter', { pointerType: 'mouse' });
      expect(play.root.text()).toContain('Launch: Version 1.0 shipped');
    }),
  );
  await run('charts-patterns', (play) =>
    Effect.sync(() => {
      for (const label of ['Lines', 'Circles', 'Waves', 'Hexagons', 'Path']) {
        expect(play.root.text()).toContain(label);
      }
    }),
  );
  await run('charts-line-trend-line', (play) =>
    Effect.gen(function* () {
      yield* play.fire(HtmlLocator.role('button', { name: 'Change data' }), 'click');
      expect(Locator.elements(play.root.container).length).toBeGreaterThan(0);
    }),
  );
});
