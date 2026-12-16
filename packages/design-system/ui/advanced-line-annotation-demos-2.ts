import * as UiAdvancedLineAnnotationOptions from '@repo/design-system/ui/advanced-line-annotation-options';
import type {
  AdvancedLineAnnotationOptions,
  AnnotationPoint,
  PatternSwatchItem,
} from '@repo/design-system/ui/advanced-line-annotation-options';

function isoDay(year: number, monthIndex: number, day: number): string {
  return new Date(Date.UTC(year, monthIndex, day)).toISOString().slice(0, 10);
}

function revenueRows(length: number): ReadonlyArray<AnnotationPoint> {
  return globalThis.Array.from({ length }, (_, i) => ({
    date: isoDay(2025, 0, 1 + i),
    values: { revenue: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14) },
  }));
}

export const referenceAreaDemo: AdvancedLineAnnotationOptions = {
  title: 'Reference area bands',
  aspectRatio: '2 / 1',
  data: revenueRows(24),
  series: [
    {
      key: 'revenue',
      label: 'Revenue',
      color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
    },
  ],
  showGrid: true,
  showYAxis: true,
  referenceAreas: [
    {
      y1: 1000,
      y2: 1200,
      color: UiAdvancedLineAnnotationOptions.chartPalette.secondary,
      pattern: 'solid',
      showMarkers: true,
    },
    {
      y1: 700,
      y2: 850,
      color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
      pattern: 'diagonal',
      showMarkers: false,
    },
  ],
};

const tooltipData: ReadonlyArray<AnnotationPoint> = globalThis.Array.from(
  { length: 24 },
  (_, i) => ({
    date: isoDay(2025, 0, 1 + i),
    values: { value: Math.round(900 + Math.sin(i * 0.6) * 220 + i * 14) },
  }),
);

export const tooltipEntranceDemos: readonly [
  AdvancedLineAnnotationOptions,
  AdvancedLineAnnotationOptions,
] = [
  {
    title: 'Animated tooltip entrance',
    aspectRatio: '3 / 1',
    data: tooltipData,
    series: [
      { key: 'value', label: 'Value', color: UiAdvancedLineAnnotationOptions.chartPalette.primary },
    ],
    showGrid: true,
    showYAxis: false,
    tooltipMode: 'animate',
    tooltipValuePrefix: 'value ',
  },
  {
    title: 'Static tooltip entrance',
    aspectRatio: '3 / 1',
    data: tooltipData,
    series: [
      { key: 'value', label: 'Value', color: UiAdvancedLineAnnotationOptions.chartPalette.primary },
    ],
    showGrid: true,
    showYAxis: false,
    tooltipMode: 'static',
    tooltipValuePrefix: 'value ',
  },
];

function trendRows(slope: number, phase: number, base: number): ReadonlyArray<AnnotationPoint> {
  return globalThis.Array.from({ length: 30 }, (_, i) => ({
    date: isoDay(2025, 0, 1 + i),
    values: {
      value: Math.round(base + i * slope + Math.sin(i * 0.8 + phase) * 90 + Math.cos(i * 2.1) * 35),
      cost: Math.round(base * 0.6 + i * slope * 0.4 + Math.cos(i * 0.5 + phase) * 60),
    },
  }));
}

const trendDatasets: readonly [ReadonlyArray<AnnotationPoint>, ReadonlyArray<AnnotationPoint>] = [
  trendRows(14, 0, 700),
  trendRows(-9, 1.4, 1500),
];

export function trendLineDemoChart(datasetIndex: number): AdvancedLineAnnotationOptions {
  return {
    title: 'Trend lines with linear regression',
    aspectRatio: '2 / 1',
    data: trendDatasets[datasetIndex % trendDatasets.length] ?? trendDatasets[0],
    series: [
      { key: 'value', label: 'Value', color: UiAdvancedLineAnnotationOptions.chartPalette.primary },
      { key: 'cost', label: 'Cost', color: UiAdvancedLineAnnotationOptions.chartPalette.secondary },
    ],
    showGrid: true,
    showYAxis: true,
    trendLines: [
      {
        seriesKey: 'value',
        color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
        gradientEnd: UiAdvancedLineAnnotationOptions.chartPalette.tertiary,
        strokeWidth: 2,
        dashed: true,
      },
      {
        seriesKey: 'cost',
        color: UiAdvancedLineAnnotationOptions.chartPalette.secondary,
        strokeWidth: 1.5,
        dashed: false,
      },
    ],
  };
}

const weekendsData = revenueRows(28);

export const weekendsDemos: readonly [
  AdvancedLineAnnotationOptions,
  AdvancedLineAnnotationOptions,
] = [
  {
    title: 'Calendar weekend shading',
    aspectRatio: '3 / 1',
    data: weekendsData,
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
  },
  {
    title: 'Centered Fri-Sat weekend shading',
    aspectRatio: '3 / 1',
    data: weekendsData,
    series: [
      {
        key: 'revenue',
        label: 'Revenue',
        color: UiAdvancedLineAnnotationOptions.chartPalette.secondary,
      },
    ],
    showGrid: true,
    showYAxis: true,
    weekends: {
      align: 'centered',
      weekendDays: [5, 6],
      color: UiAdvancedLineAnnotationOptions.chartPalette.secondary,
      fillType: 'solid',
    },
  },
];

export const milestoneMarkersDemo: AdvancedLineAnnotationOptions = {
  title: 'Milestone markers timeline',
  aspectRatio: '2 / 1',
  data: revenueRows(24),
  series: [
    {
      key: 'revenue',
      label: 'Revenue',
      color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
    },
  ],
  showGrid: true,
  showYAxis: true,
  milestones: [
    { date: isoDay(2025, 0, 6), icon: 'A', title: 'Launch', description: 'Version 1.0 shipped' },
    { date: isoDay(2025, 0, 6), icon: 'B', title: 'Campaign', description: 'Spring campaign' },
    { date: isoDay(2025, 0, 6), icon: 'C', title: 'Press', description: 'Press release' },
    {
      date: isoDay(2025, 0, 14),
      icon: 'D',
      title: 'Outage',
      color: UiAdvancedLineAnnotationOptions.chartPalette.coral,
    },
    {
      date: isoDay(2025, 0, 20),
      icon: 'E',
      title: 'Pricing',
      color: UiAdvancedLineAnnotationOptions.chartPalette.tertiary,
    },
  ],
};

export const patternSwatchItems: ReadonlyArray<PatternSwatchItem> = [
  {
    id: 'p-lines',
    label: 'Lines',
    kind: 'lines',
    color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
  },
  {
    id: 'p-circles',
    label: 'Circles',
    kind: 'circles',
    color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
  },
  {
    id: 'p-waves',
    label: 'Waves',
    kind: 'waves',
    color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
  },
  {
    id: 'p-hex',
    label: 'Hexagons',
    kind: 'hexagons',
    color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
  },
  {
    id: 'p-path',
    label: 'Path',
    kind: 'path',
    color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
  },
];

const patternAreaData: ReadonlyArray<AnnotationPoint> = globalThis.Array.from(
  { length: 16 },
  (_, i) => ({
    date: isoDay(2025, 0, 1 + i),
    values: { value: Math.round(500 + Math.sin(i * 0.7) * 160 + i * 12) },
  }),
);

export const patternAreaDemo: AdvancedLineAnnotationOptions = {
  title: 'Pattern filled area chart',
  aspectRatio: '2 / 1',
  data: patternAreaData,
  series: [
    {
      key: 'value',
      label: 'Value',
      color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
      kind: 'area',
      patternFill: 'diagonal',
      fillOpacity: 0.16,
    },
  ],
  showGrid: true,
  showYAxis: false,
};

export const segmentDemo: AdvancedLineAnnotationOptions = {
  title: 'Highlighted segment window',
  aspectRatio: '3 / 1',
  data: revenueRows(28),
  series: [
    {
      key: 'revenue',
      label: 'Revenue',
      color: UiAdvancedLineAnnotationOptions.chartPalette.primary,
    },
  ],
  showGrid: true,
  showYAxis: true,
  segment: {
    fromIndex: 7,
    toIndex: 18,
    color: UiAdvancedLineAnnotationOptions.chartPalette.cyan,
    label: 'Selected segment',
  },
};
