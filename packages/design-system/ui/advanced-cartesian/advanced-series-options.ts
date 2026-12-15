import type {
  AdvancedSeries,
  AdvancedSeriesLegendItem,
} from '@repo/design-system/ui/advanced-series-options';

export const advancedSeriesNames = ['charts-line', 'charts-area'] as const;
export type AdvancedSeriesName = (typeof advancedSeriesNames)[number];

/** One gallery demo: the chart's data and series, and the legend under it. */
export type AdvancedSeriesDemo = {
  readonly kind: 'line' | 'area';
  /** What the chart shows, for assistive technology. */
  readonly title: string;
  readonly data: ReadonlyArray<Readonly<globalThis.Record<string, unknown>>>;
  readonly series: ReadonlyArray<AdvancedSeries>;
  readonly legend: ReadonlyArray<AdvancedSeriesLegendItem>;
};

const primary = '#5e6ad2';
const secondary = '#4851ad';
const days = globalThis.Array.from({ length: 24 }, (_, i) => i);
const wave = (i: number) => Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14);

export const advancedSeriesDemos: Readonly<
  globalThis.Record<AdvancedSeriesName, AdvancedSeriesDemo>
> = {
  'charts-line': {
    kind: 'line',
    title: 'Revenue and cost by day',
    data: days.map((i) => ({
      date: new Date(2025, 0, 1 + i),
      revenue: wave(i),
      cost: Math.round(520 + Math.cos(i * 0.5) * 140 + i * 8),
    })),
    series: [
      { key: 'revenue', color: primary },
      { key: 'cost', color: secondary },
    ],
    legend: [
      { label: 'Revenue', value: 1240, color: primary },
      { label: 'Cost', value: 760, color: secondary },
    ],
  },
  'charts-area': {
    kind: 'area',
    title: 'Visitors and signups by day',
    data: days.map((i) => ({
      date: new Date(2025, 0, 1 + i),
      visitors: wave(i),
      signups: Math.round(420 + Math.cos(i * 0.5) * 120 + i * 9),
    })),
    series: [
      { key: 'visitors', color: primary },
      { key: 'signups', color: secondary },
    ],
    legend: [
      { label: 'Visitors', value: 1240, color: primary },
      { label: 'Signups', value: 640, color: secondary },
    ],
  },
};
