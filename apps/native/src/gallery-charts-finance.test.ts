import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryChartsFinance } from '@/src/gallery-charts-finance';

type Route =
  | 'charts-candlestick'
  | 'charts-composed'
  | 'charts-live-line'
  | 'charts-sparkline'
  | 'charts-stat-flow';

const Mount = (route: Route) =>
  Native.component({
    name: `ChartsFinance-${route}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({ init: () => null, update: {}, view: (h) => galleryChartsFinance(h)[route]() });

const Root = (route: Route) =>
  Native.component({
    name: `ChartsFinanceRoot-${route}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Mount(route)(h, {}) }),
  });

const isAdjustable = (node: Locator.Node) => node.props?.['accessibilityRole'] === 'adjustable';
const touchSurface = Locator.make('chart touch surface', (root) =>
  Locator.elements(root).filter(isAdjustable).slice(0, 1),
);
const plotBox = Locator.make('chart plot box', (root) =>
  Locator.elements(root)
    .filter((node) => node.children?.some(isAdjustable))
    .slice(0, 1),
);
function nodeHasText(node: Locator.Node, label: string): boolean {
  if (node.text === label || node.props?.['accessibilityLabel'] === label) {
    return true;
  }
  return node.children?.some((child) => nodeHasText(child, label)) ?? false;
}

const button = (label: string) =>
  Locator.make(`button ${label}`, (root) =>
    Locator.elements(root).filter(
      (node) => node.props?.['accessibilityRole'] === 'button' && nodeHasText(node, label),
    ),
  );

const layout = { layout: { x: 0, y: 0, width: 360, height: 180 } };

const mount = (route: Route) => Play.make(Root(route), {});
type Cursor = Effect.Success<ReturnType<typeof mount>>;

const runNative = <E>(
  route: Route,
  withLayout: boolean,
  body: (play: Cursor) => Effect.Effect<void, E, TestDevice.TestDevice | TestHost.TestHost>,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* mount(route);
      if (withLayout) {
        yield* play.fire(plotBox, 'layout', layout);
      }
      yield* body(play);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

test('native charts-candlestick renders Fabric SVG candles and inspects OHLC via accessibility actions', () =>
  runNative('charts-candlestick', true, (play) =>
    Effect.gen(function* () {
      for (const text of ['Base', 'Shuffle', 'Replay', 'Up', 'Down']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      const paths = Locator.elements(play.root.container).filter((n) => n.tag === 'chartPath');
      expect(paths.length).toBeGreaterThan(20);

      yield* play.fire(touchSurface, 'accessibilityAction', { actionName: 'increment' });
      for (const text of ['Wed, Jan 1', 'Open', 'High', 'Low', 'Close']) {
        yield* play.expect(Locator.text(text)).toExist();
      }

      yield* play.fire(touchSurface, 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('Thu, Jan 2')).toExist();
    }),
  ));

test('native charts-composed toggles stacked mode and inspects dual bar + line series', () =>
  runNative('charts-composed', true, (play) =>
    Effect.gen(function* () {
      for (const text of ['Grouped', 'Stacked', 'Desktop', 'Mobile', 'Trend']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      yield* play.fire(button('Stacked'), 'press', {});
      yield* play.fire(touchSurface, 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('Wed, Jan 1')).toExist();
      expect(play.root.text()).toContain('Wed, Jan 1');
    }),
  ));

test('native charts-live-line updates stream status, pause state, and rolling window', () =>
  runNative('charts-live-line', true, (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Live')).toExist();
      yield* play.expect(Locator.text('30s window')).toExist();

      yield* play.fire(button('Burst'), 'press', {});
      yield* play.fire(button('Pause'), 'press', {});
      yield* play.expect(Locator.text('Paused')).toExist();

      yield* play.fire(button('60s'), 'press', {});
      yield* play.expect(Locator.text('60s window')).toExist();
      expect(play.root.text()).toContain('Paused');
      expect(play.root.text()).toContain('60s window');
    }),
  ));

test('native charts-sparkline renders all variants and steps through synced readout', () =>
  runNative('charts-sparkline', false, (play) =>
    Effect.gen(function* () {
      for (const title of ['Line', 'Area', 'Bar', 'End dot', 'Solid area', 'Edge fade']) {
        yield* play.expect(Locator.text(title)).toExist();
      }
      yield* play.expect(Locator.text('Hover a sparkline')).toExist();

      yield* play.fire(touchSurface, 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('Day 1:')).toExist();
      expect(play.root.text()).toContain('Day 1:');
    }),
  ));

test('native charts-stat-flow renders formatted KPI cards and switches datasets', () =>
  runNative('charts-stat-flow', false, (play) =>
    Effect.gen(function* () {
      for (const text of ['Revenue', '$128,400', 'Visitors', '48.2K', 'Rating', '4.6', '/5']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      yield* play.fire(button('Shuffle'), 'press', {});
      for (const text of ['$93,150', '1.3M', '3.8']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      expect(play.root.text()).toContain('$93,150');
      expect(play.root.text()).not.toContain('$128,400');
    }),
  ));
