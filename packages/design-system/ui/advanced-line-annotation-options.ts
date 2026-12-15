import { Schema } from 'effect';

export const AnnotationAspectSchema = Schema.Literals(['2 / 1', '3 / 1', '4 / 1']);
export type AnnotationAspect = typeof AnnotationAspectSchema.Type;

export const AnnotationPointSchema = Schema.Struct({
  date: Schema.String,
  values: Schema.Record(Schema.String, Schema.Number),
});
export type AnnotationPoint = typeof AnnotationPointSchema.Type;

export const AnnotationSeriesSchema = Schema.Struct({
  key: Schema.String,
  label: Schema.String,
  color: Schema.String,
  kind: Schema.optional(Schema.Literals(['line', 'area'])),
  showMarkers: Schema.optional(Schema.Boolean),
  markerRadius: Schema.optional(Schema.Number),
  markerStrokeWidth: Schema.optional(Schema.Number),
  patternFill: Schema.optional(Schema.Literals(['diagonal', 'dots', 'waves', 'hexagons', 'cross'])),
  fillOpacity: Schema.optional(Schema.Number),
});
export type AnnotationSeries = typeof AnnotationSeriesSchema.Type;

export const DeadlineAnnotationSchema = Schema.Struct({
  date: Schema.String,
  endDate: Schema.optional(Schema.String),
  label: Schema.String,
  labelPosition: Schema.optional(Schema.Literals(['top', 'bottom'])),
  color: Schema.optional(Schema.String),
  fillType: Schema.optional(Schema.Literals(['solid', 'gradient'])),
  dashed: Schema.optional(Schema.Boolean),
});
export type DeadlineAnnotation = typeof DeadlineAnnotationSchema.Type;

export const ReferenceAreaAnnotationSchema = Schema.Struct({
  y1: Schema.Number,
  y2: Schema.Number,
  color: Schema.optional(Schema.String),
  pattern: Schema.optional(Schema.Literals(['solid', 'diagonal'])),
  showMarkers: Schema.optional(Schema.Boolean),
  label: Schema.optional(Schema.String),
});
export type ReferenceAreaAnnotation = typeof ReferenceAreaAnnotationSchema.Type;

export const WeekendConfigSchema = Schema.Struct({
  align: Schema.optional(Schema.Literals(['calendar', 'centered'])),
  weekendDays: Schema.optional(Schema.Array(Schema.Number)),
  color: Schema.optional(Schema.String),
  fillType: Schema.optional(Schema.Literals(['solid', 'gradient'])),
});
export type WeekendConfig = typeof WeekendConfigSchema.Type;

export const ProjectionConfigSchema = Schema.Struct({
  seriesKey: Schema.String,
  mode: Schema.Literals(['auto', 'target']),
  horizonPoints: Schema.Number,
  endValue: Schema.optional(Schema.Number),
  curveKind: Schema.optional(Schema.Literals(['linear', 'bezier'])),
  color: Schema.optional(Schema.String),
  endMarkerColor: Schema.optional(Schema.String),
  dashed: Schema.optional(Schema.Boolean),
});
export type ProjectionConfig = typeof ProjectionConfigSchema.Type;

export const TrendLineConfigSchema = Schema.Struct({
  seriesKey: Schema.String,
  color: Schema.String,
  gradientEnd: Schema.optional(Schema.String),
  strokeWidth: Schema.optional(Schema.Number),
  dashed: Schema.optional(Schema.Boolean),
});
export type TrendLineConfig = typeof TrendLineConfigSchema.Type;

export const ProfitLossConfigSchema = Schema.Struct({
  seriesKey: Schema.String,
  profitColor: Schema.optional(Schema.String),
  lossColor: Schema.optional(Schema.String),
  highlightSide: Schema.optional(Schema.NullOr(Schema.Literals(['profit', 'loss']))),
});
export type ProfitLossConfig = typeof ProfitLossConfigSchema.Type;

export const MilestoneMarkerSchema = Schema.Struct({
  date: Schema.String,
  icon: Schema.String,
  title: Schema.String,
  description: Schema.optional(Schema.String),
  color: Schema.optional(Schema.String),
});
export type MilestoneMarker = typeof MilestoneMarkerSchema.Type;

export const SegmentHighlightSchema = Schema.Struct({
  fromIndex: Schema.Number,
  toIndex: Schema.Number,
  color: Schema.optional(Schema.String),
  label: Schema.optional(Schema.String),
});
export type SegmentHighlight = typeof SegmentHighlightSchema.Type;

export const AdvancedLineAnnotationPropsSchema = Schema.Struct({
  title: Schema.String,
  data: Schema.Array(AnnotationPointSchema),
  series: Schema.Array(AnnotationSeriesSchema),
  aspectRatio: Schema.optional(AnnotationAspectSchema),
  status: Schema.optional(Schema.Literals(['ready', 'loading'])),
  loadingStyle: Schema.optional(Schema.Literals(['pulse', 'sweep'])),
  loadingLabel: Schema.optional(Schema.String),
  showGrid: Schema.optional(Schema.Boolean),
  showYAxis: Schema.optional(Schema.Boolean),
  highlightYValues: Schema.optional(Schema.Array(Schema.Number)),
  deadlines: Schema.optional(Schema.Array(DeadlineAnnotationSchema)),
  referenceAreas: Schema.optional(Schema.Array(ReferenceAreaAnnotationSchema)),
  weekends: Schema.optional(WeekendConfigSchema),
  projection: Schema.optional(ProjectionConfigSchema),
  trendLines: Schema.optional(Schema.Array(TrendLineConfigSchema)),
  profitLoss: Schema.optional(ProfitLossConfigSchema),
  milestones: Schema.optional(Schema.Array(MilestoneMarkerSchema)),
  segment: Schema.optional(SegmentHighlightSchema),
  tooltipMode: Schema.optional(Schema.Literals(['default', 'animate', 'static', 'none'])),
  tooltipValuePrefix: Schema.optional(Schema.String),
});

export type AdvancedLineAnnotationOptions = typeof AdvancedLineAnnotationPropsSchema.Type;

export const AdvancedLineLoadingPropsSchema = Schema.Struct({
  title: Schema.String,
  loadingStyle: Schema.optional(Schema.Literals(['pulse', 'sweep'])),
  label: Schema.optional(Schema.String),
  aspectRatio: Schema.optional(AnnotationAspectSchema),
});

export type AdvancedLineLoadingOptions = typeof AdvancedLineLoadingPropsSchema.Type;

export const PatternSwatchKindSchema = Schema.Literals([
  'lines',
  'circles',
  'waves',
  'hexagons',
  'path',
]);
export type PatternSwatchKind = typeof PatternSwatchKindSchema.Type;

export type PatternSwatchItem = {
  readonly id: string;
  readonly label: string;
  readonly kind: PatternSwatchKind;
  readonly color: string;
};

export type AdvancedLinePatternSwatchesOptions = {
  readonly items: ReadonlyArray<PatternSwatchItem>;
};

export const chartPalette = {
  primary: '#60a5fa',
  secondary: '#a78bfa',
  tertiary: '#34d399',
  accent: '#fbbf24',
  coral: '#f87171',
  cyan: '#38bdf8',
  profit: '#22c55e',
  loss: '#ef4444',
} as const;
