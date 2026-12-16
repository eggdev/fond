import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { radarChart } from '@repo/design-system/ui/native/radar-chart';
import * as Theme from '@repo/design-system/ui/native/theme';
import type { RadarChartName } from '@repo/design-system/ui/radar-chart';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Chart = (name: RadarChartName) =>
  Native.component({
    name: `RadarGalleryTest-${name}`,
    reads: Theme.nativeThemeReads,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => radarChart(h, { name }),
  });
const Root = (name: RadarChartName) => {
  const Inner = Chart(name);
  return Native.component({
    name: `RadarGalleryTestRoot-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Inner(h, {}) }),
  });
};
const byLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((n) => n.props?.['accessibilityLabel'] === label),
  );
const svgContent = (content: string) =>
  Locator.make(content, (root) =>
    Locator.elements(root).filter((n) => n.props?.['content'] === content),
  );
const provide = Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'));

test('the native radar chart draws month labels and the legend, and inspects an axis on touch', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const device = yield* TestDevice.TestDevice;
      const play = yield* Play.make(Root('chart-radar-multiple'), {});
      yield* TestHost.settle;
      for (const content of ['January', 'February', 'June']) {
        yield* play.expect(svgContent(content)).toExist();
      }
      const plot = byLabel('Radar Chart - Multiple');
      const node = play.root.get(plot);
      device.setMeasure((n) =>
        n === node ? { x: 40, y: 100, width: 250, height: 250 } : undefined,
      );
      yield* play.fire(plot, 'press', { x: 40 + 168, y: 100 + 100 });
      yield* TestHost.settle;
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: 'February: Desktop 305, Mobile 200',
      });
      yield* play.expect(Locator.text('305')).toExist();
      yield* play.expect(Locator.text('200')).toExist();
      yield* play.fire(plot, 'press', { x: 40 + 5, y: 100 + 169 });
      yield* TestHost.settle;
      expect(() => play.root.get(Locator.text('305'))).toThrow();
    }).pipe(Effect.scoped, Effect.provide(provide)),
  );
});

test('the native radar chart steps through its axes for assistive technology', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const play = yield* Play.make(Root('chart-radar-grid-circle'), {});
      yield* TestHost.settle;
      const plot = byLabel('Radar Chart - Grid Circle');
      yield* play.fire(plot, 'accessibilityAction', { actionName: 'increment' });
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: 'January: Desktop 186',
      });
      yield* play.fire(plot, 'accessibilityAction', { actionName: 'decrement' });
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({
        text: 'June: Desktop 214',
      });
      yield* play.expect(Locator.text('214')).toExist();
    }).pipe(Effect.scoped, Effect.provide(provide)),
  );
});

test('the native radar chart shows the radius axis ticks and the icon legend', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const radius = yield* Play.make(Root('chart-radar-radius'), {});
      yield* TestHost.settle;
      for (const content of ['0', '80', '160', '240', '320']) {
        yield* radius.expect(svgContent(content)).toExist();
      }
      expect(() => radius.root.get(svgContent('February'))).toThrow();
      const icons = yield* Play.make(Root('chart-radar-icons'), {});
      yield* TestHost.settle;
      yield* icons.expect(Locator.text('Desktop')).toExist();
      yield* icons.expect(Locator.text('Mobile')).toExist();
    }).pipe(Effect.scoped, Effect.provide(provide)),
  );
});
