import * as UiAdvancedLineAnnotationOptions from '@repo/design-system/ui/advanced-line-annotation-options';
import type {
  AdvancedLineAnnotationOptions,
  AdvancedLineLoadingOptions,
  AnnotationPoint,
} from '@repo/design-system/ui/advanced-line-annotation-options';
import * as AdvancedLineAnnotationScene from '@repo/design-system/ui/advanced-line-annotation-scene';

function isoDay(year: number, monthIndex: number, day: number): string {
  return new Date(Date.UTC(year, monthIndex, day)).toISOString().slice(0, 10);
}

function revenueRows(length: number, startDay = 1): ReadonlyArray<AnnotationPoint> {
  return globalThis.Array.from({ length }, (_, i) => ({
    date: isoDay(2025, 0, startDay + i),
    values: { revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14) },
  }));
}

function revenueCostRows(length: number): ReadonlyArray<AnnotationPoint> {
  return globalThis.Array.from({ length }, (_, i) => ({
    date: isoDay(2025, 0, 1 + i),
    values: {
      revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14),
      cost: Math.round(520 + Math.cos(i * 0.5) * 140 + i * 8),
    },
  }));
}

const fmtRange = (d: Date) => d.toISOString().slice(0, 16);

const dateRangesAllData = revenueRows(21, 6);
export const dateRangePresets = [
  { id: '7d', label: '7D', days: 7 },
  { id: '14d', label: '14D', days: 14 },
  { id: 'all', label: '21D', days: 21 },
] as const;

export const dateRangeCalendarSummary = AdvancedLineAnnotationScene.computeWeekendRanges(
  new Date(Date.UTC(2025, 0, 6)),
  new Date(Date.UTC(2025, 0, 26)),
).map((r) => `calendar ${fmtRange(r.start)} to ${fmtRange(r.end)}`);

export const dateRangeCenteredSummary = AdvancedLineAnnotationScene.computeWeekendRanges(
  new Date(Date.UTC(2025, 0, 6)),
  new Date(Date.UTC(2025, 0, 26)),
  { align: 'centered', weekendDays: [5, 6] },
).map((r) => `centered ${fmtRange(r.start)} to ${fmtRange(r.end)}`);

export function dateRangesDemoChart(days: number): AdvancedLineAnnotationOptions {
  return {
    title: 'Revenue by date range',
    aspectRatio: '3 / 1',
    data: dateRangesAllData.slice(-days),
    series: [
      {
        key: 'revenue',
        label: 'Revenue',
        color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
      },
    ],
    showGrid: true,
    showYAxis: true,
    weekends: { align: 'calendar', weekendDays: [0, 6], fillType: 'gradient' },
  };
}

const deadlineData = revenueRows(30, 1);

export const deadlineDemos: readonly [
  AdvancedLineAnnotationOptions,
  AdvancedLineAnnotationOptions,
] = [
  {
    title: 'Single deadline marker',
    aspectRatio: '3 / 1',
    data: deadlineData,
    series: [
      {
        key: 'revenue',
        label: 'Revenue',
        color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
      },
    ],
    showGrid: true,
    showYAxis: true,
    deadlines: [
      {
        date: isoDay(2025, 0, 18),
        label: 'Due',
        color: UiAdvancedLineAnnotationOptions.chartPalette.accent,
      },
    ],
  },
  {
    title: 'Deadline window range',
    aspectRatio: '3 / 1',
    data: deadlineData,
    series: [
      {
        key: 'revenue',
        label: 'Revenue',
        color: UiAdvancedLineAnnotationOptions.chartPalette.secondary,
      },
    ],
    showGrid: true,
    showYAxis: true,
    deadlines: [
      {
        date: isoDay(2025, 0, 10),
        endDate: isoDay(2025, 0, 22),
        label: 'Window',
        labelPosition: 'bottom',
        color: UiAdvancedLineAnnotationOptions.chartPalette.tertiary,
        fillType: 'gradient',
        dashed: true,
      },
    ],
  },
];

export const loadingDemos: readonly [AdvancedLineLoadingOptions, AdvancedLineLoadingOptions] = [
  { title: 'Pulse loading chart', loadingStyle: 'pulse', aspectRatio: '3 / 1' },
  { title: 'Sweep loading chart', loadingStyle: 'sweep', label: 'Fetching', aspectRatio: '3 / 1' },
];

const markersData = revenueCostRows(24);

export const lineMarkersDemos: readonly [
  AdvancedLineAnnotationOptions,
  AdvancedLineAnnotationOptions,
] = [
  {
    title: 'Line chart with point markers',
    aspectRatio: '2 / 1',
    data: markersData,
    series: [
      {
        key: 'revenue',
        label: 'Revenue',
        color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
        showMarkers: true,
        markerRadius: 3.5,
        markerStrokeWidth: 1.5,
      },
      {
        key: 'cost',
        label: 'Cost',
        color: UiAdvancedLineAnnotationOptions.chartPalette.secondary,
        showMarkers: true,
        markerRadius: 4,
        markerStrokeWidth: 0,
      },
    ],
    showGrid: true,
    showYAxis: true,
  },
  {
    title: 'Area chart with ringed markers',
    aspectRatio: '4 / 1',
    data: markersData,
    series: [
      {
        key: 'revenue',
        label: 'Revenue',
        color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
        kind: 'area',
        showMarkers: true,
        markerRadius: 3,
        markerStrokeWidth: 1.5,
      },
    ],
    showGrid: true,
    showYAxis: false,
  },
];

const phaseData: ReadonlyArray<AnnotationPoint> = globalThis.Array.from({ length: 24 }, (_, i) => ({
  date: isoDay(2025, 0, 1 + i),
  values: { value: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14) },
}));

export function phaseDemoChart(status: 'ready' | 'loading'): AdvancedLineAnnotationOptions {
  return {
    title: 'Chart phase transitions',
    aspectRatio: '2 / 1',
    data: phaseData,
    series: [
      { key: 'value', label: 'Value', color: UiAdvancedLineAnnotationOptions.chartPalette.primary },
    ],
    status,
    loadingStyle: 'pulse',
    loadingLabel: 'Loading phase…',
    showGrid: true,
    showYAxis: true,
  };
}

const pnlData: ReadonlyArray<AnnotationPoint> = globalThis.Array.from({ length: 24 }, (_, i) => ({
  date: isoDay(2025, 0, 1 + i),
  values: { pnl: Math.round(Math.sin(i * 0.55) * 400 + 60) },
}));

export function profitLossDemoChart(
  highlightSide: 'profit' | 'loss' | null,
): AdvancedLineAnnotationOptions {
  return {
    title: 'Profit and loss line',
    aspectRatio: '2 / 1',
    data: pnlData,
    series: [
      { key: 'pnl', label: 'P&L', color: UiAdvancedLineAnnotationOptions.chartPalette.profit },
    ],
    showGrid: true,
    showYAxis: true,
    highlightYValues: [0],
    profitLoss: {
      seriesKey: 'pnl',
      profitColor: UiAdvancedLineAnnotationOptions.chartPalette.profit,
      lossColor: UiAdvancedLineAnnotationOptions.chartPalette.loss,
      highlightSide,
    },
  };
}

const projectionData: ReadonlyArray<AnnotationPoint> = globalThis.Array.from(
  { length: 20 },
  (_, i) => ({
    date: isoDay(2025, 0, 1 + i),
    values: { revenue: Math.round(900 + Math.sin(i * 0.6) * 140 + i * 24) },
  }),
);

export const projectionDemos: readonly [
  AdvancedLineAnnotationOptions,
  AdvancedLineAnnotationOptions,
] = [
  {
    title: 'Auto linear projection',
    aspectRatio: '2 / 1',
    data: projectionData,
    series: [
      {
        key: 'revenue',
        label: 'Revenue',
        color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
      },
    ],
    showGrid: true,
    showYAxis: true,
    projection: {
      seriesKey: 'revenue',
      mode: 'auto',
      horizonPoints: 8,
      curveKind: 'linear',
      color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
      endMarkerColor: UiAdvancedLineAnnotationOptions.chartPalette.cyan,
      dashed: true,
    },
  },
  {
    title: 'Target bezier projection',
    aspectRatio: '2 / 1',
    data: projectionData,
    series: [
      {
        key: 'revenue',
        label: 'Revenue',
        color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
      },
    ],
    showGrid: true,
    showYAxis: true,
    projection: {
      seriesKey: 'revenue',
      mode: 'target',
      horizonPoints: 8,
      endValue: 1700,
      curveKind: 'bezier',
      color: UiAdvancedLineAnnotationOptions.chartPalette.secondary,
      endMarkerColor: UiAdvancedLineAnnotationOptions.chartPalette.accent,
      dashed: true,
    },
  },
];
