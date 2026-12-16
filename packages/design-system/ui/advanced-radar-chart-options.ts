import * as SpecialtyChartShared from '@repo/design-system/ui/specialty-chart-shared';

/** One axis of the radar: the key of its value in every series, and its label. */
export type AdvancedRadarMetric = { readonly key: string; readonly label: string };
/** One polygon of the radar: a named series with a value per metric key. */
export type AdvancedRadarSeries = {
  readonly label: string;
  readonly color: string;
  readonly values: Readonly<globalThis.Record<string, number>>;
};

/** @public */
export type AdvancedRadarChartOptions<Message = unknown> = {
  readonly data?: ReadonlyArray<AdvancedRadarSeries>;
  readonly metrics?: ReadonlyArray<AdvancedRadarMetric>;
  /** The side of the square plot in px. */
  readonly size?: number;
  /** Rings of the grid. */
  readonly levels?: number;
  /** Room kept around the plot for axis labels, in px. */
  readonly margin?: number;
  readonly showGrid?: boolean;
  readonly showLabels?: boolean;
  readonly showPoints?: boolean;
  /** The inspected series, or null when none is. */
  readonly hoveredIndex?: number | null;
  readonly onHoverChange?: (index: number | null) => Message;
  readonly ariaLabel?: string;
};

export const advancedRadarMetrics: ReadonlyArray<AdvancedRadarMetric> = [
  { key: 'speed', label: 'Speed' },
  { key: 'power', label: 'Power' },
  { key: 'range', label: 'Range' },
  { key: 'cost', label: 'Cost' },
  { key: 'safety', label: 'Safety' },
];

const [indigo = '', cyan = '', amber = ''] = SpecialtyChartShared.specialtyPalette;

export const advancedRadarData: ReadonlyArray<AdvancedRadarSeries> = [
  {
    label: 'Alpha',
    color: indigo,
    values: { speed: 80, power: 60, range: 70, cost: 40, safety: 90 },
  },
  {
    label: 'Beta',
    color: cyan,
    values: { speed: 50, power: 85, range: 40, cost: 70, safety: 55 },
  },
  {
    label: 'Gamma',
    color: amber,
    values: { speed: 65, power: 45, range: 90, cost: 55, safety: 35 },
  },
];

export const advancedRadarShuffleData: ReadonlyArray<AdvancedRadarSeries> = [
  {
    label: 'Alpha',
    color: indigo,
    values: { speed: 35, power: 90, range: 45, cost: 80, safety: 50 },
  },
  {
    label: 'Beta',
    color: cyan,
    values: { speed: 75, power: 40, range: 85, cost: 30, safety: 70 },
  },
  {
    label: 'Gamma',
    color: amber,
    values: { speed: 55, power: 70, range: 30, cost: 95, safety: 60 },
  },
];
