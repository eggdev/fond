import * as Charts from '@repo/design-system/fixtures/charts';
import { dailyTraffic } from '@repo/design-system/fixtures/daily-traffic';
import type {
  AreaChartOptions,
  ChartSeries,
  LineChartOptions,
} from '@repo/design-system/ui/cartesian-chart-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** The gallery pages of LineChart. */
export const lineChartNames = [
  'chart-line',
  'chart-line-dots',
  'chart-line-dots-colors',
  'chart-line-dots-custom',
  'chart-line-interactive',
  'chart-line-label',
  'chart-line-label-custom',
  'chart-line-linear',
  'chart-line-multiple',
  'chart-line-step',
] as const;
/** The gallery pages of AreaChart. */
export const areaChartNames = [
  'chart-area',
  'chart-area-axes',
  'chart-area-gradient',
  'chart-area-icons',
  'chart-area-interactive',
  'chart-area-legend',
  'chart-area-linear',
  'chart-area-stacked',
  'chart-area-stacked-expand',
  'chart-area-step',
] as const;
type LineExample = Omit<LineChartOptions<never>, 'key'>;
type AreaExample = Omit<AreaChartOptions<never>, 'key'>;

const desktop: ChartSeries = { key: 'desktop', label: 'Desktop', token: 'data-1' };
const mobile: ChartSeries = { key: 'mobile', label: 'Mobile', token: 'data-2' };
const other: ChartSeries = { key: 'other', label: 'Other', token: 'data-3' };
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const months = {
  description: 'January - June 2024',
  data: Charts.monthlyVisitors,
  xKey: 'month',
  formatTick: (month: string) => month.slice(0, 3),
  footer: {
    trend: 'Trending up by 5.2% this month',
    trendDirection: 'up',
    note: 'Showing total visitors for the last 6 months',
  },
  emptyMessage: 'No visitors in these months',
} satisfies Partial<LineExample>;
const browsers = {
  ...months,
  data: Charts.browserVisitors,
  xKey: 'browser',
  formatTick: (browser: string) => browser,
  series: [{ key: 'visitors', label: 'Visitors', token: 'data-1' }],
} satisfies Partial<LineExample>;
const daily = {
  description: 'Showing total visitors for the last 3 months',
  xKey: 'date',
  formatCategory: (date: string) => day.format(new Date(date)),
  height: 250,
  emptyMessage: 'No visitors in this period',
} satisfies Partial<LineExample>;

const lines: globalThis.Record<
  Exclude<(typeof lineChartNames)[number], 'chart-line-interactive'>,
  LineExample
> = {
  'chart-line': { ...months, title: 'Line Chart', series: [desktop] },
  'chart-line-dots': { ...months, title: 'Line Chart - Dots', series: [desktop], dots: true },
  'chart-line-dots-colors': {
    ...browsers,
    title: 'Line Chart - Dots Colors',
    dots: true,
    colorKey: 'token',
  },
  'chart-line-dots-custom': {
    ...months,
    title: 'Line Chart - Custom Dots',
    series: [desktop],
    dots: true,
    curve: 'monotone',
  },
  'chart-line-label': {
    ...months,
    title: 'Line Chart - Label',
    series: [desktop],
    dots: true,
    pointLabels: 'value',
  },
  'chart-line-label-custom': {
    ...browsers,
    title: 'Line Chart - Custom Label',
    dots: true,
    pointLabels: 'category',
    categoryAxis: false,
  },
  'chart-line-linear': {
    ...months,
    title: 'Line Chart - Linear',
    series: [desktop],
    curve: 'linear',
  },
  'chart-line-multiple': {
    ...months,
    title: 'Line Chart - Multiple',
    series: [desktop, mobile],
    curve: 'monotone',
    legend: true,
  },
  'chart-line-step': { ...months, title: 'Line Chart - Step', series: [desktop], curve: 'step' },
};

const areas: globalThis.Record<
  Exclude<(typeof areaChartNames)[number], 'chart-area-interactive'>,
  AreaExample
> = {
  'chart-area': { ...months, title: 'Area Chart', series: [desktop] },
  'chart-area-axes': {
    ...months,
    title: 'Area Chart - Axes',
    series: [mobile, desktop],
    valueAxis: true,
  },
  'chart-area-gradient': {
    ...months,
    title: 'Area Chart - Gradient',
    series: [mobile, desktop],
    gradient: true,
  },
  'chart-area-icons': {
    ...months,
    title: 'Area Chart - Icons',
    series: [mobile, desktop],
    legend: true,
  },
  'chart-area-legend': {
    ...months,
    title: 'Area Chart - Legend',
    series: [mobile, desktop],
    legend: true,
  },
  'chart-area-linear': {
    ...months,
    title: 'Area Chart - Linear',
    series: [desktop],
    curve: 'linear',
  },
  'chart-area-stacked': { ...months, title: 'Area Chart - Stacked', series: [mobile, desktop] },
  'chart-area-stacked-expand': {
    ...months,
    title: 'Area Chart - Stacked Expanded',
    series: [other, mobile, desktop],
    variant: 'expanded',
    valueAxis: true,
  },
  'chart-area-step': { ...months, title: 'Area Chart - Step', series: [desktop], curve: 'step' },
};

/** The interactive pages' caller: the chosen series, the period and the hovered day. */
const TraceDemoMessage = UiSchema.TaggedEnum({
  Picked: { key: Schema.String },
  Ranged: { value: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Int) },
});
export const traceDemoSpec = {
  name: 'GalleryTraceDemo',
  model: Schema.Struct({
    series: Schema.String,
    range: Schema.String,
    hovered: Schema.NullOr(Schema.Int),
  }),
  message: TraceDemoMessage,
} as const;
type TraceDemo = typeof traceDemoSpec.model.Type;
export const traceDemoInit = (): TraceDemo => ({ series: 'desktop', range: '90', hovered: null });
const ranges = [
  { value: '90', label: 'Last 3 months' },
  { value: '30', label: 'Last 30 days' },
  { value: '7', label: 'Last 7 days' },
];
const hover = (model: TraceDemo) => ({
  hoveredIndex: model.hovered,
  onHoverChange: (index: number | null) => TraceDemoMessage.Hovered({ index }),
});

/** The line page that picks a series, bound to the caller's model. */
export const pickedLineExample = (model: TraceDemo) => ({
  ...daily,
  key: 'chart-line-interactive',
  title: 'Line Chart - Interactive',
  data: dailyTraffic,
  series: [desktop, mobile],
  curve: 'monotone' as const,
  grid: false,
  activeSeries: model.series,
  onActiveSeriesChange: (key: string) => TraceDemoMessage.Picked({ key }),
  ...hover(model),
});

/** The area page that picks a period, bound to the caller's model: it passes that period's rows. */
export const rangedAreaExample = (model: TraceDemo) => ({
  ...daily,
  key: 'chart-area-interactive',
  title: 'Area Chart - Interactive',
  data: dailyTraffic.slice(-Number(model.range)),
  series: [mobile, desktop],
  gradient: true,
  legend: true,
  ranges,
  range: model.range,
  onRangeChange: (value: string) => TraceDemoMessage.Ranged({ value }),
  ...hover(model),
});

/** Every LineChart and AreaChart page with one example; the host adds the interactive pages. */
export function tracePages<T>(
  line: (key: string, example: LineExample) => T,
  area: (key: string, example: AreaExample) => T,
) {
  return {
    'chart-line': () => line('chart-line', lines['chart-line']),
    'chart-line-dots': () => line('chart-line-dots', lines['chart-line-dots']),
    'chart-line-dots-colors': () => line('chart-line-dots-colors', lines['chart-line-dots-colors']),
    'chart-line-dots-custom': () => line('chart-line-dots-custom', lines['chart-line-dots-custom']),
    'chart-line-label': () => line('chart-line-label', lines['chart-line-label']),
    'chart-line-label-custom': () =>
      line('chart-line-label-custom', lines['chart-line-label-custom']),
    'chart-line-linear': () => line('chart-line-linear', lines['chart-line-linear']),
    'chart-line-multiple': () => line('chart-line-multiple', lines['chart-line-multiple']),
    'chart-line-step': () => line('chart-line-step', lines['chart-line-step']),
    'chart-area': () => area('chart-area', areas['chart-area']),
    'chart-area-axes': () => area('chart-area-axes', areas['chart-area-axes']),
    'chart-area-gradient': () => area('chart-area-gradient', areas['chart-area-gradient']),
    'chart-area-icons': () => area('chart-area-icons', areas['chart-area-icons']),
    'chart-area-legend': () => area('chart-area-legend', areas['chart-area-legend']),
    'chart-area-linear': () => area('chart-area-linear', areas['chart-area-linear']),
    'chart-area-stacked': () => area('chart-area-stacked', areas['chart-area-stacked']),
    'chart-area-stacked-expand': () =>
      area('chart-area-stacked-expand', areas['chart-area-stacked-expand']),
    'chart-area-step': () => area('chart-area-step', areas['chart-area-step']),
  };
}
