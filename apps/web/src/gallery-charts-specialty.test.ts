import { expect, test } from 'bun:test';

import { advancedRadarScene } from '@repo/design-system/ui/advanced-radar-chart-scene';
import * as ChoroplethChartOptions from '@repo/design-system/ui/choropleth-chart-options';
import { choroplethScene } from '@repo/design-system/ui/choropleth-chart-scene';
import * as NativeTokens from '@repo/design-system/ui/native-tokens';
import { ringChartScene } from '@repo/design-system/ui/ring-chart-scene';
import { sankeyChartScene } from '@repo/design-system/ui/sankey-chart-scene';
import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';
import { sunburstScene } from '@repo/design-system/ui/sunburst-chart-scene';
import { Effect, Layer, Schema } from 'effect';
import { Html } from 'effect/ui/html';
import { HtmlLocator, HtmlPlay } from 'effect/ui/html/testing';
import { Locator, TestHost } from 'effect/ui/testing';

import { galleryChartsSpecialty } from '@/src/gallery-charts-specialty';

const srgbChannel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const n = Number.parseInt(hex.slice(1), 16);
  const r = srgbChannel(((n >> 16) & 255) / 255);
  const g = srgbChannel(((n >> 8) & 255) / 255);
  const b = srgbChannel((n & 255) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const wcagContrast = (a: string, b: string) => {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

type Name = keyof ReturnType<typeof galleryChartsSpecialty>;
const Samples = (name: Name) =>
  Html.component({
    name: `ChartsSpecialtyGallery-${name}`,
    model: Schema.Null,
    message: Schema.Never,
  }).make({
    init: () => null,
    update: {},
    view: (h) => galleryChartsSpecialty(h)[name](),
  });

const mouse = { pointerType: 'mouse' };
const group = (name: string) => HtmlLocator.role('group', { name });
const mark = (chart: string, name: string) =>
  Locator.inside(group(chart), HtmlLocator.role('img', { name }));
const regionMark = (chart: string, name: string) =>
  Locator.inside(group(chart), HtmlLocator.role('button', { name }));
const tooltip = HtmlLocator.role('tooltip');
const inTip = (text: string) => Locator.inside(tooltip, Locator.text(text));
const button = (name: string) => HtmlLocator.role('button', { name });

test('web charts-radar inspects a series from the polygon, the legend and the keyboard', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples('charts-radar'), {});
        yield* play.expect(tooltip).toBeAbsent();
        const alpha = 'Alpha: Speed 80, Power 60, Range 70, Cost 40, Safety 90';
        yield* play.fire(mark('Vehicle comparison', alpha), 'pointerenter', mouse);
        yield* play.expect(inTip('Safety')).toExist();
        yield* play.expect(inTip('90')).toExist();
        yield* play.fire(HtmlLocator.role('listitem', { name: 'Beta: 60' }), 'pointerenter', mouse);
        yield* play.expect(inTip('Beta')).toExist();
        yield* play.expect(inTip('85')).toExist();
        yield* play.fire(group('Vehicle comparison'), 'keydown', { key: 'ArrowRight' });
        yield* play.expect(inTip('Gamma')).toExist();
        yield* play.fire(group('Vehicle comparison'), 'keydown', { key: 'Escape' });
        yield* play.expect(tooltip).toBeAbsent();
        yield* play.click(button('Shuffle'));
        yield* play.fire(
          mark('Vehicle comparison', 'Alpha: Speed 35, Power 90, Range 45, Cost 80, Safety 50'),
          'focus',
        );
        yield* play.expect(inTip('35')).toExist();
        expect(play.root.all(tooltip)).toHaveLength(2);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web charts-ring shows the inspected ring in the hole and an inspection card', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples('charts-ring'), {});
        for (const text of ['Total', '453']) {
          yield* play.expect(Locator.text(text)).toExist();
        }
        const move = 'Move: 420 of 600, 70%';
        yield* play.fire(mark('Daily activity rings', move), 'pointerenter', mouse);
        yield* play.expect(inTip('420 / 600')).toExist();
        yield* play.expect(inTip('70%')).toExist();
        yield* play.expect(Locator.text('Total')).toBeAbsent();
        yield* play.fire(group('Daily activity rings'), 'keydown', { key: 'ArrowRight' });
        yield* play.expect(inTip('24 / 30')).toExist();
        yield* play.click(button('Shuffle'));
        yield* play.fire(
          mark('Daily activity rings', 'Stand: 11 of 12, 92%'),
          'pointerenter',
          mouse,
        );
        yield* play.expect(inTip('92%')).toExist();
        yield* play.fire(group('Daily activity rings'), 'pointerleave', mouse);
        yield* play.expect(Locator.text('203')).toExist();
        expect(play.root.all(tooltip)).toHaveLength(0);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web charts-sankey lights the flows of a node or a link and fades the rest', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples('charts-sankey'), {});
        const chart = 'Visitor flow from sources to outcomes';
        yield* play.expect(tooltip).toBeAbsent();
        yield* play.fire(mark(chart, 'Home: 7,500'), 'pointerenter', mouse);
        yield* play.expect(inTip('Inflow')).toExist();
        yield* play.expect(inTip('Outflow')).toExist();
        yield* play.fire(mark(chart, 'Organic to Home: 4,200'), 'focus');
        yield* play.expect(inTip('Organic → Home')).toExist();
        yield* play.expect(inTip('4,200')).toExist();
        yield* play.expect(inTip('62%')).toExist();
        yield* play.fire(group(chart), 'keydown', { key: 'Escape' });
        yield* play.expect(tooltip).toBeAbsent();
        yield* play.click(button('Shuffle'));
        yield* play.click(mark(chart, 'Organic to Home: 2,520'));
        yield* play.expect(inTip('2,520')).toExist();
        expect(play.root.all(tooltip)).toHaveLength(1);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web charts-sunburst drills into an arc, zooms out from the trail and the center', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples('charts-sunburst'), {});
        const chart = 'Revenue breakdown';
        yield* play.expect(Locator.text('Hover a segment')).toExist();
        yield* play.fire(mark(chart, 'Products: 130, 63% of Revenue'), 'pointerenter', mouse);
        yield* play.expect(inTip('130')).toExist();
        yield* play.expect(inTip('63%')).toExist();
        yield* play.click(mark(chart, 'Products: 130, 63% of Revenue'));
        yield* play.expect(button('Products')).toHaveAttribute('disabled');
        yield* play.expect(mark(chart, 'Hardware: 70, 54% of Products')).toExist();
        yield* play.expect(mark(chart, 'Products: 130, 63% of Revenue')).toBeAbsent();
        yield* play.click(mark(chart, 'Hardware: 70, 54% of Products'));
        yield* play.expect(mark(chart, 'Phones: 40, 57% of Hardware')).toExist();
        yield* play.click(Locator.inside(group(chart), button('Zoom out to Products')));
        yield* play.expect(mark(chart, 'Software: 60, 46% of Products')).toExist();
        yield* play.click(button('Revenue'));
        yield* play.expect(mark(chart, 'Services: 45, 22% of Revenue')).toExist();
        yield* play.click(button('Shuffle'));
        yield* play.expect(mark(chart, 'Products: 135, 63% of Revenue')).toExist();
        expect(play.root.all(tooltip)).toHaveLength(0);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('web charts-choropleth inspects a region, swaps data and resets the zoom', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(Samples('charts-choropleth'), {});
        const chart = 'Regional values';
        yield* play.fire(regionMark(chart, 'Europe: 340'), 'pointerenter', mouse);
        yield* play.expect(inTip('Europe')).toExist();
        yield* play.expect(inTip('340')).toExist();
        yield* play.click(regionMark(chart, 'Europe: 340'));
        yield* play
          .expect(regionMark(chart, 'Europe: 340'))
          .toHaveAttribute('aria-pressed', 'true');
        yield* play.click(button('Reset zoom'));
        yield* play
          .expect(regionMark(chart, 'Europe: 340'))
          .toHaveAttribute('aria-pressed', 'false');
        yield* play.click(button('Next data'));
        yield* play.expect(regionMark(chart, 'Europe: 380')).toExist();
        yield* play.fire(group(chart), 'keydown', { key: 'ArrowRight' });
        yield* play.expect(inTip('Value')).toExist();
        yield* play.expect(Locator.text('0–89')).toExist();
        expect(play.root.all(tooltip)).toHaveLength(1);
      }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer()))),
    ),
  );
});

test('the specialty scenes hold their geometry, hits and keyboard steps', () => {
  const radar = advancedRadarScene();
  const inside = radar.hit(radar.cx, radar.cy);
  expect(inside).toBeGreaterThanOrEqual(0);
  expect(radar.hit(2, 2)).toBe(-1);
  expect(radar.series.every((item) => item.points.length === 5)).toBe(true);
  expect(radar.tooltip(inside)?.rows).toHaveLength(5);

  const ring = ringChartScene();
  const outer = ring.rings[0];
  expect(outer?.percent).toBe(70);
  expect(ring.hit(ring.cx + (outer?.radius ?? 0), ring.cy)).toBe(0);
  expect(ring.hit(ring.cx, ring.cy)).toBe(-1);
  expect(ringChartScene({ data: [{ label: 'x', value: 0, maxValue: 10 }] }).rings[0]?.path).toBe(
    '',
  );

  const sankey = sankeyChartScene();
  expect(sankey.nodes.map((node) => node.column)).toEqual([0, 0, 0, 0, 1, 1, 1, 2, 2]);
  for (const node of sankey.nodes) {
    const used = sankey.ribbons
      .filter((ribbon) => ribbon.source === node.index)
      .reduce((sum, ribbon) => sum + ribbon.thickness, 0);
    expect(used).toBeLessThanOrEqual(node.height + 0.5);
  }
  const home = sankey.nodes[4];
  expect(sankey.hit((home?.x ?? 0) + 2, (home?.y ?? 0) + 2)).toEqual({ kind: 'node', index: 4 });
  expect(sankey.step('ArrowRight')).toEqual({ kind: 'node', index: 0 });
  expect(sankey.step('x')).toBe(false);
  const lit = sankeyChartScene({ highlight: { kind: 'node', index: 4 } });
  expect([0, 1, 3, 7, 8].every((index) => lit.lit({ kind: 'node', index }))).toBe(true);
  expect(lit.lit({ kind: 'node', index: 2 })).toBe(false);

  const burst = sunburstScene();
  const first = burst.arcs.filter((arc) => arc.rel === 1);
  expect(first.reduce((sum, arc) => sum + (arc.end - arc.start), 0)).toBeCloseTo(Math.PI * 2, 6);
  expect(sunburstScene({ focusId: 'Revenue/Products' }).arcs[0]?.name).toBe('Hardware');
  expect(sunburstScene({ focusId: 'nowhere' }).focusId).toBe('Revenue');
  const arc = burst.arcs[0];
  expect(burst.hit(arc?.centroid.x ?? 0, arc?.centroid.y ?? 0)).toEqual({ kind: 'arc', index: 0 });
  expect(burst.hit(burst.cx, burst.cy)).toEqual({ kind: 'center' });

  const map = choroplethScene();
  expect(map.view).toEqual({ x: 0, y: 0, width: map.width, height: map.height });
  const zoomed = choroplethScene({ selectedId: 'eu' }).view;
  expect(zoomed.width).toBeLessThan(map.width);
  const europe = map.regions.find((region) => region.id === 'eu');
  expect(europe?.points.length).toBeGreaterThan(3);
  expect(map.regions.find((region) => region.id === 'na')?.color).toBe(
    ChoroplethChartOptions.choroplethColors.at(-1),
  );

  expect(SpecialtyChartShared.stepIndex(null, 'ArrowLeft', 3)).toBe(2);
  expect(SpecialtyChartShared.stepIndex(2, 'ArrowRight', 3)).toBe(0);
  expect(SpecialtyChartShared.stepIndex(1, 'Escape', 3)).toBeNull();
  expect(SpecialtyChartShared.stepIndex(1, 'constructor', 3)).toBe(false);
});

// A role read takes the dark palette value, as the page shows it.
const role = (color: string) =>
  Reflect.get(
    NativeTokens.nativeTokens.dark,
    color
      .replace(/^var\(--(.+)\)$/u, '$1')
      .replaceAll(/-([a-z\d])/gu, (_, c: string) => c.toUpperCase()),
  ) ?? color;

test('the specialty colors meet WCAG AA against the dark page', () => {
  const page = NativeTokens.nativeTokens.dark.bg;
  for (const color of [
    ...SpecialtyChartShared.specialtyPalette,
    ...ChoroplethChartOptions.choroplethColors,
  ].map((c) => String(role(c)))) {
    // Graphics need 3:1 against the page.
    expect(wcagContrast(color, page)).toBeGreaterThanOrEqual(3);
  }
  const burst = sunburstScene({ focusId: 'Revenue' });
  for (const arc of burst.arcs) {
    // Text on an arc needs 4.5:1 against the arc.
    expect(wcagContrast(arc.textColor, arc.color)).toBeGreaterThanOrEqual(4.5);
  }
  expect(SpecialtyChartShared.readableOn(NativeTokens.nativeTokens.dark.accent)).toBe('#ffffff');
  expect(SpecialtyChartShared.readableOn('#f2994a')).toBe('#08090a');
  // Labels, ticks and tooltip text read in the muted foreground over the page.
  expect(wcagContrast('#9b9eab', page)).toBeGreaterThanOrEqual(4.5);
});
