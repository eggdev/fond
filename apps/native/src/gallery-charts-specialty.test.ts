import * as Native from '@effect/ui-native/Native';
import { TestDevice } from '@effect/ui-native/testing';
import { advancedRadarScene } from '@repo/design-system/ui/advanced-radar-chart-scene';
import { choroplethScene } from '@repo/design-system/ui/choropleth-chart-scene';
import * as Theme from '@repo/design-system/ui/native/theme';
import { ringChartScene } from '@repo/design-system/ui/ring-chart-scene';
import { sankeyChartScene } from '@repo/design-system/ui/sankey-chart-scene';
import { sunburstScene } from '@repo/design-system/ui/sunburst-chart-scene';
import { Effect, Layer, Schema } from 'effect';
import { Locator, Play, TestHost } from 'effect/ui/testing';
import { expect, test } from 'vitest';

import { galleryChartsSpecialty } from '@/src/gallery-charts-specialty';

type Name = keyof ReturnType<typeof galleryChartsSpecialty>;
const Samples = (name: Name) =>
  Native.component({
    name: `ChartsSpecialtyGallery-${name}`,
    model: Schema.Null,
    message: Schema.Never,
    reads: Theme.nativeThemeReads,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryChartsSpecialty(h)[name](),
  });
const Root = (name: Name) =>
  Native.component({
    name: `ChartsSpecialtyGalleryTest-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => Theme.NativeThemeProvider(h, { view: () => Samples(name)(h, {}) }),
  });
const byLabel = (label: string) =>
  Locator.make(label, (root) =>
    Locator.elements(root).filter((node) => node.props?.['accessibilityLabel'] === label),
  );
const mount = (name: Name) => Play.make(Root(name), {});
type Cursor = Effect.Success<ReturnType<typeof mount>>;
const run = <E>(
  name: Name,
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
const touch = (x: number, y: number) => ({ offsetX: x, offsetY: y });
/** What a screen reader says as the value of the chart with this label. */
function value(play: Cursor, label: string) {
  const said = play.root.get(byLabel(label)).props?.['accessibilityValue'];
  return typeof said === 'object' && said !== null && 'text' in said ? String(said.text) : '';
}

const withProp = (name: string) =>
  Locator.make(`nodes with ${name}`, (root) =>
    Locator.elements(root).filter((node) => node.props?.[name] !== undefined),
  );

/** Fabric reads an SVG path only as absolute and relative M, L, C, A and Z with finite numbers. */
function fabricSafePaths(play: Cursor) {
  const paths = play.root.all(withProp('d'));
  expect(paths.length).toBeGreaterThan(0);
  for (const node of paths) {
    const d = node.props?.['d'] as string;
    expect(d).toMatch(/^[MLCAZac\d\s.,-]+$/u);
    expect(d).not.toContain('NaN');
  }
}

test('native charts-radar inspects a series from touch and screen-reader steps', async () => {
  await run('charts-radar', (play) =>
    Effect.gen(function* () {
      const scene = advancedRadarScene({ size: 300 });
      const label = 'Vehicle comparison';
      const alpha = 'Alpha: Speed 80, Power 60, Range 70, Cost 40, Safety 90';
      expect(value(play, label)).toContain(alpha);
      yield* play.fire(byLabel(label), 'accessibilityAction', { actionName: 'increment' });
      expect(value(play, label)).toBe(alpha);
      yield* play.expect(Locator.text('Safety')).toExist();
      yield* play.fire(byLabel(label), 'pointerLeave');
      const index = scene.hit(scene.cx, scene.cy);
      yield* play.fire(byLabel(label), 'pointerDown', touch(scene.cx, scene.cy));
      expect(value(play, label)).toBe(scene.series[index]?.summary);
      const before = value(play, label);
      yield* play.fire(Locator.text('Shuffle'), 'press');
      expect(value(play, label)).toContain(`${scene.series[index]?.label}:`);
      expect(value(play, label)).not.toBe(before);
      fabricSafePaths(play);
    }),
  );
});

test('native charts-ring shows the touched ring in the hole and clears on leave', async () => {
  await run('charts-ring', (play) =>
    Effect.gen(function* () {
      const scene = ringChartScene();
      const label = 'Daily activity rings';
      yield* play.expect(Locator.text('Total')).toExist();
      yield* play.expect(Locator.text('453')).toExist();
      const [outer] = scene.rings;
      yield* play.fire(
        byLabel(label),
        'pointerDown',
        touch(scene.cx + (outer?.radius ?? 0), scene.cy),
      );
      expect(value(play, label)).toBe('Move: 420 of 600, 70%');
      yield* play.expect(Locator.text('420 / 600')).toExist();
      yield* play.expect(Locator.text('Total')).toBeAbsent();
      yield* play.fire(byLabel(label), 'accessibilityAction', { actionName: 'increment' });
      expect(value(play, label)).toBe('Exercise: 24 of 30, 80%');
      yield* play.fire(byLabel(label), 'pointerLeave');
      yield* play.expect(Locator.text('Total')).toExist();
      yield* play.fire(Locator.text('Shuffle'), 'press');
      yield* play.expect(Locator.text('203')).toExist();
      fabricSafePaths(play);
    }),
  );
});

test('native charts-sankey lights a node or a link and steps through the marks', async () => {
  await run('charts-sankey', (play) =>
    Effect.gen(function* () {
      const scene = sankeyChartScene({ width: 340, height: 420 });
      const label = 'Visitor flow from sources to outcomes';
      expect(value(play, label)).toBe('No flow selected');
      const home = scene.nodes[4];
      yield* play.fire(
        byLabel(label),
        'pointerDown',
        touch((home?.x ?? 0) + 2, (home?.y ?? 0) + 2),
      );
      expect(value(play, label)).toBe('Home: 7,500');
      yield* play.expect(Locator.text('Inflow')).toExist();
      yield* play.expect(Locator.text('Outflow')).toExist();
      yield* play.fire(byLabel(label), 'accessibilityAction', { actionName: 'increment' });
      expect(value(play, label)).toBe('Pricing: 3,900');
      const link = scene.ribbons[0];
      const middle = ((link?.x0 ?? 0) + (link?.x1 ?? 0)) / 2;
      const at = scene.hit(middle, (link?.sy ?? 0) + (link?.thickness ?? 0) / 2);
      expect(at?.kind).toBeDefined();
      yield* play.fire(byLabel(label), 'pointerLeave');
      expect(value(play, label)).toBe('No flow selected');
      yield* play.fire(Locator.text('Shuffle'), 'press');
      yield* play.fire(byLabel(label), 'accessibilityAction', { actionName: 'decrement' });
      yield* play.expect(Locator.text('Flow')).toExist();
      fabricSafePaths(play);
    }),
  );
});

test('native charts-sunburst inspects on a first touch, zooms on a second, and zooms out from the center', async () => {
  await run('charts-sunburst', (play) =>
    Effect.gen(function* () {
      const root = sunburstScene({ size: 340 });
      const label = 'Revenue breakdown';
      yield* play.expect(Locator.text('Hover a segment')).toExist();
      const products = root.arcs[0];
      const at = touch(products?.centroid.x ?? 0, products?.centroid.y ?? 0);
      yield* play.fire(byLabel(label), 'pointerDown', at);
      expect(value(play, label)).toBe('Products: 130, 63% of Revenue');
      yield* play.expect(Locator.text('Products: 130 (63%) · select again to zoom in')).toExist();
      yield* play.fire(byLabel(label), 'pointerDown', at);
      expect(value(play, label)).toBe('Hover a segment');
      const zoomed = sunburstScene({ size: 340, focusId: 'Revenue/Products' });
      const hardware = zoomed.arcs[0];
      yield* play.fire(
        byLabel(label),
        'pointerDown',
        touch(hardware?.centroid.x ?? 0, hardware?.centroid.y ?? 0),
      );
      expect(value(play, label)).toBe('Hardware: 70, 54% of Products');
      yield* play.fire(byLabel(label), 'pointerDown', touch(root.cx, root.cy));
      yield* play.fire(byLabel(label), 'pointerDown', at);
      expect(value(play, label)).toBe('Products: 130, 63% of Revenue');
      yield* play.fire(byLabel(label), 'accessibilityAction', { actionName: 'activate' });
      expect(value(play, label)).toBe('Hover a segment');
      yield* play.fire(Locator.text('Shuffle'), 'press');
      yield* play.fire(byLabel(label), 'accessibilityAction', { actionName: 'increment' });
      expect(value(play, label)).toBe('Hardware: 65, 48% of Products');
      fabricSafePaths(play);
    }),
  );
});

test('native charts-choropleth inspects a region, zooms to it and resets', async () => {
  await run('charts-choropleth', (play) =>
    Effect.gen(function* () {
      const scene = choroplethScene({ width: 340, height: 220 });
      const label = 'Regional values';
      const europe = scene.regions.find((region) => region.id === 'eu');
      const spot = { x: 0, y: 0 };
      for (let y = 0; y < scene.height; y += 2) {
        for (let x = 0; x < scene.width; x += 2) {
          if (scene.hit(x, y) === europe?.index) {
            Object.assign(spot, { x, y });
          }
        }
      }
      const surface = () => play.root.all(withProp('vbWidth'))[0];
      const full = surface()?.props?.['vbWidth'] as number;
      yield* play.fire(byLabel(label), 'pointerDown', touch(spot.x, spot.y));
      expect(value(play, label)).toBe('Europe: 340');
      yield* play.expect(Locator.text('Value')).toExist();
      expect(surface()?.props?.['vbWidth']).toBe(full);
      yield* play.fire(byLabel(label), 'pointerDown', touch(spot.x, spot.y));
      expect(surface()?.props?.['vbWidth'] as number).toBeLessThan(full);
      yield* play.fire(Locator.text('Reset zoom'), 'press');
      expect(surface()?.props?.['vbWidth']).toBe(full);
      yield* play.fire(Locator.text('Next data'), 'press');
      yield* play.fire(byLabel(label), 'pointerDown', touch(spot.x, spot.y));
      expect(value(play, label)).toBe('Europe: 380');
      yield* play.expect(Locator.text('0–89')).toExist();
      fabricSafePaths(play);
    }),
  );
});
