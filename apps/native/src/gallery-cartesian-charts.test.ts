import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import * as GalleryBarCharts from '@repo/application/ui/gallery-bar-charts';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { barChart } from '@repo/design-system/ui/native/bar-chart';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryCharts } from '@/src/gallery-charts';

const Charts = Native.component({
  name: 'CartesianChartsTest',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    h.view.children(
      galleryCharts(h)['chart-area'](),
      barChart(h, {
        key: 'tooltip',
        ...GalleryBarCharts.tooltipExamples['chart-tooltip-label-custom'],
      }),
    ),
});
const Root = Native.component({
  name: 'CartesianChartsTestRoot',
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
// The text of every leaf element, in document order.
const texts = (root: Parameters<typeof Locator.elements>[0]) =>
  Locator.elements(root)
    .filter((n) => Locator.elements(n).length === 1)
    .map((n) => Locator.textOf(n))
    .filter((t) => t !== '');
test('the area card puts its description in the header and its note in the footer', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.expect(Locator.text('Area Chart')).toExist();
      const order = texts(play.root.container);
      const description = order.indexOf('January - June 2024');
      const trend = order.indexOf('Trending up by 5.2% this month');
      const note = order.indexOf('Showing total visitors for the last 6 months');
      expect(description).toBeGreaterThanOrEqual(0);
      expect(description).toBeLessThan(trend);
      expect(trend).toBeLessThan(note);
      // The area edge is a 2px line in the series' ink.
      const edges = Locator.elements(play.root.container).filter(
        (n) =>
          n.tag === 'chartPath' && n.props?.['stroke'] === NativeTokens.nativeTokens.light.data1Ink,
      );
      expect(edges.map((n) => n.props?.['strokeWidth'])).toEqual([2]);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

test('a stacked bar chart with a fixed tooltip heading reports the touched day', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      yield* play.expect(Locator.text('A fixed heading.')).toExist();
      // Only the area card has a trend footer.
      expect(
        texts(play.root.container).filter((t) => t === 'Trending up by 5.2% this month'),
      ).toHaveLength(1);
      const plot = byLabel('Tooltip - Custom label');
      yield* play.fire(plot, 'layout', { layout: { x: 0, y: 0, width: 910, height: 512 } });
      yield* play.fire(plot, 'pointerDown', { offsetX: 80, offsetY: 300 });
      yield* TestHost.settle;
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: '2024-07-15, Running 450, Swimming 300',
      });
      // The fixed heading replaces the date in the tooltip.
      yield* play.expect(Locator.text('Activities')).toExist();
      yield* play.expect(Locator.text('450')).toExist();
      yield* play.fire(plot, 'accessibilityAction', { actionName: 'increment' });
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: '2024-07-16, Running 380, Swimming 420',
      });
      // The plot's hint is its summary; the rows are their own element, read when asked for.
      expect(String(play.root.get(plot).props?.['accessibilityHint'])).not.toContain('Running 450');
      const table = Locator.elements(play.root.container).find((node) =>
        String(node.props?.['accessibilityLabel']).startsWith(
          'Chart data: Tooltip - Custom label.',
        ),
      );
      expect(String(table?.props?.['accessibilityLabel'])).toContain(
        '2024-07-15, Running 450, Swimming 300',
      );
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});

const States = Native.component({
  name: 'BarStatesNativeTest',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => galleryCharts(h)['chart-bar-states'](),
});
const StatesRoot = Native.component({
  name: 'BarStatesNativeTestRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => States(h, {}) }),
});

test('the empty chart offers its next step, and the caller answers it with rows', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(StatesRoot, {});
      yield* TestHost.settle;
      yield* play.expect(Locator.text('No visitors in these months')).toExist();
      expect(play.root.all(byLabel('Visitors - Empty'))).toHaveLength(0);
      yield* play.fire(Locator.text('Show all months'), 'press');
      yield* TestHost.settle;
      expect(texts(play.root.container)).not.toContain('No visitors in these months');
      expect(play.root.all(byLabel('Visitors - Empty'))).toHaveLength(1);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
