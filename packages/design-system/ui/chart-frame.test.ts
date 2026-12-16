import { describe, expect, test } from 'bun:test';

import type { BarChartOptions } from '@repo/design-system/ui/cartesian-chart-options';
import * as CartesianState from '@repo/design-system/ui/cartesian-state';
import { chartFrame } from '@repo/design-system/ui/chart-frame';

const months = [
  { month: 'Jan', desktop: 186, mobile: 80 },
  { month: 'Feb', desktop: 305, mobile: 200 },
  { month: 'Mar', desktop: 237, mobile: 120 },
];
const base: BarChartOptions<string> = {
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

describe('the frame', () => {
  test('loading and error win over the data, and no data is empty', () => {
    expect(chartFrame({ ...base, status: 'loading' }).state).toBe('loading');
    expect(chartFrame({ ...base, status: 'error' }).state).toBe('error');
    expect(chartFrame({ ...base, data: [] }).state).toBe('empty');
    expect(chartFrame(base).state).toBe('ready');
  });
  test('the picker totals each series and shows only the active one', () => {
    const options = { ...base, activeSeries: 'mobile', onActiveSeriesChange: (key: string) => key };
    const frame = chartFrame(options);
    expect(frame.picker.map((c) => [c.label, c.total, c.active, c.onPress])).toEqual([
      ['Desktop', '728', false, 'desktop'],
      ['Mobile', '400', true, 'mobile'],
    ]);
    expect(CartesianState.barChartProps(options, false).series).toEqual([
      { label: 'Mobile', token: 'data-2' },
    ]);
  });
  test('the table and the summary read the rows with the caller formatters', () => {
    const options = {
      ...base,
      formatValue: (n: number) => `${n} visits`,
      labels: { category: 'Month' },
    };
    const frame = chartFrame(options);
    expect(frame.table.head).toEqual(['Month', 'Desktop', 'Mobile']);
    expect(frame.table.rows[0]).toEqual(['Jan', '186 visits', '80 visits']);
    expect(
      CartesianState.chartSummary(CartesianState.barChartProps(options, false), 'Bar chart'),
    ).toBe('Bar chart of Desktop, Mobile: 3 categories, Jan to Mar.');
  });
});

describe('words', () => {
  test("the error state has a sentence even without the caller's message", () => {
    expect(chartFrame({ ...base, status: 'error' }).errorText).toBe(
      'The chart did not load. Try again in a moment.',
    );
    expect(chartFrame({ ...base, status: 'error', errorMessage: 'Offline.' }).errorText).toBe(
      'Offline.',
    );
  });
  test('a missing value leaves an empty table cell', () => {
    const data = [{ month: 'Jan', desktop: 186 }, { month: 'Feb' }];
    expect(chartFrame({ ...base, data }).table.rows[1]).toEqual(['Feb', '', '']);
  });
});
