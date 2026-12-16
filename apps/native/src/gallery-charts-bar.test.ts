import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import type { AdvancedBarRouteName } from '@repo/design-system/ui/advanced-bar-demos';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryChartsBar } from '@/src/gallery-charts-bar';

const Sample = (name: AdvancedBarRouteName) =>
  Native.component({
    name: `AdvancedBar-${name}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({ init: () => null, update: {}, view: (h) => galleryChartsBar(h)[name]() });

const Root = (name: AdvancedBarRouteName) =>
  Native.component({
    name: `AdvancedBarRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Sample(name)(h, {}) }),
  });

const isChart = (node: Locator.Node) => node.props?.['accessibilityRole'] === 'adjustable';
const chart = Locator.make('chart touch surface', (root) =>
  Locator.elements(root).filter(isChart).slice(0, 1),
);
const plot = Locator.make('chart plot', (root) =>
  Locator.elements(root)
    .filter((node) => node.children?.some(isChart))
    .slice(0, 1),
);
const byLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );
const layout = { layout: { x: 0, y: 0, width: 360, height: 180 } };

function readValueText(node: Locator.Node) {
  const val = node.props?.['accessibilityValue'];
  if (typeof val === 'object' && val !== null && 'text' in val && typeof val.text === 'string') {
    return val.text;
  }
  return '';
}

const mount = (name: AdvancedBarRouteName) => Play.make(Root(name), {});
type Cursor = Effect.Success<ReturnType<typeof mount>>;

const runNative = <E>(
  name: AdvancedBarRouteName,
  body: (play: Cursor) => Effect.Effect<void, E, TestDevice.TestDevice | TestHost.TestHost>,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* mount(name);
      yield* play.fire(plot, 'layout', layout);
      yield* body(play);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );

test('native charts-bar renders Fabric-safe SVG paths, inspects touch & steps via screen reader', () =>
  runNative('charts-bar', (play) =>
    Effect.gen(function* () {
      const paths = Locator.elements(play.root.container).filter((n) => n.tag === 'chartPath');
      expect(paths.length).toBeGreaterThan(0);
      for (const label of ['Jan', 'Aug', 'Desktop', '2,840', 'Mobile', '1,760']) {
        yield* play.expect(Locator.text(label)).toExist();
      }
      yield* play.fire(chart, 'pointerMove', { offsetX: 60, offsetY: 90 });
      expect(play.root.get(chart).props?.['accessibilityValue']).toEqual({
        text: 'Jan: Desktop 300, Mobile 234',
      });
      yield* play.fire(chart, 'accessibilityAction', { actionName: 'increment' });
      expect(readValueText(play.root.get(chart))).toContain('Feb');

      yield* play.fire(byLabel('Mobile: 1,760'), 'press', {});
      expect(play.root.get(byLabel('Mobile: 1,760')).props?.['accessibilityState']).toEqual({
        selected: true,
      });
    }),
  ));

test('native charts-bar finds tapped bar via measured touch surface', () =>
  runNative('charts-bar', (play) =>
    Effect.gen(function* () {
      const device = yield* TestDevice.TestDevice;
      const surface = play.root.get(chart);
      device.setMeasure((node) =>
        node === surface ? { x: 20, y: 100, width: 360, height: 180 } : undefined,
      );
      yield* play.fire(chart, 'press', { x: 20 + 60, y: 100 + 90 });
      yield* TestHost.settle;
      expect(readValueText(play.root.get(chart))).toContain('Jan');
    }),
  ));

test('native charts-bar-annotations renders vertical and horizontal annotated charts', () =>
  runNative('charts-bar-annotations', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Deadline')).toExist();
      const surfaces = Locator.elements(play.root.container).filter(isChart);
      expect(surfaces).toHaveLength(2);
      yield* play.fire(byLabel('Change data'), 'press', {});
      yield* play.expect(Locator.text('Deadline')).toExist();
    }),
  ));

test('native charts-bar-depth renders 3D depth faces and toggles Stacked', () =>
  runNative('charts-bar-depth', (play) =>
    Effect.gen(function* () {
      const paths = Locator.elements(play.root.container).filter((n) => n.tag === 'chartPath');
      expect(paths.length).toBeGreaterThan(8);
      yield* play.fire(byLabel('Stacked'), 'press', {});
      yield* play.fire(chart, 'accessibilityAction', { actionName: 'increment' });
      expect(readValueText(play.root.get(chart))).toContain('Primary');
    }),
  ));

test('native charts-bar-horizontal renders regions and inspects rows', () =>
  runNative('charts-bar-horizontal', (play) =>
    Effect.gen(function* () {
      for (const region of ['North', 'Metro']) {
        yield* play.expect(Locator.text(region)).toExist();
      }
      yield* play.fire(chart, 'accessibilityAction', { actionName: 'increment' });
      expect(readValueText(play.root.get(chart))).toContain('North');
    }),
  ));

test('native charts-bar-loading renders skeleton and toggles to loaded chart', () =>
  runNative('charts-bar-loading', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Load')).toExist();
      yield* play.fire(byLabel('Load'), 'press', {});
      yield* play.expect(Locator.text('Unload')).toExist();
      expect(play.root.text()).toContain('Unload');
    }),
  ));

test('native charts-bar-pulse toggles pulse button', () =>
  runNative('charts-bar-pulse', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Run pulse')).toExist();
      yield* play.fire(byLabel('Run pulse'), 'press', {});
      yield* play.expect(Locator.text('Pause pulse')).toExist();
      expect(play.root.text()).toContain('Pause pulse');
    }),
  ));

test('native charts-bar-squares renders stacked square paths', () =>
  runNative('charts-bar-squares', (play) =>
    Effect.gen(function* () {
      const paths = Locator.elements(play.root.container).filter((n) => n.tag === 'chartPath');
      expect(paths.length).toBeGreaterThan(0);
      yield* play.expect(Locator.text('Jan')).toExist();
    }),
  ));

test('native charts-bar-stacked renders three stacked series with legend', () =>
  runNative('charts-bar-stacked', (play) =>
    Effect.gen(function* () {
      for (const label of ['Desktop', 'Mobile', 'Tablet']) {
        yield* play.expect(Locator.text(label)).toExist();
      }
      expect(play.root.text()).toContain('Tablet');
    }),
  ));
