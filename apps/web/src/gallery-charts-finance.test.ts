import { expect, test } from 'bun:test';

import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryChartsFinance } from '@/src/gallery-charts-finance';

type Route =
  | 'charts-candlestick'
  | 'charts-composed'
  | 'charts-live-line'
  | 'charts-sparkline'
  | 'charts-stat-flow';

const Mount = (route: Route) =>
  Html.component({
    name: `ChartsFinance-${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({ init: () => null, update: {}, view: (h) => galleryChartsFinance(h)[route]() });

const mouse = { pointerType: 'mouse' };

const hitRow = (row: number) =>
  Locator.make(`hit row ${row}`, (root) =>
    Locator.elements(root).filter(
      (node) => node.tag === 'rect' && node.attrs?.['data-row'] === String(row),
    ),
  );

const sparkRow = (row: number) =>
  Locator.make(`spark row ${row}`, (root) =>
    Locator.elements(root)
      .filter((node) => node.tag === 'rect' && node.attrs?.['data-spark-row'] === String(row))
      .slice(0, 1),
  );

const runWeb = (
  route: Route,
  body: (
    play: HtmlPlay.HtmlPlay<null, never, never, globalThis.Record<never, never>>,
  ) => Effect.Effect<void, unknown>,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Mount(route), {});
        yield* body(play);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );

test('web charts-candlestick renders OHLC candles, tooltip, keyboard stepping, and legend dimming', () =>
  runWeb('charts-candlestick', (play) =>
    Effect.gen(function* () {
      for (const text of ['Base', 'Shuffle', 'Replay', 'Up', 'Down']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      expect(play.root.text()).not.toContain('Open');

      yield* play.fire(hitRow(0), 'pointerenter', mouse);
      for (const label of ['Wed, Jan 1', 'Open', 'High', 'Low', 'Close', 'Change']) {
        yield* play.expect(Locator.text(label)).toExist();
      }

      const chart = HtmlLocator.role('img');
      yield* play.fire(chart, 'keydown', { key: 'ArrowRight' });
      yield* play.expect(Locator.text('Thu, Jan 2')).toExist();

      const upLegend = HtmlLocator.role('listitem', { name: 'Up: 14' });
      yield* play.fire(upLegend, 'pointerenter', mouse);
      const downCandles = Locator.elements(play.root.container).filter(
        (n) => n.attrs?.['data-direction'] === 'down',
      );
      expect(downCandles.length).toBeGreaterThan(0);
      expect(downCandles.every((n) => n.attrs?.['opacity'] === '0.28')).toBe(true);

      yield* play.fire(HtmlLocator.role('button', { name: 'Shuffle' }), 'click');
      yield* play.fire(HtmlLocator.role('button', { name: 'Replay' }), 'click');
      expect(play.root.get(chart).attrs?.['data-reveal']).toBe('1');
    }),
  ));

test('web charts-composed switches grouped/stacked modes and inspects bars + trend line', () =>
  runWeb('charts-composed', (play) =>
    Effect.gen(function* () {
      const chart = HtmlLocator.role('img');
      expect(play.root.get(chart).attrs?.['data-mode']).toBe('grouped');

      yield* play.fire(HtmlLocator.role('button', { name: 'Stacked' }), 'click');
      expect(play.root.get(chart).attrs?.['data-mode']).toBe('stacked');

      yield* play.fire(hitRow(0), 'pointerenter', mouse);
      for (const text of ['Wed, Jan 1', 'Desktop', 'Mobile', 'Trend']) {
        yield* play.expect(Locator.text(text)).toExist();
      }

      const trendLegend = HtmlLocator.role('listitem', { name: 'Trend: 1,200' });
      yield* play.fire(trendLegend, 'focus');
      const desktopSeries = Locator.elements(play.root.container).find(
        (n) => n.attrs?.['data-series'] === 'desktop',
      );
      expect(desktopSeries?.attrs?.['opacity']).toBe('0.25');
    }),
  ));

test('web charts-live-line supports tick, burst, pause/resume, and window controls', () =>
  runWeb('charts-live-line', (play) =>
    Effect.gen(function* () {
      const chart = HtmlLocator.role('img');
      yield* play.expect(Locator.text('Live')).toExist();
      yield* play.expect(Locator.text('30s window')).toExist();

      yield* play.fire(HtmlLocator.role('button', { name: 'Burst' }), 'click');
      yield* play.fire(HtmlLocator.role('button', { name: 'Pause' }), 'click');
      yield* play.expect(Locator.text('Paused')).toExist();
      expect(play.root.get(chart).attrs?.['data-paused']).toBe('true');

      yield* play.fire(HtmlLocator.role('button', { name: '60s' }), 'click');
      yield* play.expect(Locator.text('60s window')).toExist();
      expect(play.root.get(chart).attrs?.['data-window']).toBe('60');

      yield* play.fire(HtmlLocator.role('button', { name: 'Resume' }), 'click');
      yield* play.expect(Locator.text('Live')).toExist();
    }),
  ));

test('web charts-sparkline renders all variants and syncs hover readout across sparklines', () =>
  runWeb('charts-sparkline', (play) =>
    Effect.gen(function* () {
      for (const title of ['Line', 'Area', 'Bar', 'End dot', 'Solid area', 'Edge fade']) {
        yield* play.expect(Locator.text(title)).toExist();
      }
      yield* play.expect(Locator.text('Hover a sparkline')).toExist();

      yield* play.fire(sparkRow(3), 'pointerenter', mouse);
      yield* play.expect(Locator.text('Day 4:')).toExist();
      expect(play.root.text()).toContain('Day 4:');

      yield* play.fire(HtmlLocator.role('button', { name: 'Shuffle' }), 'click');
      yield* play.expect(Locator.text('Day 4:')).toExist();
      expect(play.root.text()).not.toContain('Hover a sparkline');
    }),
  ));

test('web charts-stat-flow formats currency, compact, and rating cards with sparklines', () =>
  runWeb('charts-stat-flow', (play) =>
    Effect.gen(function* () {
      for (const text of ['Revenue', '$128,400', 'Visitors', '48.2K', 'Rating', '4.6', '/5']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      yield* play.fire(HtmlLocator.role('button', { name: 'Shuffle' }), 'click');
      for (const text of ['$93,150', '1.3M', '3.8']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      expect(play.root.text()).toContain('$93,150');
      expect(play.root.text()).not.toContain('$128,400');
    }),
  ));
