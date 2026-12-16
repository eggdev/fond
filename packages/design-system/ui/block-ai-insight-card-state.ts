import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiInsightCardData from '@repo/design-system/ui/block-ai-insight-card-data';
import { defaultInsightWordMs } from '@repo/design-system/ui/block-ai-insight-card-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const InsightMessage = UiSchema.TaggedEnum({
  Explained: {},
  Stopped: {},
  Hidden: {},
  Beat: {},
  Asked: { index: Schema.Number },
  /** The day under the pointer or the keyboard, or -1 for none. */
  Hovered: { index: Schema.Number },
  /** The size of the plot, which native needs to draw it. */
  Measured: { width: Schema.Number, height: Schema.Number },
});

export const insightSpec = {
  name: 'DesignSystemBlockAiInsightCard',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    wordMs: Schema.optional(Schema.Number),
    reducedMotion: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    /** idle: the chart alone. streaming, done, stopped: the explanation is open. */
    phase: Schema.Literals(['idle', 'streaming', 'done', 'stopped']),
    /** Words of the explanation that have arrived. */
    tick: Schema.Number,
    /** The follow-up question asked, or -1. */
    follow: Schema.Number,
    followTick: Schema.Number,
    followOn: Schema.Boolean,
    hover: Schema.Number,
    plotWidth: Schema.Number,
    plotHeight: Schema.Number,
  }),
  message: InsightMessage,
} as const;

export type InsightModel = typeof insightSpec.model.Type;
const definition = Component.define(insightSpec);
const Message = InsightMessage;

const closed = { follow: -1, followTick: 0, followOn: false } as const;

const state = {
  init: definition.init(() => ({
    phase: 'idle' as const,
    tick: 0,
    ...closed,
    hover: -1,
    plotWidth: 0,
    plotHeight: 0,
  })),
  update: definition.update({
    Explained: ($) => {
      if ($.model.phase === 'streaming') {
        return $.model;
      }
      return $.props.reducedMotion === true
        ? $.evolve({ phase: 'done', tick: BlockAiInsightCardData.MAIN_TOTAL, ...closed })
        : $.evolve({ phase: 'streaming', tick: 0, ...closed });
    },
    Stopped: ($) => {
      if ($.model.phase === 'streaming') {
        return $.evolve({ phase: 'stopped' });
      }
      return $.model.followOn ? $.evolve({ followOn: false }) : $.model;
    },
    Hidden: ($) => $.evolve({ phase: 'idle', tick: 0, ...closed }),
    Beat: ($) => {
      const m = $.model;
      if (m.phase === 'streaming') {
        return $.evolve(
          m.tick + 1 >= BlockAiInsightCardData.MAIN_TOTAL
            ? { tick: BlockAiInsightCardData.MAIN_TOTAL, phase: 'done' }
            : { tick: m.tick + 1 },
        );
      }
      if (m.followOn) {
        const total = BlockAiInsightCardData.FOLLOW_TOKENS[m.follow]?.length ?? 0;
        return $.evolve(
          m.followTick + 1 >= total
            ? { followTick: total, followOn: false }
            : { followTick: m.followTick + 1 },
        );
      }
      return m;
    },
    Asked: ($, { index }) => {
      if ($.model.phase !== 'done') {
        return $.model;
      }
      return $.props.reducedMotion === true
        ? $.evolve({
            follow: index,
            followTick: BlockAiInsightCardData.FOLLOW_TOKENS[index]?.length ?? 0,
            followOn: false,
          })
        : $.evolve({ follow: index, followTick: 0, followOn: true });
    },
    Hovered: ($, { index }) => ($.model.hover === index ? $.model : $.evolve({ hover: index })),
    Measured: ($, { width, height }) =>
      $.model.plotWidth === width && $.model.plotHeight === height
        ? $.model
        : $.evolve({ plotWidth: width, plotHeight: height }),
  }),
  /** The explanation's clock: one word at a time while a reply is arriving. It restarts at every word and stops the moment the reply does. */
  subscriptions: definition.subscriptions(({ model, props }) => [
    AgentKit.beatSubscription(
      'block-ai-insight-card-beat',
      model.phase === 'streaming' || model.followOn,
      [model.tick, model.followTick, model.follow],
      props.wordMs ?? defaultInsightWordMs,
      Message.Beat(),
    ),
  ]),
};

type Update = Component.Update<
  InsightModel,
  typeof Message.Type,
  never,
  typeof insightSpec.props.Type
>;
export const insightState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

const STATUS: globalThis.Record<string, string> = {
  streaming: 'Explaining why booked visits moved',
  done: 'Explanation ready',
  stopped: 'Stopped',
};

/** What a view draws from the model. */
export function insightView(model: InsightModel) {
  const streaming = model.phase === 'streaming';
  const followTokens =
    model.follow >= 0 ? (BlockAiInsightCardData.FOLLOW_TOKENS[model.follow] ?? []) : [];
  const status = STATUS[model.phase] ?? '';
  return {
    streaming,
    open: model.phase !== 'idle',
    busy: streaming || model.followOn,
    status,
    followText: followTokens.slice(0, model.followTick).join(''),
    followUp: model.follow >= 0 ? BlockAiInsightCardData.FOLLOW_UPS[model.follow] : undefined,
    /** A driver's number shows, and its marker turns into a dot, once its detail has arrived. */
    started: (i: number) =>
      model.phase !== 'idle' && BlockAiInsightCardData.wordsOf(model.tick, 1 + i * 2) > 0,
    done: (i: number) =>
      model.phase !== 'idle' && BlockAiInsightCardData.complete(model.tick, 2 + i * 2),
    askable: model.phase === 'done' && !model.followOn,
    hoverDay:
      model.hover >= 0 && model.hover < BlockAiInsightCardData.DAYS.length ? model.hover : -1,
    drivers: BlockAiInsightCardData.DRIVERS,
  };
}
