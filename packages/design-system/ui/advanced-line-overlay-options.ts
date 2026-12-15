import { Schema } from 'effect';

export const advancedLineOverlayRouteNames = [
  'charts-area-data-change',
  'charts-area-loading',
  'charts-area-value-labels',
  'charts-brush',
  'charts-line-backdrop',
  'charts-line-background',
  'charts-line-band',
  'charts-line-bollinger',
  'charts-line-dash-data-change',
  'charts-line-dash-tail',
  'charts-line-data-change',
] as const;

export type AdvancedLineOverlayRouteName = (typeof advancedLineOverlayRouteNames)[number];

export const AdvancedLineOverlaySeriesSchema = Schema.Struct({
  key: Schema.String,
  label: Schema.optional(Schema.String),
  color: Schema.String,
  strokeWidth: Schema.optional(Schema.Number),
  dashFromIndex: Schema.optional(Schema.Number),
  dashArray: Schema.optional(Schema.Array(Schema.Number)),
  strokeGradient: Schema.optional(Schema.Tuple([Schema.String, Schema.String])),
  fadeEdges: Schema.optional(Schema.Boolean),
  showValue: Schema.optional(Schema.Boolean),
  fadeValueLabels: Schema.optional(Schema.Boolean),
  valueLabelMaxCount: Schema.optional(Schema.Number),
  valueLabelMinCount: Schema.optional(Schema.Number),
  valueLabelFormat: Schema.optional(Schema.Literals(['integer', 'compact'])),
});

export type AdvancedLineOverlaySeries = typeof AdvancedLineOverlaySeriesSchema.Type;

export const AdvancedLineOverlayBandSchema = Schema.Struct({
  upperKey: Schema.String,
  lowerKey: Schema.String,
  label: Schema.optional(Schema.String),
  color: Schema.optional(Schema.String),
  fillType: Schema.optional(Schema.Literals(['solid', 'gradient'])),
  fillOpacity: Schema.optional(Schema.Number),
  fadeEdges: Schema.optional(Schema.Literals(['none', 'right', 'both'])),
  upperDash: Schema.optional(Schema.Array(Schema.Number)),
});

export type AdvancedLineOverlayBand = typeof AdvancedLineOverlayBandSchema.Type;

export const AdvancedLineOverlayBackdropSchema = Schema.Struct({
  dataKey: Schema.String,
  side: Schema.Literals(['above', 'below']),
  style: Schema.Literals(['radial', 'tint']),
  color: Schema.optional(Schema.String),
  opacity: Schema.optional(Schema.Number),
});

export type AdvancedLineOverlayBackdrop = typeof AdvancedLineOverlayBackdropSchema.Type;

export const AdvancedLineOverlayBackgroundSchema = Schema.Struct({
  pattern: Schema.Literals(['grid', 'dots']),
  fadeVertical: Schema.optional(Schema.Boolean),
  opacity: Schema.optional(Schema.Number),
  scale: Schema.optional(Schema.Number),
});

export type AdvancedLineOverlayBackground = typeof AdvancedLineOverlayBackgroundSchema.Type;

export const AdvancedLineOverlayBrushWindowSchema = Schema.Struct({
  startIndex: Schema.Number,
  endIndex: Schema.Number,
  pattern: Schema.optional(Schema.Literals(['solid', 'diagonal'])),
  color: Schema.optional(Schema.String),
  opacity: Schema.optional(Schema.Number),
});

export type AdvancedLineOverlayBrushWindow = typeof AdvancedLineOverlayBrushWindowSchema.Type;

export const AdvancedLineOverlayChartPropsSchema = Schema.Struct({
  kind: Schema.Literals(['line', 'area']),
  title: Schema.String,
  data: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
  series: Schema.Array(AdvancedLineOverlaySeriesSchema),
  aspectRatio: Schema.optional(Schema.Literals(['2 / 1', '3 / 1', '5 / 1'])),
  showGrid: Schema.optional(Schema.Boolean),
  showYAxis: Schema.optional(Schema.Boolean),
  showXAxis: Schema.optional(Schema.Boolean),
  interactive: Schema.optional(Schema.Boolean),
  band: Schema.optional(AdvancedLineOverlayBandSchema),
  backdrop: Schema.optional(AdvancedLineOverlayBackdropSchema),
  background: Schema.optional(AdvancedLineOverlayBackgroundSchema),
  brush: Schema.optional(AdvancedLineOverlayBrushWindowSchema),
  rangeStart: Schema.optional(Schema.Number),
  rangeEnd: Schema.optional(Schema.Number),
});

export type AdvancedLineOverlayChartOptions = typeof AdvancedLineOverlayChartPropsSchema.Type;

export type AdvancedLineOverlayLoadingOptions = {
  readonly key?: string;
  readonly title?: string;
  readonly loadingStyle?: 'pulse' | 'sweep';
  readonly label?: string;
  readonly aspectRatio?: '2 / 1' | '3 / 1';
};

export const AdvancedLineOverlayBrushPropsSchema = Schema.Struct({
  title: Schema.String,
  data: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
  series: Schema.Array(AdvancedLineOverlaySeriesSchema),
  initialStart: Schema.Number,
  initialEnd: Schema.Number,
  pattern: Schema.optional(Schema.Literals(['solid', 'diagonal'])),
});

export type AdvancedLineOverlayBrushOptions = typeof AdvancedLineOverlayBrushPropsSchema.Type;

export type BollingerBandsOptions = {
  readonly dataKey: string;
  readonly period?: number;
  readonly multiplier?: number;
  readonly minPeriods?: number;
  readonly upperKey?: string;
  readonly lowerKey?: string;
  readonly middleKey?: string;
};

/**
 * Adds rolling Bollinger band keys (SMA +/- multiplier * population std dev)
 * to each row. Rows before `minPeriods` finite samples emit `null`.
 */
export function withBollingerBands(
  data: ReadonlyArray<Readonly<globalThis.Record<string, unknown>>>,
  options: BollingerBandsOptions,
): Readonly<globalThis.Record<string, unknown>>[] {
  const {
    dataKey,
    period = 20,
    multiplier = 2,
    upperKey = `${dataKey}Upper`,
    lowerKey = `${dataKey}Lower`,
    middleKey = `${dataKey}Sma`,
    minPeriods = period,
  } = options;
  const windowSize = Math.max(1, Math.floor(period));
  const requiredCount = Math.min(
    windowSize,
    Math.max(1, Number.isFinite(minPeriods) ? Math.floor(minPeriods) : windowSize),
  );

  return data.map((row, index) => {
    let upper: number | null = null;
    let lower: number | null = null;
    let middle: number | null = null;

    const values: number[] = [];
    for (let offset = Math.max(0, index - windowSize + 1); offset <= index; offset++) {
      const value = data[offset]?.[dataKey];
      if (typeof value === 'number' && Number.isFinite(value)) {
        values.push(value);
      }
    }
    if (values.length >= requiredCount) {
      const count = values.length;
      const mean = values.reduce((sum, v) => sum + v, 0) / count;
      const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / count;
      const spread = multiplier * Math.sqrt(variance);
      middle = Math.round(mean * 10) / 10;
      upper = Math.round((mean + spread) * 10) / 10;
      lower = Math.round((mean - spread) * 10) / 10;
    }

    return {
      ...row,
      [upperKey]: upper,
      [lowerKey]: lower,
      [middleKey]: middle,
    };
  });
}
