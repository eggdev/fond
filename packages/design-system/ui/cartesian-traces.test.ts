import { describe, expect, test } from 'bun:test';

import type {
  AreaChartOptions,
  LineChartOptions,
} from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianState from '@repo/design-system/ui/cartesian-state';
import * as CartesianTraces from '@repo/design-system/ui/cartesian-traces';
import { chartFrame } from '@repo/design-system/ui/chart-frame';

const months = [
  { month: 'Jan', desktop: 186, mobile: 80 },
  { month: 'Feb', desktop: 305, mobile: 200 },
  { month: 'Mar', desktop: 237, mobile: 120 },
];
const base: LineChartOptions<string> & AreaChartOptions<string> = {
  key: 'visits',
  title: 'Visits',
  data: months,
  xKey: 'month',
  series: [
    { key: 'desktop', label: 'Desktop', token: 'data-1' },
    { key: 'mobile', label: 'Mobile', token: 'data-2' },
  ],
  emptyMessage: 'No visits',
};
const model = {
  width: 624,
  height: 340,
  x: 0,
  y: 0,
  widths: {},
  elapsed: CartesianState.TRACE_DRAW_MS,
  hover: -1,
  tip: { width: 0, height: 0 },
};

describe('lines', () => {
  test('points spread across the width on a round scale, one edge per series', () => {
    const props = CartesianTraces.lineChartProps(base, false);
    expect(props.hi).toBe(320);
    const s = CartesianTraces.traceScene(props, model);
    expect(s.step).toBe(300);
    expect(s.paths.map((p) => [p.key, p.token, p.fill])).toEqual([
      ['edge-0', 'data-1', false],
      ['edge-1', 'data-2', false],
    ]);
  });
  test('dots, point labels and row tokens', () => {
    const data = months.map((row, i) => ({ ...row, token: i === 0 ? 'data-5' : 'data-6' }));
    const s = CartesianTraces.traceScene(
      CartesianTraces.lineChartProps(
        {
          ...base,
          data,
          series: [{ key: 'desktop', label: 'Desktop', token: 'data-1' }],
          dots: true,
          pointLabels: 'value',
          colorKey: 'token',
        },
        false,
      ),
      model,
    );
    expect(s.dots.map((d) => d.token)).toEqual(['data-5', 'data-6', 'data-6']);
    expect(s.texts.filter((t) => t.tone === 'fg').map((t) => t.text)).toEqual([
      '186',
      '305',
      '237',
    ]);
  });
  test('a row token that is not a data role keeps the series token', () => {
    const data = months.map((row, i) => ({ ...row, token: i === 0 ? 'red' : 'data-6' }));
    const s = CartesianTraces.traceScene(
      CartesianTraces.lineChartProps(
        {
          ...base,
          data,
          series: [{ key: 'desktop', label: 'Desktop', token: 'data-1' }],
          dots: true,
          colorKey: 'token',
        },
        false,
      ),
      model,
    );
    expect(s.dots.map((d) => d.token)).toEqual(['data-1', 'data-6', 'data-6']);
  });
  test('a missing value breaks the line and draws no dot', () => {
    const data = [months[0] ?? {}, { month: 'Feb' }, months[2] ?? {}];
    const s = CartesianTraces.traceScene(
      CartesianTraces.lineChartProps({ ...base, data, dots: true }, false),
      model,
    );
    expect(s.dots.filter((d) => !d.active)).toHaveLength(4);
    expect(s.paths[0]?.d.match(/M/gu)).toHaveLength(2);
  });
  test('the draw-in waits for the end before the marks, unless motion is reduced', () => {
    const start = { ...model, elapsed: 0 };
    expect(
      CartesianTraces.traceScene(
        CartesianTraces.lineChartProps({ ...base, dots: true }, false),
        start,
      ).dots,
    ).toHaveLength(0);
    expect(
      CartesianTraces.traceScene(
        CartesianTraces.lineChartProps({ ...base, dots: true }, true),
        start,
      ).progress,
    ).toBe(1);
  });
});

test('the end ticks move in to fit instead of dropping', () => {
  const s = CartesianTraces.traceScene(CartesianTraces.lineChartProps(base, false), model);
  expect(s.texts.map((t) => t.text)).toEqual(['Jan', 'Feb', 'Mar']);
  expect(s.texts[0]?.x).toBeGreaterThanOrEqual(('Jan'.length * 6.8) / 2);
});

describe('areas', () => {
  test('stacked series sit on the series below, with a fill and an edge each', () => {
    const props = CartesianTraces.areaChartProps(base, false);
    expect(props.hi).toBe(600);
    const s = CartesianTraces.traceScene(props, model);
    expect(s.paths.map((p) => p.key)).toEqual(['fill-0', 'edge-0', 'fill-1', 'edge-1']);
  });
  test('an expanded chart fills the height with shares and prints percents', () => {
    const props = CartesianTraces.areaChartProps(
      { ...base, variant: 'expanded', valueAxis: true, locale: 'en-US' },
      false,
    );
    expect([props.lo, props.hi]).toEqual([0, 1]);
    expect(props.valueTicks).toEqual(['0%', '25%', '50%', '75%', '100%']);
  });
});

describe('hover', () => {
  test('a point takes the nearest category, the keys step and stop at the ends', () => {
    const props = CartesianTraces.lineChartProps(base, false);
    expect(CartesianTraces.locateTrace(props, model, 12 + 290, 100)).toBe(1);
    expect(CartesianTraces.locateTrace(props, model, 12, 400)).toBe(-1);
    const s = CartesianTraces.traceScene(props, model);
    expect(CartesianTraces.stepTrace(s, 3, 1).index).toBe(0);
    expect(CartesianTraces.stepTrace({ ...s, hover: 2 }, 3, 1).index).toBe(2);
  });
  test('the caller controls the hover, which shows a guide and an active dot per series', () => {
    const s = CartesianTraces.traceScene(
      CartesianTraces.lineChartProps({ ...base, hoveredIndex: 1 }, false),
      model,
    );
    expect(s.cursor?.x).toBe(12 + 300);
    expect(s.dots.filter((d) => d.active)).toHaveLength(2);
  });
});

test('range chips name the caller choice', () => {
  const frame = chartFrame({
    ...base,
    ranges: [
      { value: '7', label: 'Last 7 days' },
      { value: '30', label: 'Last 30 days' },
    ],
    range: '30',
    onRangeChange: (value: string) => value,
  });
  expect(frame.ranges.map((r) => [r.label, r.active, r.onPress])).toEqual([
    ['Last 7 days', false, '7'],
    ['Last 30 days', true, '30'],
  ]);
});
