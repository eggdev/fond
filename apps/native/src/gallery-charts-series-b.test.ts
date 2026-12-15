import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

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
  Native.component({
    name: `ChartsSeriesB-${name}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({ init: () => null, update: {}, view: (h) => galleryChartsSeriesB(h)[name]() });

const Root = (name: RouteName) =>
  Native.component({
    name: `ChartsSeriesBRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Sample(name)(h, {}) }),
  });

const mount = (name: RouteName) => Play.make(Root(name), {});
type Cursor = Effect.Success<ReturnType<typeof mount>>;

const run = <E>(
  name: RouteName,
  body: (play: Cursor) => Effect.Effect<void, E, TestDevice.TestDevice | TestHost.TestHost>,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* mount(name);
      yield* body(play);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

const buttonByLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter(
      (node) =>
        node.props?.['accessibilityRole'] === 'button' &&
        node.props?.['accessibilityLabel'] === label,
    ),
  );

const touchSurface = Locator.make('chart touch surface', (root) =>
  Locator.elements(root)
    .filter((node) => node.props?.['accessibilityRole'] === 'adjustable')
    .slice(0, 1),
);

test('native galleryChartsSeriesB mounts all 14 routes with Fabric-safe SVG', async () => {
  for (const route of ALL_ROUTES) {
    await run(route, (play) =>
      Effect.sync(() => {
        expect(Locator.elements(play.root.container).length).toBeGreaterThan(0);
      }),
    );
  }
});

test('native charts-line-date-ranges updates visible date range via selector buttons', () =>
  run('charts-line-date-ranges', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Jan 6')).toExist();
      yield* play.fire(buttonByLabel('7D'), 'press', {});
      expect(play.root.text()).not.toContain('Jan 6');
      yield* play.expect(Locator.text('Jan 20')).toExist();
    }),
  ));

test('native charts-line-phase toggles loading state and increments cycles', () =>
  run('charts-line-phase', (play) =>
    Effect.gen(function* () {
      expect(play.root.text()).toContain('phase none, pulse cycles 0');
      yield* play.fire(buttonByLabel('Load'), 'press', {});
      expect(play.root.text()).toContain('phase loading, pulse cycles 1');
      yield* play.fire(buttonByLabel('Finish'), 'press', {});
      expect(play.root.text()).toContain('phase ready, pulse cycles 1');
    }),
  ));

test('native charts-segment supports touch inspection and accessibility actions', () =>
  run('charts-segment', (play) =>
    Effect.gen(function* () {
      const device = yield* TestDevice.TestDevice;
      const surface = play.root.get(touchSurface);
      device.setMeasure((node) =>
        node === surface ? { x: 0, y: 0, width: 360, height: 120 } : undefined,
      );
      yield* play.fire(touchSurface, 'press', { x: 180, y: 60 });
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Revenue')).toExist();

      yield* play.fire(touchSurface, 'accessibilityAction', { actionName: 'increment' });
      const val = play.root.get(touchSurface).props?.['accessibilityValue'] as
        | { text?: string }
        | undefined;
      expect(val?.text).toContain('Revenue');
    }),
  ));

test('native charts-patterns and charts-markers render swatches and milestone badges', async () => {
  await run('charts-patterns', (play) =>
    Effect.sync(() => {
      for (const label of ['Lines', 'Circles', 'Waves', 'Hexagons', 'Path']) {
        expect(play.root.text()).toContain(label);
      }
    }),
  );
  await run('charts-markers', (play) =>
    Effect.sync(() => {
      expect(play.root.text()).toContain('A·B·C (3)');
      expect(play.root.text()).toContain('D Outage');
    }),
  );
});
