import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryAdvancedSeries } from '@/src/gallery-advanced-series';

type Name = 'charts-line' | 'charts-area';

const Samples = (name: Name) =>
  Native.component({
    name: `AdvancedSeries-${name}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({ init: () => null, update: {}, view: (h) => galleryAdvancedSeries(h)[name]() });
const Root = (name: Name) =>
  Native.component({
    name: `AdvancedSeriesRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(name)(h, {}) }),
  });

const isChart = (node: Locator.Node) => node.props?.['accessibilityRole'] === 'adjustable';
const chart = Locator.make('chart touch surface', (root) => Locator.elements(root).filter(isChart));
const plot = Locator.make('chart plot', (root) =>
  Locator.elements(root).filter((node) => node.children?.some(isChart)),
);
const legendRow = (name: string) =>
  Locator.make(name, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === name),
  );
/** The opacity each series' layer animates to, in series order. */
const dims = (root: Parameters<typeof Locator.elements>[0]) =>
  Locator.elements(root).flatMap((node) => {
    const animation = node.props?.['animation'];
    const opacity =
      typeof animation === 'object' && animation !== null && 'opacity' in animation
        ? animation.opacity
        : undefined;
    return typeof opacity === 'object' && opacity !== null && 'value' in opacity
      ? [opacity.value]
      : [];
  });
const layout = { layout: { x: 0, y: 0, width: 360, height: 180 } };

const mount = (name: Name) => Play.make(Root(name), {});
type Cursor = Effect.Success<ReturnType<typeof mount>>;

/** Mounts a route's samples, lays the plot out at 360 by 180 points and runs `body` on it. */
const run = <E>(
  name: Name,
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

test('native charts-area inspects the touched day and steps through days for a screen reader', () =>
  run('charts-area', (play) =>
    Effect.gen(function* () {
      for (const text of ['Jan 1', 'Jan 24', '1.5k', 'Visitors', '1,240', 'Signups', '640']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      expect(play.root.text()).not.toContain('Wed, Jan 15');
      // 360 points wide: the plot is 280 wide inside the 40 point margin, so day 15 sits at x 210.4.
      yield* play.fire(chart, 'pointerMove', { offsetX: 212, offsetY: 90 });
      for (const text of ['Wed, Jan 15', 'visitors', '1,284', 'signups', '636']) {
        yield* play.expect(Locator.text(text)).toExist();
      }
      expect(play.root.get(chart).props?.['accessibilityValue']).toEqual({
        text: 'Wed, Jan 15: visitors 1,284, signups 636',
      });
      yield* play.fire(chart, 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('Thu, Jan 16')).toExist();
      yield* play.fire(chart, 'pointerMove', { offsetX: 10, offsetY: 90 });
      expect(play.root.text()).not.toContain('Thu, Jan 16');
      expect(play.root.get(chart).props?.['accessibilityValue']).toEqual({
        text: 'Jan 1 to Jan 24',
      });
    }),
  ));

test('native charts-area finds the tapped day from the measured touch surface', () =>
  run('charts-area', (play) =>
    Effect.gen(function* () {
      const device = yield* TestDevice.TestDevice;
      const surface = play.root.get(chart);
      device.setMeasure((node) =>
        node === surface ? { x: 20, y: 100, width: 360, height: 180 } : undefined,
      );
      // A tap in screen points: the surface starts at (20, 100), so this is x 212 on the plot, day 15.
      yield* play.fire(chart, 'press', { x: 20 + 212, y: 100 + 90 });
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Wed, Jan 15')).toExist();
      // A tap in the left margin, outside the plot, clears it.
      yield* play.fire(chart, 'press', { x: 20 + 10, y: 100 + 90 });
      yield* TestHost.settle;
      expect(play.root.text()).not.toContain('Wed, Jan 15');
    }),
  ));

test('native charts-line dims the other series while a legend row is pressed', () =>
  run('charts-line', (play) =>
    Effect.gen(function* () {
      expect(dims(play.root.container)).toEqual([1, 1]);
      yield* play.fire(legendRow('Cost: 760'), 'press', {});
      expect(dims(play.root.container)).toEqual([0.3, 1]);
      expect(play.root.get(legendRow('Cost: 760')).props?.['accessibilityState']).toEqual({
        selected: true,
      });
      yield* play.fire(legendRow('Cost: 760'), 'press', {});
      expect(dims(play.root.container)).toEqual([1, 1]);
      yield* play.fire(chart, 'pointerMove', { offsetX: 40, offsetY: 90 });
      yield* play.expect(Locator.text('Wed, Jan 1')).toExist();
      expect(dims(play.root.container)).toEqual([0.3, 0.3]);
    }),
  ));
