import { modelSlot } from '@repo/design-system/ui/block-ai-options';
import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import { blockModelPickerLabels } from '@repo/design-system/ui/block-model-picker-options';
import type { BlockModelPickerOptions } from '@repo/design-system/ui/block-model-picker-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockModelPickerMessage = UiSchema.TaggedEnum({
  Opened: { open: Schema.Boolean },
  PickedModel: { id: Schema.String },
  PickedEffort: { id: Schema.String },
  Retried: {},
});

const Events = UiSchema.TaggedEnum({
  ModelChanged: { id: Schema.String },
  EffortChanged: { id: Schema.String },
  RetryAsked: {},
});

const modelSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  maker: Schema.String,
  blurb: Schema.String,
  contextTokens: Schema.Number,
  inputPrice: Schema.Number,
  outputPrice: Schema.Number,
});

export const blockModelPickerSpec = {
  name: 'DesignSystemBlockModelPicker',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    models: Schema.Array(modelSchema),
    efforts: Schema.Array(
      Schema.Struct({ id: Schema.String, label: Schema.String, note: Schema.String }),
    ),
    modelId: Schema.String,
    effort: Schema.String,
    currency: Schema.String,
    note: Schema.String,
    pending: Schema.Boolean,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({ open: Schema.Boolean }),
  message: BlockModelPickerMessage,
  events: Events,
} as const;

type Props = typeof blockModelPickerSpec.props.Type;
type Model = typeof blockModelPickerSpec.model.Type;
type Message = typeof BlockModelPickerMessage.Type;
type Update = Component.Update<Model, Message, typeof Events.Type, Props>;

const definition = Component.define(blockModelPickerSpec);

const update = definition.update({
  Opened: ($, { open }) => $.evolve({ open }),
  // Picking a model closes the list; picking an effort leaves it open to compare.
  // While a save is in flight, neither pick acts or closes the list.
  PickedModel: ($, { id }) => {
    if ($.props.pending) {
      return $.model;
    }
    return id === $.props.modelId
      ? $.evolve({ open: false })
      : $.evolve({ open: false }).emit(Events.ModelChanged({ id }));
  },
  PickedEffort: ($, { id }) =>
    $.props.pending || id === $.props.effort ? $.model : $.emit(Events.EffortChanged({ id })),
  Retried: ($) => $.emit(Events.RetryAsked()),
});

export const blockModelPickerState = {
  init: definition.init((): Model => ({ open: false })),
  update: ($: Update, message: Message) => update($, message),
};

/** What `BlockModelPicker(h, options)` hands the component as props. */
export const blockModelPickerProps = <M>(options: BlockModelPickerOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  models: options.models,
  efforts: options.efforts,
  modelId: options.modelId,
  effort: options.effort,
  currency: options.currency ?? 'USD',
  note: options.note ?? '',
  pending: options.pending === true,
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockModelPickerEmit = <M>(options: BlockModelPickerOptions<M>) => ({
  ModelChanged: ({ id }: { readonly id: string }) => options.onModelChange?.(id),
  EffortChanged: ({ id }: { readonly id: string }) => options.onEffortChange?.(id),
  RetryAsked: () => options.onRetry?.(),
});

export type PickerStat = {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly sub: string;
};

/** What both views read: the words, the chosen model and effort, the makers and the figures. */
export function blockModelPickerView(props: Props) {
  const l = BlockAnalytics.withLabels(blockModelPickerLabels, props.labels);
  const mdl = props.models.find((m) => m.id === props.modelId) ?? props.models[0];
  const eff = props.efforts.find((e) => e.id === props.effort) ?? props.efforts[0];
  const makers = [...new Set(props.models.map((m) => m.maker))];
  const money = new Intl.NumberFormat(props.locale, {
    style: 'currency',
    currency: props.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const tokens = new Intl.NumberFormat(props.locale, { notation: 'compact' });
  const context = mdl === undefined ? '' : tokens.format(mdl.contextTokens);
  const input = mdl === undefined ? '' : money.format(mdl.inputPrice);
  const output = mdl === undefined ? '' : money.format(mdl.outputPrice);
  const effortLabel = eff?.label ?? '';
  const stats: ReadonlyArray<PickerStat> = [
    { key: 'context', label: l.context, value: context, sub: l.tokens },
    { key: 'input', label: l.input, value: input, sub: l.perMillion },
    { key: 'output', label: l.output, value: output, sub: l.perMillion },
    { key: 'effort', label: l.effort, value: effortLabel, sub: eff?.note ?? '' },
  ];
  const named = { model: mdl?.name ?? '', effort: effortLabel };
  return {
    l,
    mdl,
    eff,
    makers,
    stats,
    slotOf: (id: string) => modelSlot(props.models, id),
    trigger: BlockAnalytics.fill(l.trigger, named),
    about:
      mdl === undefined
        ? ''
        : `${BlockAnalytics.fill(l.about, { ...named, maker: mdl.maker })} ${mdl.blurb}`,
    announcement: BlockAnalytics.fill(l.announcement, { ...named, context, input, output }),
  };
}
