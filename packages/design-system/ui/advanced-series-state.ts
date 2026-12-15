import * as Scales from '@repo/design-system/ui/advanced-cartesian/scales';
import type { AdvancedSeriesChartOptions } from '@repo/design-system/ui/advanced-series-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** The chart's data, read once from the caller's rows: a timestamp per row and the values of each series. */
const Props = Schema.Struct({
  kind: Schema.Literals(['line', 'area']),
  title: Schema.String,
  times: Schema.Array(Schema.Number),
  series: Schema.Array(
    Schema.Struct({
      key: Schema.String,
      color: Schema.String,
      values: Schema.Array(Schema.Number),
    }),
  ),
  legendHoveredIndex: Schema.NullOr(Schema.Number),
});
export type AdvancedSeriesProps = typeof Props.Type;

const Model = Schema.Struct({
  /** The measured size of the plot, or 0 before the first measure. */
  width: Schema.Number,
  height: Schema.Number,
  /** The inspected row, or -1. */
  hovered: Schema.Int,
  /** The measured width of the tooltip panel, or 0 before it shows. */
  box: Schema.Number,
});
type ModelType = typeof Model.Type;

export const advancedSeriesMessages = {
  Resized: { width: Schema.Number, height: Schema.Number },
  Hovered: { index: Schema.Int },
  BoxSized: { width: Schema.Number },
} as const;
export const AdvancedSeriesMessage = UiSchema.TaggedEnum(advancedSeriesMessages);

export const advancedSeriesSpec = {
  name: 'DesignSystemAdvancedSeriesChart',
  props: Props,
  model: Model,
  message: AdvancedSeriesMessage,
};

export const advancedSeriesBehavior = {
  init: (): ModelType => ({ width: 0, height: 0, hovered: -1, box: 0 }),
  update: {
    Resized: (
      { model }: { model: ModelType },
      { width, height }: { width: number; height: number },
    ) =>
      width > 0 && height > 0 && (width !== model.width || height !== model.height)
        ? { ...model, width, height }
        : model,
    Hovered: ({ model }: { model: ModelType }, { index }: { index: number }) =>
      index === model.hovered ? model : { ...model, hovered: index },
    BoxSized: ({ model }: { model: ModelType }, { width }: { width: number }) =>
      width > 0 && width !== model.box ? { ...model, box: width } : model,
  },
};

/** The props of the chart component: rows with a valid date, in time order, with 0 for a missing value. */
export function advancedSeriesProps(options: AdvancedSeriesChartOptions): AdvancedSeriesProps {
  const xKey = options.xKey ?? 'date';
  const rows = options.data
    .map((row) => ({ row, time: Scales.dateValue(row[xKey])?.getTime() }))
    .filter((entry): entry is { row: Readonly<globalThis.Record<string, unknown>>; time: number } =>
      Number.isFinite(entry.time),
    )
    .toSorted((a, b) => a.time - b.time);
  return {
    kind: options.kind,
    title: options.title,
    times: rows.map((entry) => entry.time),
    series: options.series.map((series) => ({
      key: series.key,
      color: series.color,
      values: rows.map(({ row }) => {
        const value = row[series.key];
        return typeof value === 'number' && Number.isFinite(value) ? value : 0;
      }),
    })),
    legendHoveredIndex: options.legendHoveredIndex ?? null,
  };
}
