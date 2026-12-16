import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockCohortRetentionData from '@repo/design-system/ui/block-cohort-retention-data';
import { cohortRetentionLabels } from '@repo/design-system/ui/block-cohort-retention-options';
import type { BlockCohortRetentionOptions } from '@repo/design-system/ui/block-cohort-retention-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockCohortRetentionModel = Schema.Struct({
  segment: Schema.String,
  view: Schema.String,
  cohort: Schema.Number,
  month: Schema.Number,
  heatCohort: Schema.Number,
  heatMonth: Schema.Number,
});

export type BlockCohortRetentionModelType = typeof BlockCohortRetentionModel.Type;

export const BlockCohortRetentionMessage = UiSchema.TaggedEnum({
  PickedSegment: { id: Schema.String },
  PickedView: { id: Schema.String },
  CurveFocus: { cohort: Schema.Number, month: Schema.Number },
  CurveMoved: { dCohort: Schema.Number, dMonth: Schema.Number },
  CurveLeft: {},
  CellFocused: { cohort: Schema.Number, month: Schema.Number },
  Retried: {},
});

const BlockCohortRetentionEvents = UiSchema.TaggedEnum({
  SegmentChanged: { segment: Schema.String },
  RetryAsked: {},
});

export type BlockCohortRetentionMessageType = typeof BlockCohortRetentionMessage.Type;

export const blockCohortRetentionSpec = {
  name: 'BlockCohortRetention',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    cohorts: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        label: Schema.String,
        size: Schema.Number,
        kept: Schema.Array(Schema.Number),
      }),
    ),
    segments: Schema.Array(Schema.Struct({ value: Schema.String, label: Schema.String })),
    segment: Schema.optional(Schema.String),
    defaultSegment: Schema.String,
    defaultView: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: BlockCohortRetentionModel,
  message: BlockCohortRetentionMessage,
  events: BlockCohortRetentionEvents,
} as const;

type Props = typeof blockCohortRetentionSpec.props.Type;

const definition = Component.define(blockCohortRetentionSpec);

type Update = Component.Update<
  BlockCohortRetentionModelType,
  BlockCohortRetentionMessageType,
  typeof BlockCohortRetentionEvents.Type,
  Props
>;

export const blockCohortRetentionState = {
  init: definition.init(($) => ({
    segment: $.props.defaultSegment,
    view: $.props.defaultView,
    cohort: -1,
    month: -1,
    heatCohort: -1,
    heatMonth: -1,
  })),
  update: ($: Update, message: BlockCohortRetentionMessageType) =>
    BlockCohortRetentionMessage.match(message, {
      PickedSegment: ({ id }) =>
        $.evolve({ segment: id }).emit(BlockCohortRetentionEvents.SegmentChanged({ segment: id })),
      PickedView: ({ id }) => $.evolve({ view: id, cohort: -1, month: -1 }),
      CurveFocus: ({ cohort, month }) =>
        $.model.cohort === cohort && $.model.month === month
          ? $.model
          : $.evolve({ cohort, month }),
      CurveMoved: ({ dCohort, dMonth }) => {
        const { cohorts } = $.props;
        const cohort =
          $.model.cohort < 0
            ? 0
            : BlockCohortRetentionData.clamp($.model.cohort + dCohort, 0, cohorts.length - 1);
        const reach = (cohorts[cohort]?.kept.length ?? 1) - 1;
        const month =
          $.model.month < 0 ? 1 : BlockCohortRetentionData.clamp($.model.month + dMonth, 0, reach);
        return $.evolve({ cohort, month: Math.min(month, reach) });
      },
      CurveLeft: () => ($.model.cohort < 0 ? $.model : $.evolve({ cohort: -1, month: -1 })),
      CellFocused: ({ cohort, month }) => $.evolve({ heatCohort: cohort, heatMonth: month }),
      Retried: () => $.emit(BlockCohortRetentionEvents.RetryAsked()),
    }),
};

/** What `BlockCohortRetention(h, options)` hands the component as props. */
export const blockCohortRetentionProps = <M>(options: BlockCohortRetentionOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  cohorts: options.cohorts,
  segments: options.segments,
  ...(options.segment === undefined ? {} : { segment: options.segment }),
  defaultSegment: options.defaultSegment ?? options.segments[0]?.value ?? '',
  defaultView: options.defaultView ?? 'heatmap',
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockCohortRetentionEmit = <M>(options: BlockCohortRetentionOptions<M>) => ({
  SegmentChanged: ({ segment }: { segment: string }) => options.onSegmentChange?.(segment),
  RetryAsked: () => options.onRetry?.(),
});

export function blockCohortRetentionView(props: Props, model: BlockCohortRetentionModelType) {
  const { cohorts } = props;
  const labels = BlockAnalytics.withLabels(cohortRetentionLabels, props.labels);
  const int = BlockAnalytics.count(props.locale);
  const pct = BlockAnalytics.percent(props.locale);
  const whole = BlockAnalytics.percent(props.locale, 0);
  const plural = new Intl.PluralRules(props.locale);
  const months = BlockCohortRetentionData.monthsOf(cohorts);
  const segment = props.segment ?? model.segment;
  const segmentLabel = props.segments.find((s) => s.value === segment)?.label ?? '';
  const stats = [1, 3, 6].map((m) => {
    const after = BlockCohortRetentionData.afterMonths(cohorts, m);
    return {
      m,
      label: BlockAnalytics.fill(plural.select(m) === 'one' ? labels.afterOne : labels.afterMany, {
        n: String(m),
      }),
      pctText: after.size === 0 ? labels.notReached : pct(after.pct),
      sub:
        after.size === 0
          ? ''
          : BlockAnalytics.fill(labels.ofSize, { kept: int(after.kept), size: int(after.size) }),
    };
  });

  let best = 0;
  for (let i = 0; i < cohorts.length; i++) {
    if (
      cohorts[i]?.kept[3] !== undefined &&
      BlockCohortRetentionData.pctOf(cohorts, i, 3) >
        BlockCohortRetentionData.pctOf(cohorts, best, 3)
    ) {
      best = i;
    }
  }
  const headline = cohorts.every((c) => c.kept[3] === undefined)
    ? ''
    : BlockAnalytics.fill(labels.headline, {
        cohort: cohorts[best]?.label ?? '',
        pct: pct(BlockCohortRetentionData.pctOf(cohorts, best, 3)),
        months: '3',
      });

  const curveFocused =
    model.cohort >= 0 && model.month >= 0 && cohorts[model.cohort]?.kept[model.month] !== undefined;
  const heatFocused =
    model.heatCohort >= 0 &&
    model.heatMonth >= 0 &&
    cohorts[model.heatCohort]?.kept[model.heatMonth] !== undefined;

  const summaryFor = (cohort: number, month: number) => {
    const c = cohorts[cohort];
    const counts = { kept: int(c?.kept[month] ?? 0), size: int(c?.size ?? 0) };
    return {
      title: BlockAnalytics.fill(labels.cohortTitle, { cohort: c?.label ?? '' }),
      month: String(month),
      pctText: pct(BlockCohortRetentionData.pctOf(cohorts, cohort, month)),
      clinicsText: BlockAnalytics.fill(labels.ofSize, counts),
      keptText: BlockAnalytics.fill(labels.keptOf, counts),
    };
  };
  const cellLabel = (cohort: number, month: number) => {
    const c = cohorts[cohort];
    return BlockAnalytics.fill(labels.cellLabel, {
      cohort: c?.label ?? '',
      month: String(month),
      pct: pct(BlockCohortRetentionData.pctOf(cohorts, cohort, month)),
      kept: int(c?.kept[month] ?? 0),
      size: int(c?.size ?? 0),
    });
  };

  return {
    labels,
    int,
    whole,
    cohorts,
    months,
    segment,
    stats,
    headline,
    curveFocused,
    heatFocused,
    summaryFor,
    cellLabel,
    gridLabel: BlockAnalytics.fill(labels.gridLabel, { segment: segmentLabel }),
    views: [
      { value: 'heatmap', label: labels.heatmap },
      { value: 'curves', label: labels.curves },
    ],
  };
}
export type CohortView = ReturnType<typeof blockCohortRetentionView>;
