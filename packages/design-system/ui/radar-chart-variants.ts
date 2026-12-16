import * as ChartPalette from '@repo/design-system/ui/chart-palette';
import type { RadarChartName, RadarDatum, RadarSeries } from '@repo/design-system/ui/radar-chart';

const months = ['January', 'February', 'March', 'April', 'May', 'June'] as const;
const desktopData = [186, 305, 237, 273, 209, 214] as const;
const fillData = [186, 285, 237, 203, 209, 264] as const;
const noLinesData = [186, 305, 237, 203, 209, 214] as const;
const customDesktop = [186, 305, 237, 73, 209, 214] as const;
const customMobile = [80, 200, 120, 190, 130, 140] as const;
const linesDesktop = [186, 185, 207, 173, 160, 174] as const;
const linesMobile = [160, 170, 180, 160, 190, 204] as const;

function rows(
  desktop: ReadonlyArray<number>,
  mobile?: ReadonlyArray<number>,
): ReadonlyArray<RadarDatum> {
  return months.map((label, index) => ({
    label,
    values: mobile
      ? { desktop: desktop[index] ?? 0, mobile: mobile[index] ?? 0 }
      : { desktop: desktop[index] ?? 0 },
  }));
}

const desktopColor = ChartPalette.palette[0];
const mobileColor = ChartPalette.palette[1];

function series(
  key: 'desktop' | 'mobile',
  paint: Partial<Omit<RadarSeries, 'key' | 'label' | 'color'>> = {},
): RadarSeries {
  return {
    key,
    label: key === 'desktop' ? 'Desktop' : 'Mobile',
    color: key === 'desktop' ? desktopColor : mobileColor,
    fillOpacity: 1,
    dots: false,
    ...paint,
  };
}

/** How one source demo draws and frames its radar chart. */
export type RadarVariant = {
  readonly title: string;
  readonly data: ReadonlyArray<RadarDatum>;
  readonly series: ReadonlyArray<RadarSeries>;
  readonly grid: 'polygon' | 'circle' | 'none';
  readonly radialLines: boolean;
  /** The grid rings are filled with the first series' color at 20% opacity. */
  readonly gridFill: boolean;
  /** One ring at this radius, in place of rings at every tick. */
  readonly customRadius?: number;
  /** Month names, or the desktop/mobile values above the month name, or nothing. */
  readonly axis: 'months' | 'values' | 'none';
  /** The angle in degrees of a radius axis with value ticks. */
  readonly radiusAxisAngle?: number;
  /** A legend below the plot: color squares or the series icons. */
  readonly legend?: 'squares' | 'icons';
  readonly margin: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  };
  /** The card header keeps the 16px bottom padding the source sets with `pb-4`. */
  readonly headerGap: boolean;
  /** The card content drops its bottom padding. */
  readonly flush: boolean;
  readonly trendIcon: boolean;
  /** The footer gains 16px of top padding. */
  readonly footerGap: boolean;
  readonly hideLabel: boolean;
  readonly indicator: 'dot' | 'line';
};

const plain = { top: 5, right: 5, bottom: 5, left: 5 } as const;
const tall = { top: -40, right: 0, bottom: -10, left: 0 } as const;
const base: Omit<RadarVariant, 'title' | 'data' | 'series'> = {
  grid: 'polygon',
  radialLines: true,
  gridFill: false,
  axis: 'months',
  margin: plain,
  headerGap: true,
  flush: true,
  trendIcon: true,
  footerGap: false,
  hideLabel: false,
  indicator: 'dot',
};
const dotted = series('desktop', { fillOpacity: 0.6, dots: true });
const filled = series('desktop', { fillOpacity: 0.5 });
const pair = [series('desktop', { fillOpacity: 0.6 }), series('mobile')];
const both = rows(customDesktop, customMobile);

export const variants: globalThis.Record<RadarChartName, RadarVariant> = {
  'chart-radar': {
    ...base,
    title: 'Radar Chart',
    data: rows(desktopData),
    series: [series('desktop', { fillOpacity: 0.6, stroke: desktopColor, strokeWidth: 1 })],
    trendIcon: false,
  },
  'chart-radar-dots': {
    ...base,
    title: 'Radar Chart - Dots',
    data: rows(desktopData),
    series: [dotted],
    headerGap: false,
  },
  'chart-radar-grid-circle-fill': {
    ...base,
    title: 'Radar Chart - Grid Circle Filled',
    data: rows(fillData),
    series: [filled],
    grid: 'circle',
    gridFill: true,
  },
  'chart-radar-grid-circle-no-lines': {
    ...base,
    title: 'Radar Chart - Grid Circle - No lines',
    data: rows(noLinesData),
    series: [dotted],
    grid: 'circle',
    radialLines: false,
    hideLabel: true,
  },
  'chart-radar-grid-circle': {
    ...base,
    title: 'Radar Chart - Grid Circle',
    data: rows(desktopData),
    series: [dotted],
    grid: 'circle',
    hideLabel: true,
  },
  'chart-radar-grid-custom': {
    ...base,
    title: 'Radar Chart - Grid Custom',
    data: rows(desktopData),
    series: [series('desktop', { fillOpacity: 0.6 })],
    radialLines: false,
    customRadius: 90,
    hideLabel: true,
  },
  'chart-radar-grid-fill': {
    ...base,
    title: 'Radar Chart - Grid Filled',
    data: rows(fillData),
    series: [filled],
    gridFill: true,
    hideLabel: true,
  },
  'chart-radar-grid-none': {
    ...base,
    title: 'Radar Chart - Grid None',
    data: rows(desktopData),
    series: [dotted],
    grid: 'none',
    radialLines: false,
    hideLabel: true,
  },
  'chart-radar-icons': {
    ...base,
    title: 'Radar Chart - Icons',
    data: both,
    series: pair,
    legend: 'icons',
    margin: tall,
    flush: false,
    footerGap: true,
    indicator: 'line',
  },
  'chart-radar-label-custom': {
    ...base,
    title: 'Radar Chart - Custom Label',
    data: both,
    series: pair,
    axis: 'values',
    margin: { top: 10, right: 10, bottom: 10, left: 10 },
    indicator: 'line',
  },
  'chart-radar-legend': {
    ...base,
    title: 'Radar Chart - Legend',
    data: both,
    series: pair,
    legend: 'squares',
    margin: tall,
    headerGap: false,
    flush: false,
    footerGap: true,
    indicator: 'line',
  },
  'chart-radar-lines-only': {
    ...base,
    title: 'Radar Chart - Lines Only',
    data: rows(linesDesktop, linesMobile),
    series: [
      series('desktop', { fillOpacity: 0, stroke: desktopColor, strokeWidth: 2 }),
      series('mobile', { fillOpacity: 0, stroke: mobileColor, strokeWidth: 2 }),
    ],
    radialLines: false,
    indicator: 'line',
  },
  'chart-radar-multiple': {
    ...base,
    title: 'Radar Chart - Multiple',
    data: both,
    series: pair,
    indicator: 'line',
  },
  'chart-radar-radius': {
    ...base,
    title: 'Radar Chart - Radius Axis',
    data: both,
    series: pair,
    axis: 'none',
    radiusAxisAngle: 60,
    indicator: 'line',
  },
};
