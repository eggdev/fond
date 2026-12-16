import * as BlockAnalytics from '@repo/design-system/ui/block-analytics';
import * as BlockJourneyFlowData from '@repo/design-system/ui/block-journey-flow-data';
import { journeyFlowLabels } from '@repo/design-system/ui/block-journey-flow-options';
import type { BlockJourneyFlowOptions } from '@repo/design-system/ui/block-journey-flow-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockJourneyFlowMessage = UiSchema.TaggedEnum({
  PickedChannel: { value: Schema.String },
  Hovered: { hit: Schema.String },
  Clicked: { hit: Schema.String },
  Focused: {},
  Blurred: {},
  Key: { key: Schema.String },
  Retried: {},
});

const BlockJourneyFlowEvents = UiSchema.TaggedEnum({
  ChannelChanged: { channel: Schema.String },
  RetryAsked: {},
});

export const blockJourneyFlowSpec = {
  name: 'DesignSystemBlockJourneyFlow',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    title: Schema.String,
    subtitle: Schema.String,
    channels: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        counts: Schema.Array(Schema.Number),
      }),
    ),
    steps: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        name: Schema.String,
        verb: Schema.String,
        drop: Schema.optional(
          Schema.Struct({
            id: Schema.String,
            name: Schema.String,
            lead: Schema.String,
            place: Schema.String,
          }),
        ),
      }),
    ),
    diagramLabel: Schema.String,
    defaultChannel: Schema.String,
    ...BlockAnalytics.blockStatusProps,
  }),
  model: Schema.Struct({
    channel: Schema.String,
    hover: Schema.String,
    focused: Schema.Boolean,
    active: Schema.String,
    pinned: Schema.String,
  }),
  message: BlockJourneyFlowMessage,
  events: BlockJourneyFlowEvents,
} as const;

type Props = typeof blockJourneyFlowSpec.props.Type;
const definition = Component.define(blockJourneyFlowSpec);
const Message = BlockJourneyFlowMessage;

export type BlockJourneyFlowModel = (typeof blockJourneyFlowSpec)['model']['Type'];

type Update = Component.Update<
  BlockJourneyFlowModel,
  typeof Message.Type,
  typeof BlockJourneyFlowEvents.Type,
  Props
>;

const journeyFor = (props: Props) =>
  BlockJourneyFlowData.journeyOf(
    props,
    BlockAnalytics.withLabels(journeyFlowLabels, props.labels),
    props.locale,
  );

/** `all`, or the channel when the props have it. */
const channelOr = (props: Props, id: string) =>
  props.channels.some((c) => c.id === id) ? id : 'all';

const NEXT: Readonly<globalThis.Record<string, number>> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
};

export const blockJourneyFlowState = {
  init: definition.init(($) => ({
    channel: channelOr($.props, $.props.defaultChannel),
    hover: '',
    focused: false,
    active: '',
    pinned: '',
  })),
  update: ($: Update, message: typeof Message.Type) =>
    Message.match(message, {
      PickedChannel: ({ value }) => {
        const channel = channelOr($.props, value);
        return $.evolve({ channel, pinned: '' }).emit(
          BlockJourneyFlowEvents.ChannelChanged({ channel }),
        );
      },
      Hovered: ({ hit }) => $.evolve({ hover: hit }),
      Clicked: ({ hit }) => $.evolve({ pinned: $.model.pinned === hit ? '' : hit, active: hit }),
      Focused: () =>
        $.evolve({
          focused: true,
          active:
            $.model.active === '' ? (journeyFor($.props).journeyOptions[0] ?? '') : $.model.active,
        }),
      Blurred: () => $.evolve({ focused: false }),
      Key: ({ key }) => {
        if (key === 'Escape') {
          return $.evolve({ pinned: '', active: '', hover: '' });
        }
        if (key === 'Enter' || key === ' ') {
          return $.evolve({ pinned: $.model.pinned === $.model.active ? '' : $.model.active });
        }
        const options = journeyFor($.props).journeyOptions;
        const at = Math.max(0, options.indexOf($.model.active));
        let next = at + (NEXT[key] ?? 0);
        if (key === 'Home') {
          next = 0;
        } else if (key === 'End') {
          next = options.length - 1;
        }
        const clamped = Math.min(options.length - 1, Math.max(0, next));
        return $.evolve({ active: options[clamped] ?? '', hover: '' });
      },
      Retried: () => $.emit(BlockJourneyFlowEvents.RetryAsked()),
    }),
};

/** What `BlockJourneyFlow(h, options)` hands the component as props. */
export const blockJourneyFlowProps = <M>(options: BlockJourneyFlowOptions<M>): Props => ({
  ...(options.className === undefined ? {} : { className: options.className }),
  title: options.title,
  subtitle: options.subtitle ?? '',
  channels: options.channels,
  steps: options.steps,
  diagramLabel: options.diagramLabel,
  defaultChannel: options.defaultChannel ?? 'all',
  ...BlockAnalytics.statusProps(options),
});

/** The options' callbacks, bound to the component's events. */
export const blockJourneyFlowEmit = <M>(options: BlockJourneyFlowOptions<M>) => ({
  ChannelChanged: ({ channel }: { readonly channel: string }) => options.onChannelChange?.(channel),
  RetryAsked: () => options.onRetry?.(),
});

export function blockJourneyFlowView(props: Props, model: BlockJourneyFlowModel) {
  const labels = BlockAnalytics.withLabels(journeyFlowLabels, props.labels);
  const j = BlockJourneyFlowData.journeyOf(props, labels, props.locale);
  const tab = channelOr(props, model.channel);
  let trace = '';
  if (model.hover !== '') {
    trace = model.hover;
  } else if (model.focused && model.active !== '') {
    trace = model.active;
  } else if (model.pinned !== '') {
    trace = model.pinned;
  } else if (tab !== 'all') {
    trace = `c:${tab}`;
  }
  const tracedChannel = trace.startsWith('c:') ? j.findChannelId(trace.slice(2)) : undefined;
  const kpiChannel = tracedChannel ?? (tab === 'all' ? undefined : tab);
  const counts = kpiChannel === undefined ? j.totals : (j.channels[kpiChannel]?.steps ?? []);
  const reached = counts[0] ?? 0;
  const finished = counts[j.last] ?? 0;
  const channelOptions = [
    { value: 'all', label: labels.all },
    ...props.channels.map((c) => ({ value: c.id, label: c.name })),
  ];
  const isEmpty = props.channels.length === 0 || props.steps.length === 0;
  return { labels, j, tab, trace, tracedChannel, reached, finished, channelOptions, isEmpty };
}
