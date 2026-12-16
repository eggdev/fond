import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockHorizonChartData from '@repo/design-system/ui/block-horizon-chart-data';
import { horizonChartLabels } from '@repo/design-system/ui/block-horizon-chart-options';
import type { BlockHorizonChartOptions } from '@repo/design-system/ui/block-horizon-chart-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockHorizonChartMessage = UiSchema.TaggedEnum({
  PickedSort: { value: Schema.String },
  PickedBands: { value: Schema.String },
  Hovered: { day: Schema.Number, row: Schema.Number },
  Left: {},
  Focused: {},
  Moved: { day: Schema.Number, row: Schema.Number },
  Blurred: {},
  MeasuredPlot: { width: Schema.Number, height: Schema.Number },
  Retried: {},
});

const BlockHorizonChartEvents = UiSchema.TaggedEnum({ RetryAsked: {} });

export const blockHorizonChartSpec = {
  name: 'DesignSystemBlockHorizonChart',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    series: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        values: Schema.Array(Schema.Number),
      }),
    ),
    start: Schema.String,
    unit: Schema.String,
    seriesLabel: Schema.String,
    gridLabel: Schema.String,
    defaultSort: Schema.String,
    defaultBands: Schema.Number,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    sort: Schema.String,
    bands: Schema.Number,
    cursor: Schema.NullOr(Schema.Struct({ day: Schema.Number, row: Schema.Number })),
    plotWidth: Schema.Number,
    plotHeight: Schema.Number,
  }),
  message: BlockHorizonChartMessage,
  events: BlockHorizonChartEvents,
} as const;

type Props = typeof blockHorizonChartSpec.props.Type;
const daysOf = (props: Props) => Math.max(1, ...props.series.map((s) => s.values.length));

const definition = Component.define(blockHorizonChartSpec);
const Message = BlockHorizonChartMessage;

export type BlockHorizonChartModel = (typeof blockHorizonChartSpec.model)['Type'];

type Update = Component.Update<
  BlockHorizonChartModel,
  typeof Message.Type,
  typeof BlockHorizonChartEvents.Type,
  Props
>;

export const blockHorizonChartState = {
  init: definition.init(($) => ({
    sort: $.props.defaultSort,
    bands: $.props.defaultBands,
    cursor: null,
    plotWidth: 0,
    plotHeight: 0,
  })),
  update: ($: Update, message: typeof Message.Type) =>
    Message.match(message, {
      PickedSort: ({ value }) => $.evolve({ sort: value }),
      PickedBands: ({ value }) =>
        $.evolve({ bands: BlockHorizonChartData.clamp(Number(value) || 3, 1, 4) }),
      Hovered: ({ day, row }) => $.evolve({ cursor: { day, row } }),
      Left: () => $.evolve({ cursor: null }),
      Focused: () =>
        $.model.cursor === null
          ? $.evolve({ cursor: { day: daysOf($.props) - 1, row: 0 } })
          : $.model,
      Moved: ({ day, row }) =>
        $.evolve({
          cursor: {
            day: BlockHorizonChartData.clamp(day, 0, daysOf($.props) - 1),
            row: BlockHorizonChartData.clamp(row, 0, $.props.series.length - 1),
          },
        }),
      Blurred: () => $.evolve({ cursor: null }),
      MeasuredPlot: ({ width, height }) =>
        $.model.plotWidth === width && $.model.plotHeight === height
          ? $.model
          : $.evolve({ plotWidth: width, plotHeight: height }),
      Retried: () => $.emit(BlockHorizonChartEvents.RetryAsked()),
    }),
};

/** What `BlockHorizonChart(h, options)` hands the component as props. */
export const blockHorizonChartProps = <M>(options: BlockHorizonChartOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  series: options.series,
  start: options.start,
  unit: options.unit,
  seriesLabel: options.seriesLabel,
  gridLabel: options.gridLabel,
  defaultSort: options.defaultSort ?? 'name',
  defaultBands: options.defaultBands ?? 3,
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockHorizonChartEmit = <M>(options: BlockHorizonChartOptions<M>) => ({
  RetryAsked: () => options.onRetry?.(),
});

/** `2026-08-09` as a local date. */
const dayOf = (iso: string) => {
  const [y = 1970, m = 1, d = 1] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export function blockHorizonChartView(props: Props, model: BlockHorizonChartModel) {
  const labels = BlockAnalytics.withLabels(horizonChartLabels, props.labels);
  const int = BlockAnalytics.count(props.locale);
  const pct = BlockAnalytics.percent(props.locale, 0);
  const monthDay = new Intl.DateTimeFormat(props.locale, { month: 'short', day: 'numeric' });
  const longDay = new Intl.DateTimeFormat(props.locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const days = daysOf(props);
  const start = dayOf(props.start);
  const dateAt = (day: number) => BlockHorizonChartData.addDays(start, day);
  const rows = BlockHorizonChartData.sortedHorizonSeries(
    props.series.map(BlockHorizonChartData.withGap),
    model.sort,
  );
  const count = model.bands;
  const { cursor } = model;
  const day = cursor?.day ?? days - 1;
  const date = dateAt(day);
  const aboveCount = rows.filter((s) => (s.gap[day] ?? 0) > 0).length;
  const gapWord = (gap: number) => {
    const p = Math.round(Math.abs(gap) * 100);
    return p === 0
      ? labels.atAverage
      : BlockAnalytics.fill(gap > 0 ? labels.aboveBy : labels.belowBy, { pct: pct(p) });
  };
  const signed = (gap: number) => {
    const p = Math.round(gap * 100);
    return `${p < 0 ? '\u2212' : '+'}${pct(Math.abs(p))}`;
  };
  let high = rows[0];
  let low = rows[0];
  for (const s of rows) {
    if (high === undefined || (s.gap[day] ?? 0) > (high.gap[day] ?? 0)) {
      high = s;
    }
    if (low === undefined || (s.gap[day] ?? 0) < (low.gap[day] ?? 0)) {
      low = s;
    }
  }
  const describe = (s: (typeof rows)[number] | undefined) =>
    s === undefined
      ? ''
      : `${s.name}, ${int(s.values[day] ?? 0)} ${props.unit}, ${gapWord(s.gap[day] ?? 0)}`;
  const summary =
    rows.length === 0
      ? ''
      : BlockAnalytics.fill(labels.summary, {
          date: monthDay.format(date),
          n: String(aboveCount),
          total: String(rows.length),
          high: describe(high),
          low: describe(low),
        });
  return {
    labels,
    int,
    pct,
    signed,
    gapWord,
    days,
    dateAt,
    monthDay: (d: Date) => monthDay.format(d),
    longDay: (d: Date) => longDay.format(d),
    rows,
    count,
    cursor,
    day,
    date,
    aboveCount,
    aboveText: BlockAnalytics.fill(labels.aboveCount, {
      n: String(aboveCount),
      total: String(rows.length),
    }),
    summary,
    cursorSeries: cursor === null ? null : (rows[cursor.row] ?? null),
    crosshairX: (day / Math.max(1, days - 1)) * 100,
    sorts: [
      { value: 'name', label: labels.name },
      { value: 'peak', label: labels.peak },
      { value: 'latest', label: labels.latest },
    ],
    bandOptions: ['1', '2', '3', '4'].map((v) => ({ value: v, label: int(Number(v)) })),
  };
}
export type HorizonView = ReturnType<typeof blockHorizonChartView>;
