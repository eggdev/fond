import { describe, expect, test } from 'bun:test';

import type { BarChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianScene from '@repo/design-system/ui/cartesian-scene';
import * as CartesianState from '@repo/design-system/ui/cartesian-state';

const months = [
  { month: 'Jan', desktop: 186, mobile: 80, change: 186 },
  { month: 'Feb', desktop: 305, mobile: 200, change: -207 },
  { month: 'Mar', desktop: 237, mobile: 120, change: 214 },
];
const desktopSeries = { key: 'desktop', label: 'Desktop', token: 'data-1' } as const;
const base: BarChartOptions<string> = {
  key: 'visits',
  title: 'Visits',
  data: months,
  xKey: 'month',
  series: [desktopSeries, { key: 'mobile', label: 'Mobile', token: 'data-2' }],
  emptyMessage: 'No visits',
};
const model = {
  width: 608,
  height: 336,
  x: 0,
  y: 0,
  widths: {},
  elapsed: CartesianState.BAR_DRAW_MS,
  hover: -1,
  tip: { width: 0, height: 0 },
};
const scene = (options: Partial<BarChartOptions<string>>, at = model) =>
  CartesianScene.barScene(CartesianState.barChartProps({ ...base, ...options }, false), at);

describe('the value scale', () => {
  test('rounds the top up to a step of 5% of its order', () => {
    expect(CartesianState.niceCeiling(143)).toBe(160);
    expect(CartesianState.niceCeiling(305)).toBe(320);
    expect(CartesianState.niceCeiling(0)).toBe(0);
    expect(CartesianState.niceCeiling(0.004)).toBeCloseTo(0.004);
  });
  test('mirrors below zero, keeps an all-negative scale under it, and takes a fixed top', () => {
    expect(CartesianState.valueDomain([186, -207])).toEqual({ lo: -220, hi: 220 });
    expect(CartesianState.valueDomain([-40, -10])).toEqual({ lo: -40, hi: 0 });
    expect(CartesianState.valueDomain([10], 50)).toEqual({ lo: 0, hi: 50 });
    expect(CartesianState.valueDomain([])).toEqual({ lo: 0, hi: 1 });
  });
  test('a stacked scale reaches the tallest pile', () => {
    expect(CartesianState.barChartProps({ ...base, variant: 'stacked' }, false).hi).toBe(600);
  });
});

describe('bars', () => {
  test('grouped series share 80% of a band with a 4px gap', () => {
    const s = scene({});
    expect(s.band).toBe(200);
    const [desktop, mobile] = s.bars;
    expect(desktop?.width).toBe(78);
    expect((mobile?.x ?? 0) - (desktop?.x ?? 0)).toBe(82);
    expect(desktop?.token).toBe('data-1');
    expect(mobile?.token).toBe('data-2');
  });
  test('stacked series sit on the series before them', () => {
    const [desktop, mobile] = scene({ variant: 'stacked' }).bars;
    expect(mobile?.x).toBe(desktop?.x);
    expect((mobile?.y ?? 0) + (mobile?.height ?? 0)).toBeCloseTo(desktop?.y ?? 0);
  });
  test('a value below zero hangs from the zero line in the negative token', () => {
    const s = scene({
      series: [{ key: 'change', label: 'Change', token: 'data-1' }],
      negativeToken: 'data-3',
    });
    const feb = s.bars[1];
    expect(feb?.token).toBe('data-3');
    expect(feb?.y).toBeCloseTo(s.zero?.y1 ?? 0);
  });
  test('horizontal bars run from the category axis, with value labels after them', () => {
    const s = scene({ orientation: 'horizontal', valueLabels: true, series: [desktopSeries] });
    const jan = s.bars[0];
    expect(jan?.x).toBe(s.box.left);
    expect(s.texts.find((t) => t.text === '186')?.x).toBe((jan?.x ?? 0) + (jan?.width ?? 0) + 6);
    expect(s.texts.find((t) => t.text === 'Jan')?.anchor).toBe('end');
  });
  test('a row token colors its whole category', () => {
    const data = months.map((row, i) => ({ ...row, token: i === 1 ? 'data-5' : 'data-4' }));
    const s = scene({ data, colorKey: 'token', series: [desktopSeries] });
    expect(s.bars.map((bar) => bar.token)).toEqual(['data-4', 'data-5', 'data-4']);
  });
  test('the draw-in grows bars from zero unless motion is reduced', () => {
    const start = { ...model, elapsed: 0 };
    expect(scene({}, start).bars[0]?.height).toBe(0);
    const still = CartesianScene.barScene(CartesianState.barChartProps(base, true), start);
    expect(still.bars[0]?.height).toBeGreaterThan(0);
  });
});

const measure = (s: string) => s.length * 7;
const tick = (x: number, value: string) => ({
  text: value,
  x,
  y: 0,
  anchor: 'middle' as const,
  dy: 0,
  tone: 'fg-muted' as const,
});

const wordy = (n: number) => `${n} visits on every platform`;

describe('text and gaps', () => {
  test('a missing value draws no bar and prints nothing', () => {
    const data = [
      { month: 'Jan', desktop: 186 },
      { month: 'Feb' },
      { month: 'Mar', desktop: 'n/a' },
    ];
    const props = CartesianState.barChartProps({ ...base, data, series: [desktopSeries] }, false);
    expect(props.rows.map((r) => r.values[0])).toEqual([186, null, null]);
    expect(CartesianScene.barScene(props, model).bars).toHaveLength(1);
  });
  test('a long category name is cut to its gutter, which stays under 40% of the width', () => {
    const data = [{ month: 'A very long category name for a phone', desktop: 4 }];
    const s = scene({ data, orientation: 'horizontal', series: [desktopSeries] });
    expect(s.box.left).toBeLessThanOrEqual(model.width * 0.4 + 12);
    expect(s.texts[0]?.text.endsWith('…')).toBe(true);
    expect(CartesianScene.fitText('Short', 100, measure)).toBe('Short');
  });
  test('a value label past the right gutter is cut to fit', () => {
    const data = [{ month: 'Jan', desktop: 186 }];
    const s = scene({
      data,
      orientation: 'horizontal',
      valueLabels: true,
      series: [desktopSeries],
      formatValue: wordy,
    });
    expect(s.texts.find((t) => t.tone === 'fg')?.text.endsWith('…')).toBe(true);
  });
  test('an upright label wider than its band is left out, and a negative one gets its own line', () => {
    const narrow = scene(
      { series: [desktopSeries], valueLabels: true, formatValue: wordy },
      { ...model, width: 240 },
    );
    expect(narrow.texts.filter((t) => t.tone === 'fg')).toHaveLength(0);
    const negative = scene({
      series: [{ key: 'change', label: 'Change', token: 'data-1' }],
      valueLabels: true,
      data: [
        { month: 'Jan', change: 40 },
        { month: 'Feb', change: -40 },
      ],
    });
    const feb = negative.texts.find((t) => t.text === 'Feb');
    const label = negative.texts.find((t) => t.text === '-40');
    expect((feb?.y ?? 0) - (label?.y ?? 0)).toBeGreaterThanOrEqual(8);
  });
  test('a row token that is not a data role falls back to the series token', () => {
    const data = [{ month: 'Jan', desktop: 1, token: 'red' }];
    expect(scene({ data, colorKey: 'token', series: [desktopSeries] }).bars[0]?.token).toBe(
      'data-1',
    );
  });
  test('ticks past either edge or over the one before are dropped', () => {
    const kept = CartesianScene.spacedTicks(
      [tick(5, 'Left'), tick(50, 'Mid'), tick(60, 'Near'), tick(98, 'Edge')],
      measure,
      100,
    );
    expect(kept.map((t) => t.text)).toEqual(['Mid']);
  });
  test('the summary reads one category in the singular and no series without "of"', () => {
    const one = CartesianState.barChartProps({ ...base, data: [months[0] ?? {}] }, false);
    expect(CartesianState.chartSummary(one, 'Bar chart')).toBe(
      'Bar chart of Desktop, Mobile: 1 category, Jan.',
    );
    expect(CartesianState.chartSummary({ ...one, series: [] }, 'Bar chart')).toBe(
      'Bar chart: 1 category, Jan.',
    );
  });
});

describe('hover', () => {
  test('a point finds its category and the plot edge finds none', () => {
    const props = CartesianState.barChartProps(base, false);
    expect(CartesianScene.locateBar(props, model, 4 + 250, 100)).toBe(1);
    expect(CartesianScene.locateBar(props, model, 1, 100)).toBe(-1);
  });
  test('the keys step through the categories and stop at the ends', () => {
    const s = scene({});
    expect(CartesianScene.stepBar(s, 3, 1).index).toBe(0);
    expect(CartesianScene.stepBar({ ...s, hover: 2 }, 3, 1).index).toBe(2);
  });
  test('the caller controls the hovered category', () => {
    const s = scene({ hoveredIndex: 2 });
    expect(s.focus?.heading).toBe('Mar');
    expect(s.cursor?.x).toBe(s.box.left + 2 * s.band);
    expect(CartesianScene.barTooltip(s, { width: 140, height: 80 })?.right).toBe(true);
    expect(scene({ hoveredIndex: null }).focus).toBeUndefined();
  });
});
describe('the tooltip', () => {
  test('sits 10px past the hovered band centre and flips at the plot edges', () => {
    const at = { width: 140, height: 80 };
    const first = scene({ hoveredIndex: 0 });
    expect(CartesianScene.barTooltip(first, at)).toMatchObject({
      x: first.box.left + first.band / 2,
      right: false,
    });
    const last = scene({ hoveredIndex: 2 });
    expect(CartesianScene.barTooltip(last, at)?.right).toBe(true);
    // Once drawn, the measured box decides the flip, not the estimate.
    const measured = CartesianScene.barScene(
      CartesianState.barChartProps({ ...base, hoveredIndex: 1 }, false),
      {
        ...model,
        y: 280,
        tip: { width: 10, height: 10 },
      },
    );
    expect(CartesianScene.barTooltip(measured, at)).toMatchObject({ right: false, bottom: false });
    expect(CartesianScene.barTooltip(scene({}), at)).toBeUndefined();
  });
  test('a horizontal chart follows the pointer along the bars', () => {
    const s = CartesianScene.barScene(
      CartesianState.barChartProps({ ...base, orientation: 'horizontal', hoveredIndex: 1 }, false),
      {
        ...model,
        x: 200,
      },
    );
    expect(CartesianScene.barTooltip(s, { width: 140, height: 80 })).toMatchObject({
      x: 200,
      y: s.box.top + 1.5 * s.band,
    });
  });
});
