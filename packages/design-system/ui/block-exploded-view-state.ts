import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockExplodedViewData from '@repo/design-system/ui/block-exploded-view-data';
import { explodedViewLabels } from '@repo/design-system/ui/block-exploded-view-options';
import type { BlockExplodedViewOptions } from '@repo/design-system/ui/block-exploded-view-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockExplodedViewModel = Schema.Struct({
  step: Schema.Number,
  focus: Schema.Number,
  requestN: Schema.Number,
  requestP: Schema.Number,
  focusToken: Schema.Number,
  focusSelector: Schema.String,
});
export type BlockExplodedViewModel = typeof BlockExplodedViewModel.Type;

export const BlockExplodedViewMessage = UiSchema.TaggedEnum({
  Scrolled: { step: Schema.Number, focus: Schema.Number },
  StepChosen: { step: Schema.Number, focus: Schema.Boolean },
  LayerChosen: { layer: Schema.Number },
  Scrubbed: { p: Schema.Number },
  Retried: {},
});

const BlockExplodedViewEvents = UiSchema.TaggedEnum({
  StepChanged: { step: Schema.Number },
  RetryAsked: {},
});
export type BlockExplodedViewMessage = typeof BlockExplodedViewMessage.Type;

export const blockExplodedViewSpec = {
  name: 'BlockExplodedView',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    screen: Schema.Struct({
      clock: Schema.String,
      place: Schema.String,
      periods: Schema.Tuple([Schema.String, Schema.String]),
      totalLabel: Schema.String,
      total: Schema.Number,
      bars: Schema.Array(Schema.Struct({ label: Schema.String, value: Schema.Number })),
      items: Schema.Array(
        Schema.Struct({
          id: Schema.String,
          who: Schema.String,
          what: Schema.String,
          amount: Schema.Number,
        }),
      ),
      notice: Schema.String,
    }),
    currency: Schema.String,
    steps: Schema.Array(Schema.Struct({ label: Schema.String, text: Schema.String })),
    layers: Schema.Array(Schema.Struct({ name: Schema.String, blurb: Schema.String })),
    ...BlockAnalytics.blockStatusProps,
  }),
  model: BlockExplodedViewModel,
  message: BlockExplodedViewMessage,
  events: BlockExplodedViewEvents,
} as const;

type Props = typeof blockExplodedViewSpec.props.Type;
type Update = Component.Update<
  BlockExplodedViewModel,
  BlockExplodedViewMessage,
  typeof BlockExplodedViewEvents.Type,
  Props
>;

const definition = Component.define(blockExplodedViewSpec);

const blockExplodedViewStateRaw = {
  init: definition.init((): BlockExplodedViewModel => ({
    step: 0,
    focus: -1,
    requestN: 0,
    requestP: 0,
    focusToken: 0,
    focusSelector: '',
  })),
  update: ($: Update, message: BlockExplodedViewMessage) =>
    BlockExplodedViewMessage.match(message, {
      Scrolled: ({ step, focus }) => $.evolve({ step, focus }),
      StepChosen: ({ step, focus }) =>
        $.evolve({
          step,
          requestN: $.model.requestN + 1,
          requestP: BlockExplodedViewData.STEP_AT[step] ?? 0,
          ...(focus
            ? { focusToken: $.model.focusToken + 1, focusSelector: `[data-step="${step}"]` }
            : {}),
        }).emit(BlockExplodedViewEvents.StepChanged({ step })),
      LayerChosen: ({ layer }) =>
        $.evolve({
          requestN: $.model.requestN + 1,
          requestP: BlockExplodedViewData.LAYER_AT[layer] ?? 0,
        }),
      Scrubbed: ({ p }) => $.evolve({ requestP: BlockExplodedViewData.explodedClamp(p, 0, 1) }),
      Retried: () => $.emit(BlockExplodedViewEvents.RetryAsked()),
    }),
};

/** What `BlockExplodedView(h, options)` hands the component as props. */
export const blockExplodedViewProps = <M>(options: BlockExplodedViewOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  screen: options.screen,
  currency: options.currency,
  steps: options.steps,
  layers: options.layers,
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockExplodedViewEmit = <M>(options: BlockExplodedViewOptions<M>) => ({
  StepChanged: ({ step }: { readonly step: number }) => options.onStepChange?.(step),
  RetryAsked: () => options.onRetry?.(),
});

/** What a view draws from the props and model: the words, the money and the bar heights. */
export function blockExplodedViewView(props: Props, model: BlockExplodedViewModel) {
  const labels = BlockAnalytics.withLabels(explodedViewLabels, props.labels);
  const money = new Intl.NumberFormat(props.locale, {
    style: 'currency',
    currency: props.currency,
    maximumFractionDigits: 0,
  });
  const { bars } = props.screen;
  const top = Math.max(1, ...bars.map((b) => b.value));
  return {
    labels,
    current: props.steps[model.step] ?? props.steps[0] ?? { label: '', text: '' },
    total: money.format(props.screen.total),
    amount: (n: number) => money.format(n),
    /** A bar's height, from 0 to 80, so the tallest leaves room for its label. */
    heights: bars.map((b) => (b.value / top) * 80),
    isEmpty: bars.length === 0 && props.screen.items.length === 0,
    lastStep: Math.max(0, props.steps.length - 1),
  };
}

export const blockExplodedViewState = blockExplodedViewStateRaw;
