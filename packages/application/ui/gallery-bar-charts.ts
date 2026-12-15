import * as Charts from '@repo/design-system/fixtures/charts';
import { dailyTraffic } from '@repo/design-system/fixtures/daily-traffic';
import type { BarChartOptions, ChartSeries } from '@repo/design-system/ui/cartesian-chart-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** The gallery pages of BarChart: one per way to set it up, and one of its states. */
export const barChartNames = [
  'chart-bar',
  'chart-bar-active',
  'chart-bar-horizontal',
  'chart-bar-interactive',
  'chart-bar-label',
  'chart-bar-label-custom',
  'chart-bar-mixed',
  'chart-bar-multiple',
  'chart-bar-negative',
  'chart-bar-stacked',
  'chart-bar-states',
] as const;
/** The gallery pages of BarChart's tooltip settings. */
export const tooltipChartNames = [
  'chart-tooltip-default',
  'chart-tooltip-advanced',
  'chart-tooltip-formatter',
  'chart-tooltip-icons',
  'chart-tooltip-indicator-line',
  'chart-tooltip-indicator-none',
  'chart-tooltip-label-custom',
  'chart-tooltip-label-formatter',
  'chart-tooltip-label-none',
] as const;
type BarExample = Omit<BarChartOptions<never>, 'key'>;
type BarExampleName = Exclude<(typeof barChartNames)[number], 'chart-bar-states'>;

const desktop: ChartSeries = { key: 'desktop', label: 'Desktop', token: 'data-1' };
const mobile: ChartSeries = { key: 'mobile', label: 'Mobile', token: 'data-2' };
const visitors: ChartSeries = { key: 'visitors', label: 'Visitors', token: 'data-1' };
const short = (month: string) => month.slice(0, 3);
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

const months = {
  description: 'January - June 2024',
  data: Charts.monthlyVisitors,
  xKey: 'month',
  formatTick: short,
  footer: {
    trend: 'Trending up by 5.2% this month',
    trendDirection: 'up',
    note: 'Showing total visitors for the last 6 months',
  },
  emptyMessage: 'No visitors in these months',
} satisfies Partial<BarExample>;
const browsers = {
  ...months,
  data: Charts.browserVisitors,
  xKey: 'browser',
  formatTick: (browser: string) => browser,
  series: [visitors],
  colorKey: 'token',
} satisfies Partial<BarExample>;

const barExamples: globalThis.Record<BarExampleName, BarExample> = {
  'chart-bar': { ...months, title: 'Bar Chart', series: [desktop] },
  'chart-bar-active': { ...browsers, title: 'Bar Chart - Active', selectedIndex: 2 },
  'chart-bar-horizontal': {
    ...months,
    title: 'Bar Chart - Horizontal',
    series: [desktop],
    orientation: 'horizontal',
  },
  'chart-bar-interactive': {
    title: 'Bar Chart - Interactive',
    description: 'Showing total visitors for the last 3 months',
    data: dailyTraffic,
    xKey: 'date',
    series: [desktop, mobile],
    formatCategory: (date) => day.format(new Date(date)),
    height: 250,
    grid: false,
    emptyMessage: 'No visitors in the last 3 months',
  },
  'chart-bar-label': {
    ...months,
    title: 'Bar Chart - Label',
    series: [desktop],
    valueLabels: true,
  },
  'chart-bar-label-custom': {
    ...months,
    title: 'Bar Chart - Custom Label',
    series: [{ ...desktop, token: 'data-2' }],
    orientation: 'horizontal',
    valueLabels: true,
    tooltip: { indicator: 'line' },
  },
  'chart-bar-mixed': { ...browsers, title: 'Bar Chart - Mixed', orientation: 'horizontal' },
  'chart-bar-multiple': {
    ...months,
    title: 'Bar Chart - Multiple',
    series: [desktop, mobile],
    tooltip: { indicator: 'dashed' },
  },
  'chart-bar-negative': {
    ...months,
    title: 'Bar Chart - Negative',
    series: [{ key: 'change', label: 'Change', token: 'data-1' }],
    negativeToken: 'data-3',
    tooltip: { indicator: 'none' },
  },
  'chart-bar-stacked': {
    ...months,
    title: 'Bar Chart - Stacked + Legend',
    series: [desktop, mobile],
    variant: 'stacked',
    legend: true,
  },
};

/** The states page's caller: Retry answers the error with the data, and the empty chart's action widens the range. */
const BarStatesMessage = UiSchema.TaggedEnum({ Retried: {}, Widened: {} });
export const barStatesSpec = {
  name: 'GalleryBarStates',
  model: Schema.Struct({ retried: Schema.Boolean, widened: Schema.Boolean }),
  message: BarStatesMessage,
} as const;

/** The three states a caller drives through `status` and `data`. */
export const barStateExamples = (model: typeof barStatesSpec.model.Type) => [
  {
    ...months,
    key: 'loading',
    title: 'Visitors - Loading',
    series: [desktop],
    status: 'loading' as const,
  },
  {
    ...months,
    key: 'error',
    title: 'Visitors - Error',
    series: [desktop],
    status: model.retried ? ('ready' as const) : ('error' as const),
    errorMessage: 'The visitor counts did not load. Try again.',
    onRetry: BarStatesMessage.Retried(),
  },
  {
    ...months,
    key: 'empty',
    title: 'Visitors - Empty',
    series: [desktop],
    data: model.widened ? months.data : [],
    emptyAction: { label: 'Show all months', onPress: BarStatesMessage.Widened() },
  },
];

const activities = {
  data: Charts.activityMinutes,
  xKey: 'date',
  series: [
    { key: 'running', label: 'Running', token: 'data-1' },
    { key: 'swimming', label: 'Swimming', token: 'data-2' },
  ],
  variant: 'stacked',
  grid: false,
  formatTick: (date: string) => weekday.format(new Date(date)),
  emptyMessage: 'No activity this week',
} satisfies Partial<BarExample>;
const tooltipExample = (title: string, description: string, extra: Partial<BarExample> = {}) => ({
  ...activities,
  title,
  description,
  ...extra,
});

export const tooltipExamples: globalThis.Record<(typeof tooltipChartNames)[number], BarExample> = {
  'chart-tooltip-default': tooltipExample('Tooltip - Default', 'The hovered day and each value.'),
  'chart-tooltip-advanced': tooltipExample('Tooltip - Advanced', 'Values without a heading.', {
    tooltip: { heading: false },
  }),
  'chart-tooltip-formatter': tooltipExample('Tooltip - Formatter', 'Values with their unit.', {
    tooltip: { heading: false },
    formatValue: (minutes) => `${minutes} min`,
  }),
  'chart-tooltip-icons': tooltipExample('Tooltip - Icons', 'Values beside their markers.', {
    tooltip: { heading: false },
  }),
  'chart-tooltip-indicator-line': tooltipExample('Tooltip - Line Indicator', 'A line marker.', {
    tooltip: { indicator: 'line' },
  }),
  'chart-tooltip-indicator-none': tooltipExample('Tooltip - No Indicator', 'No marker.', {
    tooltip: { indicator: 'none' },
  }),
  'chart-tooltip-label-custom': tooltipExample('Tooltip - Custom label', 'A fixed heading.', {
    tooltip: { heading: 'Activities', indicator: 'line' },
  }),
  'chart-tooltip-label-formatter': tooltipExample(
    'Tooltip - Label Formatter',
    'The day as a full date.',
    {
      formatCategory: (date) => longDate.format(new Date(date)),
      formatTick: (date) => weekday.format(new Date(date)),
    },
  ),
  'chart-tooltip-label-none': tooltipExample('Tooltip - No Label', 'No heading and no marker.', {
    tooltip: { heading: false, indicator: 'none' },
  }),
};

/** The interactive page's state: the chosen series and the hovered day, as a caller keeps them. */
const BarPickerMessage = UiSchema.TaggedEnum({
  Picked: { key: Schema.String },
  Hovered: { index: Schema.NullOr(Schema.Int) },
});
export const barPickerSpec = {
  name: 'GalleryBarPicker',
  model: Schema.Struct({ series: Schema.String, hovered: Schema.NullOr(Schema.Int) }),
  message: BarPickerMessage,
} as const;
/** The interactive example, bound to the picker's model. */
export const pickedBarExample = (model: typeof barPickerSpec.model.Type) => ({
  ...barExamples['chart-bar-interactive'],
  key: 'chart-bar-interactive',
  activeSeries: model.series,
  onActiveSeriesChange: (key: string) => BarPickerMessage.Picked({ key }),
  hoveredIndex: model.hovered,
  onHoverChange: (index: number | null) => BarPickerMessage.Hovered({ index }),
});

/**
 * Every BarChart page with one example, drawn by the host. The host adds the
 * interactive page, which keeps state, and the page of the three states.
 */
export function barPages<T>(chart: (key: string, example: BarExample) => T) {
  return {
    'chart-bar': () => chart('chart-bar', barExamples['chart-bar']),
    'chart-bar-active': () => chart('chart-bar-active', barExamples['chart-bar-active']),
    'chart-bar-horizontal': () =>
      chart('chart-bar-horizontal', barExamples['chart-bar-horizontal']),
    'chart-bar-label': () => chart('chart-bar-label', barExamples['chart-bar-label']),
    'chart-bar-label-custom': () =>
      chart('chart-bar-label-custom', barExamples['chart-bar-label-custom']),
    'chart-bar-mixed': () => chart('chart-bar-mixed', barExamples['chart-bar-mixed']),
    'chart-bar-multiple': () => chart('chart-bar-multiple', barExamples['chart-bar-multiple']),
    'chart-bar-negative': () => chart('chart-bar-negative', barExamples['chart-bar-negative']),
    'chart-bar-stacked': () => chart('chart-bar-stacked', barExamples['chart-bar-stacked']),
    'chart-tooltip-default': () =>
      chart('chart-tooltip-default', tooltipExamples['chart-tooltip-default']),
    'chart-tooltip-advanced': () =>
      chart('chart-tooltip-advanced', tooltipExamples['chart-tooltip-advanced']),
    'chart-tooltip-formatter': () =>
      chart('chart-tooltip-formatter', tooltipExamples['chart-tooltip-formatter']),
    'chart-tooltip-icons': () =>
      chart('chart-tooltip-icons', tooltipExamples['chart-tooltip-icons']),
    'chart-tooltip-indicator-line': () =>
      chart('chart-tooltip-indicator-line', tooltipExamples['chart-tooltip-indicator-line']),
    'chart-tooltip-indicator-none': () =>
      chart('chart-tooltip-indicator-none', tooltipExamples['chart-tooltip-indicator-none']),
    'chart-tooltip-label-custom': () =>
      chart('chart-tooltip-label-custom', tooltipExamples['chart-tooltip-label-custom']),
    'chart-tooltip-label-formatter': () =>
      chart('chart-tooltip-label-formatter', tooltipExamples['chart-tooltip-label-formatter']),
    'chart-tooltip-label-none': () =>
      chart('chart-tooltip-label-none', tooltipExamples['chart-tooltip-label-none']),
  };
}
