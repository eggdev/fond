import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as AdvancedLineOverlayOptions from '@repo/design-system/ui/advanced-line-overlay-options';
import type { AdvancedLineOverlayRouteName } from '@repo/design-system/ui/advanced-line-overlay-options';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryChartsSeriesA } from '@/src/gallery-charts-series-a';

const Sample = (name: AdvancedLineOverlayRouteName) =>
  Native.component({
    name: `ChartsSeriesA-${name}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryChartsSeriesA(h)[name](),
  });

const Root = (name: AdvancedLineOverlayRouteName) =>
  Native.component({
    name: `ChartsSeriesARoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Sample(name)(h, {}) }),
  });

const mount = (name: AdvancedLineOverlayRouteName) => Play.make(Root(name), {});
type Cursor = Effect.Success<ReturnType<typeof mount>>;

const run = <E>(
  name: AdvancedLineOverlayRouteName,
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
  Locator.make(`button ${label}`, (root) =>
    Locator.elements(root).filter(
      (n) =>
        n.props?.['accessibilityRole'] === 'button' && n.props?.['accessibilityLabel'] === label,
    ),
  );

const touchChart = Locator.make('chart touch surface', (root) =>
  Locator.elements(root)
    .filter((n) => n.props?.['accessibilityRole'] === 'adjustable')
    .slice(0, 1),
);

test('native renders all 11 Set A chart routes with Fabric-safe SVG', async () => {
  for (const name of AdvancedLineOverlayOptions.advancedLineOverlayRouteNames) {
    await run(name, (play) =>
      Effect.sync(() => {
        const surfaces = Locator.elements(play.root.container).filter(
          (n) => n.tag === 'chartSvg' || n.props?.['vbWidth'] !== undefined,
        );
        expect(surfaces.length).toBeGreaterThan(0);
      }),
    );
  }
});

test('native charts-area-data-change switches datasets and inspects via touch and accessibilityAction', () =>
  run('charts-area-data-change', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Jan 1')).toExist();
      yield* play.expect(Locator.text('Jan 24')).toExist();

      yield* play.fire(buttonByLabel('Rescale'), 'press', {});
      yield* play.expect(Locator.text('100k')).toExist();

      yield* play.fire(buttonByLabel('Longer'), 'press', {});
      yield* play.expect(Locator.text('Feb 9')).toExist();

      yield* play.fire(touchChart, 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('Wed, Jan 1')).toExist();

      yield* play.fire(touchChart, 'pointerMove', { offsetX: 80, offsetY: 90 });
      yield* play.expect(Locator.text('value')).toExist();

      yield* play.fire(touchChart, 'pointerLeave', {});
      expect(play.root.text()).not.toContain('Wed, Jan 1');
    }),
  ));

test('native charts-area-loading renders pulse and sweep badges', () =>
  run('charts-area-loading', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Loading')).toExist();
      yield* play.expect(Locator.text('Fetching')).toExist();
      expect(play.root.text()).toContain('Loading');
      expect(play.root.text()).toContain('Fetching');
    }),
  ));

test('native charts-area-value-labels renders integer and compact labels', () =>
  run('charts-area-value-labels', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('9,000')).toExist();
      yield* play.expect(Locator.text('9.0k')).toExist();
      expect(play.root.text()).toContain('9,000');
      expect(play.root.text()).toContain('9.0k');
    }),
  ));

test('native charts-brush shifts, zooms, and resets the brushed range', () =>
  run('charts-brush', (play) =>
    Effect.gen(function* () {
      yield* play.expect(Locator.text('Range: Jan 21 – Feb 25')).toExist();
      yield* play.fire(buttonByLabel('Later'), 'press', {});
      yield* play.expect(Locator.text('Range: Jan 29 – Mar 5')).toExist();
      expect(play.root.text()).toContain('Range: Jan 29 – Mar 5');
      yield* play.fire(buttonByLabel('Reset'), 'press', {});
      yield* play.expect(Locator.text('Range: Jan 21 – Feb 25')).toExist();
      expect(play.root.text()).toContain('Range: Jan 21 – Feb 25');
    }),
  ));

test('native charts-line-band and charts-line-bollinger cycle datasets and inspect bands', async () => {
  await run('charts-line-band', (play) =>
    Effect.gen(function* () {
      yield* play.fire(touchChart, 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('Range')).toExist();
      yield* play.fire(buttonByLabel('Change data'), 'press', {});
      yield* play.expect(Locator.text('3k')).toExist();
      expect(play.root.text()).toContain('3k');
    }),
  );

  await run('charts-line-bollinger', (play) =>
    Effect.gen(function* () {
      yield* play.fire(touchChart, 'accessibilityAction', { actionName: 'increment' });
      yield* play.expect(Locator.text('Bollinger')).toExist();
      yield* play.expect(Locator.text('SMA')).toExist();
      yield* play.expect(Locator.text('Price')).toExist();
      expect(play.root.text()).toContain('Bollinger');
    }),
  );
});
