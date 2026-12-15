import * as ChartPalette from '@repo/design-system/ui/chart-palette';
import type { RadialChartName } from '@repo/design-system/ui/radial-chart';

type RadialRow = {
  readonly key: string;
  readonly label: string;
  readonly color: string;
  readonly values: Readonly<globalThis.Record<string, number>>;
};
type RadialSeries = {
  readonly key: string;
  readonly label: string;
  /** Bars take their row's color unless the series paints them. */
  readonly color?: string;
};

/** How one source demo lays out and frames its radial bar chart. */
export type RadialVariant = {
  readonly title: string;
  readonly startAngle: number;
  readonly endAngle: number;
  readonly innerRadius: number;
  readonly outerRadius: number;
  readonly rows: ReadonlyArray<RadialRow>;
  readonly series: ReadonlyArray<RadialSeries>;
  /** The series pile onto one bar per row instead of drawing their own. */
  readonly stacked: boolean;
  /** A track under each bar that spans the chart's angles. */
  readonly background: boolean;
  /** The bars' corner radius, which `recharts` limits to half the bar's thickness. */
  readonly cornerRadius: number;
  /** A radius axis is part of the chart, which adds one slot to the radius scale. */
  readonly axis: boolean;
  /** Spokes at the angle ticks and a ring at every bar, or nothing. */
  readonly grid: 'none' | 'rings';
  /** Plain discs at these radii: the first in the track color, the last in the page color. */
  readonly discs: ReadonlyArray<number>;
  /** Each row's name written along the start of its bar. */
  readonly labels: boolean;
  /** The total in the middle, in the large or the medium size. */
  readonly center?: 'large' | 'medium';
  /** The tooltip card: with the bar's index as its heading or not, and naming rows or series. */
  readonly tooltip?: { readonly heading: boolean; readonly names: 'row' | 'series' };
  readonly trendIcon: boolean;
  /** The plot is centered in the content box, as the stacked source does. */
  readonly centered: boolean;
};

const browsers = [
  { key: 'chrome', label: 'Chrome', value: 275 },
  { key: 'safari', label: 'Safari', value: 200 },
  { key: 'firefox', label: 'Firefox', value: 187 },
  { key: 'edge', label: 'Edge', value: 173 },
  { key: 'other', label: 'Other', value: 90 },
] as const;
const browserRows: ReadonlyArray<RadialRow> = browsers.map(({ key, label, value }, index) => ({
  key,
  label,
  color: ChartPalette.palette[index] ?? ChartPalette.palette[0],
  values: { visitors: value },
}));
const visitors: ReadonlyArray<RadialSeries> = [{ key: 'visitors', label: 'Visitors' }];
const single = (key: string, label: string, value: number, color: string): RadialRow => ({
  key,
  label,
  color,
  values: { visitors: value },
});

const base: Omit<RadialVariant, 'title' | 'rows' | 'series'> = {
  startAngle: 0,
  endAngle: 360,
  innerRadius: 30,
  outerRadius: 110,
  stacked: false,
  background: false,
  cornerRadius: 0,
  axis: false,
  grid: 'none',
  discs: [],
  labels: false,
  trendIcon: true,
  centered: false,
};
const named = { heading: false, names: 'row' } as const;

export const variants: globalThis.Record<RadialChartName, RadialVariant> = {
  'chart-radial': {
    ...base,
    title: 'Radial Chart',
    rows: browserRows,
    series: visitors,
    background: true,
    tooltip: { heading: true, names: 'series' },
    trendIcon: false,
  },
  'chart-radial-grid': {
    ...base,
    title: 'Radial Chart - Grid',
    outerRadius: 100,
    rows: browserRows,
    series: visitors,
    grid: 'rings',
    tooltip: named,
  },
  'chart-radial-label': {
    ...base,
    title: 'Radial Chart - Label',
    startAngle: -90,
    endAngle: 380,
    rows: browserRows,
    series: visitors,
    background: true,
    labels: true,
    tooltip: named,
  },
  'chart-radial-shape': {
    ...base,
    title: 'Radial Chart - Shape',
    startAngle: 0,
    endAngle: 100,
    innerRadius: 65,
    outerRadius: 95,
    axis: true,
    rows: [single('safari', 'Safari', 1260, ChartPalette.palette[1])],
    series: visitors,
    background: true,
    discs: [86, 74],
    center: 'large',
  },
  'chart-radial-simple': {
    ...base,
    title: 'Radial Chart',
    rows: browserRows,
    series: visitors,
    background: true,
    tooltip: named,
  },
  'chart-radial-stacked': {
    ...base,
    title: 'Radial Chart - Stacked',
    endAngle: 180,
    innerRadius: 80,
    axis: true,
    rows: [
      {
        key: 'january',
        label: 'January',
        color: ChartPalette.palette[0],
        values: { desktop: 1260, mobile: 570 },
      },
    ],
    series: [
      { key: 'mobile', label: 'Mobile', color: ChartPalette.palette[1] },
      { key: 'desktop', label: 'Desktop', color: ChartPalette.palette[0] },
    ],
    stacked: true,
    cornerRadius: 5,
    center: 'medium',
    tooltip: { heading: false, names: 'series' },
    centered: true,
  },
  'chart-radial-text': {
    ...base,
    title: 'Radial Chart - Text',
    endAngle: 250,
    innerRadius: 80,
    outerRadius: 90,
    axis: true,
    rows: [single('safari', 'Safari', 200, ChartPalette.palette[1])],
    series: visitors,
    background: true,
    cornerRadius: 10,
    discs: [90, 80],
    center: 'large',
  },
};
