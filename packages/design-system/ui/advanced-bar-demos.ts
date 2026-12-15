import type {
  AdvancedBarChartOptions,
  AdvancedBarLegendItem,
} from '@repo/design-system/ui/advanced-bar-options';

const advancedBarRouteNames = [
  'charts-bar',
  'charts-bar-annotations',
  'charts-bar-depth',
  'charts-bar-horizontal',
  'charts-bar-loading',
  'charts-bar-pulse',
  'charts-bar-squares',
  'charts-bar-stacked',
] as const;
export type AdvancedBarRouteName = (typeof advancedBarRouteNames)[number];

/** Linear dark palette chart colors (hex, so both web SVG and native Fabric draw them identically). */
const barPalette = {
  primary: '#5e6ad2',
  secondary: '#4851ad',
  tertiary: '#7380e4',
  amber: '#fbbf24',
  emerald: '#34d399',
} as const;

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug'] as const;
const regions = ['North', 'South', 'East', 'West', 'Central', 'Coast', 'Valley', 'Metro'] as const;

const makeDual = (names: ReadonlyArray<string>, base: number, amp: number, phase: number) =>
  names.map((name, i) => ({
    name,
    desktop: Math.round(base + Math.sin(i * 0.9 + phase) * amp + i * 12),
    mobile: Math.round(base * 0.6 + Math.cos(i * 0.7 + phase) * amp * 0.6 + i * 6),
  }));

const makeTriple = (base: number, amp: number, phase: number) =>
  months.map((name, i) => ({
    name,
    desktop: Math.round(base + Math.sin(i * 0.9 + phase) * amp + i * 12),
    mobile: Math.round(base * 0.6 + Math.cos(i * 0.7 + phase) * amp * 0.6 + i * 6),
    tablet: Math.round(base * 0.3 + Math.sin(i * 0.5 + phase) * amp * 0.3 + i * 3),
  }));

const makeDated = (base: number, slope: number, phase: number) =>
  globalThis.Array.from({ length: 12 }, (_, i) => ({
    date: new Date(2025, 0, 2 + i),
    value: Math.round(base + i * slope + Math.sin(i * 0.9 + phase) * 70),
  }));

const barBasicDatasets = {
  base: makeDual(months, 300, 90, 0),
  shuffle: makeDual(months, 260, 120, 2),
  rescale: makeDual(months, 3000, 900, 1),
} as const;
export type BarBasicKey = keyof typeof barBasicDatasets;

export const barBasicLegend: ReadonlyArray<AdvancedBarLegendItem> = [
  { label: 'Desktop', value: 2840, color: barPalette.primary },
  { label: 'Mobile', value: 1760, color: barPalette.secondary },
];

const barAnnotationDatasets = [makeDated(180, 14, 0), makeDated(420, -18, 1.6)] as const;
const barAnnotationDeadline = new Date(2025, 0, 10);

const barDepthSingleData = [180, 240, 0, 320, 410, -90, 280, 360].map((value, i) => ({
  name: months[i] ?? '',
  value,
}));
const barDepthStackedData = [180, 240, 0, 320, 410, 150, 280, 360].map((total, i) => ({
  name: months[i] ?? '',
  a: Math.round(total * 0.6),
  b: total - Math.round(total * 0.6),
}));

const barHorizontalDatasets = {
  base: makeDual(regions, 300, 90, 0),
  shuffle: makeDual(regions, 260, 120, 2),
} as const;
export type BarHorizontalKey = keyof typeof barHorizontalDatasets;

const barLoadingData = months.map((name, i) => ({
  name,
  value: Math.round(300 + Math.sin(i * 0.9) * 90 + i * 12),
}));

const barPulseData = [180, 240, 120, 320, 410, 90, 280, 360].map((value, i) => ({
  name: months[i] ?? '',
  value,
}));

const barSquaresDatasets = {
  base: makeDual(months, 300, 90, 0),
  shuffle: makeDual(months, 260, 120, 2),
} as const;
export type BarSquaresKey = keyof typeof barSquaresDatasets;

const barStackedDatasets = {
  base: makeTriple(300, 90, 0),
  shuffle: makeTriple(260, 120, 2),
} as const;
export type BarStackedKey = keyof typeof barStackedDatasets;

export const barStackedLegend: ReadonlyArray<AdvancedBarLegendItem> = [
  { label: 'Desktop', value: 2840, color: barPalette.primary },
  { label: 'Mobile', value: 1760, color: barPalette.secondary },
  { label: 'Tablet', value: 920, color: barPalette.tertiary },
];

export function barBasicOptions(
  dataset: BarBasicKey,
  replay: number,
  legendHoveredIndex: number | null,
): AdvancedBarChartOptions {
  return {
    key: 'charts-bar',
    title: 'Desktop and mobile by month',
    data: barBasicDatasets[dataset],
    revealSignature: String(replay),
    legendHoveredIndex,
    series: [
      { key: 'desktop', label: 'Desktop', color: barPalette.primary },
      { key: 'mobile', label: 'Mobile', color: barPalette.secondary },
    ],
  };
}

export function barAnnotationsVerticalOptions(datasetIndex: number): AdvancedBarChartOptions {
  return {
    key: 'charts-bar-annotations-vertical',
    title: 'Daily value with annotations',
    data: barAnnotationDatasets[datasetIndex] ?? barAnnotationDatasets[0],
    xKey: 'date',
    aspectRatio: '3 / 1',
    series: [{ key: 'value', label: 'Value', color: barPalette.primary }],
    annotations: {
      referenceAreas: [{ y1: 150, y2: 250, label: 'Target', color: barPalette.tertiary }],
      weekends: { fillType: 'stripes' },
      deadlines: [{ date: barAnnotationDeadline, label: 'Deadline', color: barPalette.amber }],
      trendLines: [
        { dataKey: 'value', color: barPalette.primary, gradientEnd: barPalette.tertiary },
      ],
    },
  };
}

export function barAnnotationsHorizontalOptions(datasetIndex: number): AdvancedBarChartOptions {
  return {
    key: 'charts-bar-annotations-horizontal',
    title: 'Daily value horizontal annotations',
    data: barAnnotationDatasets[datasetIndex] ?? barAnnotationDatasets[0],
    xKey: 'date',
    orientation: 'horizontal',
    aspectRatio: '3 / 1',
    margin: { left: 80 },
    series: [{ key: 'value', label: 'Value', color: barPalette.primary }],
    annotations: {
      weekends: { fillType: 'solid' },
      deadlines: [{ date: barAnnotationDeadline, color: barPalette.amber }],
      trendLines: [{ dataKey: 'value', color: barPalette.secondary }],
    },
  };
}

export function barDepthOptions(
  mode: 'single' | 'stacked',
  replay: number,
): AdvancedBarChartOptions {
  if (mode === 'stacked') {
    return {
      key: 'charts-bar-depth-stacked',
      title: 'Stacked 3D depth bars',
      data: barDepthStackedData,
      stacked: true,
      revealSignature: String(replay),
      depth: { enabled: true, minBarHeight: 6 },
      series: [
        { key: 'a', label: 'Primary', color: barPalette.primary },
        { key: 'b', label: 'Secondary', color: barPalette.secondary },
      ],
    };
  }
  return {
    key: 'charts-bar-depth-single',
    title: 'Single 3D depth bars',
    data: barDepthSingleData,
    revealSignature: String(replay),
    depth: { enabled: true, minBarHeight: 6 },
    pulse: { activeIndex: 4, paused: true },
    series: [{ key: 'value', label: 'Value', color: barPalette.primary }],
  };
}

export function barHorizontalOptions(
  dataset: BarHorizontalKey,
  replay: number,
  legendHoveredIndex: number | null,
): AdvancedBarChartOptions {
  return {
    key: 'charts-bar-horizontal',
    title: 'Regional desktop and mobile',
    data: barHorizontalDatasets[dataset],
    orientation: 'horizontal',
    margin: { left: 80 },
    revealSignature: String(replay),
    legendHoveredIndex,
    series: [
      { key: 'desktop', label: 'Desktop', color: barPalette.primary },
      { key: 'mobile', label: 'Mobile', color: barPalette.secondary },
    ],
  };
}

export function barLoadingOptions(loaded: boolean): AdvancedBarChartOptions {
  return {
    key: loaded ? 'charts-bar-loading-chart' : 'charts-bar-loading-skeleton',
    title: loaded ? 'Monthly revenue' : 'Loading monthly revenue',
    data: loaded ? barLoadingData : [],
    status: loaded ? 'ready' : 'loading',
    series: [{ key: 'value', label: 'Value', color: barPalette.primary }],
  };
}

export function barPulseOptions(running: boolean): AdvancedBarChartOptions {
  return {
    key: 'charts-bar-pulse',
    title: 'Monthly volume with pulse',
    data: barPulseData,
    depth: { enabled: true, minBarHeight: 6 },
    pulse: { activeIndex: 4, paused: !running },
    series: [{ key: 'value', label: 'Value', color: barPalette.primary }],
  };
}

export function barSquaresOptions(dataset: BarSquaresKey, replay: number): AdvancedBarChartOptions {
  return {
    key: 'charts-bar-squares',
    title: 'Stacked squares by month',
    data: barSquaresDatasets[dataset],
    revealSignature: String(replay),
    squares: { squareGap: 3, groupGap: 4, showTrack: true },
    series: [
      {
        key: 'desktop',
        label: 'Desktop',
        color: barPalette.primary,
        gradientStops: [
          { offset: 0, color: barPalette.secondary },
          { offset: 1, color: barPalette.primary },
        ],
      },
      { key: 'mobile', label: 'Mobile', color: barPalette.secondary },
    ],
  };
}

export function barStackedOptions(
  dataset: BarStackedKey,
  replay: number,
  legendHoveredIndex: number | null,
): AdvancedBarChartOptions {
  return {
    key: 'charts-bar-stacked',
    title: 'Stacked traffic by month',
    data: barStackedDatasets[dataset],
    stacked: true,
    stackGap: 2,
    revealSignature: String(replay),
    legendHoveredIndex,
    series: [
      { key: 'desktop', label: 'Desktop', color: barPalette.primary },
      { key: 'mobile', label: 'Mobile', color: barPalette.secondary },
      { key: 'tablet', label: 'Tablet', color: barPalette.tertiary },
    ],
  };
}
