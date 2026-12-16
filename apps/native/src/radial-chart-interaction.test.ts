import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { radialChart } from '@repo/design-system/ui/native/radial-chart';
import * as Theme from '@repo/design-system/ui/native/theme';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

const Interactive = Native.component({
  name: 'NativeRadialInteraction',
  reads: Theme.nativeThemeReads,
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) =>
    Theme.NativeThemeProvider(h, {
      view: () =>
        h.view.children(
          radialChart(h, { name: 'chart-radial-grid' }),
          radialChart(h, { name: 'chart-radial-shape' }),
        ),
    }),
});
const Root = Native.component({
  name: 'NativeRadialInteractionRoot',
  model: Schema.Null,
  message: Schema.Never,
}).make({
  init: () => null,
  update: {},
  view: (h) => Theme.NativeThemeProvider(h, { view: () => Interactive(h, {}) }),
});
const byLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );

test('native radial tooltip responds to accessibility actions and tap; static variants are not interactive', async () => {
  await Effect.runPromise(
    Effect.gen(function* () {
      const device = yield* TestDevice.TestDevice;
      const play = yield* Play.make(Root, {});
      yield* TestHost.settle;
      const plot = byLabel('Radial Chart - Grid');
      yield* play.fire(plot, 'accessibilityAction', { actionName: 'increment' });
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({ text: 'Chrome 275' });
      yield* play.expect(Locator.text('Chrome')).toExist();
      yield* play.expect(Locator.text('275')).toExist();

      const node = play.root.get(plot);
      device.setMeasure((measured) =>
        measured === node ? { x: 40, y: 100, width: 250, height: 250 } : undefined,
      );
      // The plot's center is (165, 225); 45 points to its right is the second ring's row.
      yield* play.fire(plot, 'press', { x: 210, y: 225 });
      yield* TestHost.settle;
      expect(play.root.get(plot).props?.['accessibilityValue']).toEqual({ text: 'Safari 200' });
      yield* play.expect(Locator.text('Safari')).toExist();
      yield* play.expect(Locator.text('200')).toExist();
      yield* play.fire(plot, 'pointerLeave', {});
      expect(() => play.root.get(Locator.text('200'))).toThrow();

      const shape = Locator.elements(play.root.container).filter(
        (item) =>
          item.props?.['accessibilityLabel']?.toString().startsWith('Radial Chart - Shape') ===
          true,
      );
      expect(shape).toHaveLength(1);
      expect(shape[0]?.props?.['accessibilityRole']).toBe('image');
      expect(shape[0]?.props?.['accessibilityLabel']).toBe('Radial Chart - Shape. Safari: 1,260');
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(TestHost.layer(), TestDevice.layer('ios'))),
    ),
  );
});
