import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import * as SvgPaint from '@repo/design-system/ui/native/internal/svg-paint';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryCharts } from '@/src/gallery-charts';

const Charts = Native.component({
  name: 'PieGalleryTest',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => {
    const charts = galleryCharts(h);
    return h.view.children(
      charts['chart-pie-interactive'](),
      charts['chart-pie-donut-text'](),
      charts['chart-pie-stacked'](),
      charts['chart-bar-interactive'](),
      charts['chart-area-gradient'](),
      charts['chart-area'](),
      charts['chart-radial'](),
      charts['chart-radial-grid'](),
      charts['chart-radial-label'](),
      charts['chart-radial-shape'](),
      charts['chart-radial-simple'](),
      charts['chart-radial-stacked'](),
      charts['chart-radial-text'](),
      charts['chart-radar-icons'](),
    );
  },
});
const InteractiveArea = Native.component({
  name: 'InteractiveAreaTest',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Theme.NativeThemeProvider(h, { view: () => galleryCharts(h)['chart-area-interactive']() }),
});
const InteractiveAreaRoot = Native.component({
  name: 'InteractiveAreaTestRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => InteractiveArea(h, {}) }),
});
const Root = Native.component({
  name: 'PieGalleryTestRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Charts(h, {}) }),
});
const byLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );
const svgContent = (content: string) =>
  Locator.make(content, (root) =>
    Locator.elements(root).filter((n) => n.props?.['content'] === content),
  );

test('donut labels, month selection and touch hit testing match the pie data', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const device = yield* TestDevice.TestDevice;
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.expect(svgContent('1,125')).toExist();
      yield* play.expect(svgContent('186')).toExist();
      yield* play.fire(byLabel('Select a value'), 'press');
      yield* play.fire(byLabel('February'), 'press');
      yield* play.expect(svgContent('305')).toExist();
      const plot = byLabel('Pie Chart - Stacked');
      const node = play.root.get(plot);
      device.setMeasure((n) =>
        n === node ? { x: 40, y: 100, width: 250, height: 250 } : undefined,
      );
      yield* play.fire(plot, 'press', { x: 40 + 200, y: 100 + 115 });
      yield* TestHost.settle;
      yield* play.expect(Locator.text('80')).toExist();
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({ text: 'January: 80' });
      yield* play.fire(plot, 'press', { x: 40 + 159, y: 100 + 115 });
      yield* play.expect(Locator.text('186')).toExist();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('the native radar gallery renders polygon series, axis labels and legend icons', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      expect(play.root.text()).toContain('Radar Chart - Icons');
      yield* play.expect(Locator.text('January')).toExist();
      yield* play.expect(Locator.text('Desktop')).toExist();
      yield* play.expect(Locator.text('Mobile')).toExist();
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('the interactive native bar chart changes series and exposes each date to assistive technology', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.expect(Locator.text('24,880')).toExist();
      yield* play.expect(Locator.text('18,051')).toExist();
      const plot = byLabel('Bar Chart - Interactive');
      yield* play.fire(plot, 'accessibilityAction', { actionName: 'increment' });
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: 'Apr 1, Desktop 240',
      });
      yield* play.fire(byLabel('Mobile 18,051'), 'press');
      yield* play.fire(plot, 'layout', { layout: { x: 0, y: 0, width: 910, height: 250 } });
      yield* play.fire(plot, 'pointerDown', { offsetX: 456, offsetY: 130 });
      yield* TestHost.settle;
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: 'May 16, Mobile 195',
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('android'))),
    ),
  );
});

test('the native area gradient chart renders gradient stops and references them from area paths', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      const elements = Locator.elements(play.root.container);
      const name = 'chart-area-gradient-fill-0';
      const gradient = elements.find((node) => node.props?.['name'] === name);
      const fill = elements.find(
        (node) => node.tag === 'chartPath' && node.props?.['fill'] === `url(#${name})`,
      );
      // 5% and 95% stops of the first series' data role in the RNSVGLinearGradient Fabric prop.
      const rgb = Number.parseInt(NativeTokens.nativeTokens.light.data2Fill.slice(1), 16);
      expect(gradient?.props?.['gradient']).toEqual([
        0.05,
        (204 << 24) | rgb,
        0.95,
        (26 << 24) | rgb,
      ]);
      expect(fill).toBeDefined();
      // Without a gradient the fill is the series' data role.
      expect(
        elements.some(
          (node) =>
            node.tag === 'chartPath' &&
            node.props?.['fill'] === NativeTokens.nativeTokens.light.data1Fill,
        ),
      ).toBe(true);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('the caller narrows the interactive area to the chosen period', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(InteractiveAreaRoot, {});
      yield* TestHost.settle;
      const plot = byLabel('Area Chart - Interactive');
      const hint = () => String(play.root.get(plot).props?.['accessibilityHint']);
      expect(hint()).toContain('90 categories, Apr 2 to Jun 30.');
      yield* play.fire(byLabel('Last 7 days'), 'press');
      yield* TestHost.settle;
      expect(hint()).toContain('7 categories, Jun 24 to Jun 30.');
      yield* play.fire(plot, 'layout', { layout: { x: 0, y: 0, width: 320, height: 250 } });
      yield* play.fire(plot, 'accessibilityAction', { actionName: 'increment' });
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: 'Jun 24, Mobile 198, Desktop 326',
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

const testColor = (value: string) => (value === 'transparent' ? 0 : undefined);
test('Fabric SVG omits unpainted strokes and preserves transparent colors and gradient references', () => {
  expect(SvgPaint.svgBrush('none', testColor)).toBeNull();
  expect(SvgPaint.svgBrush('invalid', testColor)).toBeNull();
  expect(SvgPaint.svgBrush('transparent', testColor)).toEqual({ type: 0, payload: 0 });
  expect(SvgPaint.svgBrush('url(#fillMobile)', testColor)).toEqual({
    type: 1,
    brushRef: 'fillMobile',
  });
});
