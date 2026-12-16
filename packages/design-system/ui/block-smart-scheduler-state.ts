import * as BlockSmartSchedulerData from '@repo/design-system/ui/block-smart-scheduler-data';
import { parseSentence } from '@repo/design-system/ui/block-smart-scheduler-parse';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const WORK_TICK_MS = 300;
export const COPIED_MS = 1600;

const GuestSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  initials: Schema.String,
  color: Schema.Number,
  linked: Schema.Boolean,
});

const ParsedSchema = Schema.Struct({
  minutes: Schema.Number,
  guests: Schema.Array(GuestSchema),
  days: Schema.Array(Schema.Number),
  rangeLabel: Schema.String,
  from: Schema.Number,
  to: Schema.Number,
  windowLabel: Schema.String,
  noun: Schema.String,
});

const SuggestionSchema = Schema.Struct({
  day: Schema.Number,
  start: Schema.Number,
  kind: Schema.Literals(['best', 'buffered', 'free', 'conflict']),
  conflicts: Schema.Array(Schema.String),
});

export const BlockSmartSchedulerMessage = UiSchema.TaggedEnum({
  Edited: { value: Schema.String },
  Submitted: {},
  Tick: {},
  Picked: { index: Schema.Number },
  Stepped: { delta: Schema.Number },
  Drafted: {},
  Edited2: { value: Schema.String },
  Copied: {},
  WentBack: {},
  Sent: {},
  Restarted: {},
});

export const blockSmartSchedulerSpec = {
  name: 'DesignSystemBlockSmartScheduler',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    text: Schema.String,
    phase: Schema.Literals(['idle', 'working', 'done']),
    tick: Schema.Number,
    parsed: Schema.NullOr(ParsedSchema),
    suggestions: Schema.Array(SuggestionSchema),
    chosen: Schema.Number,
    invite: Schema.Literals(['none', 'draft', 'sent']),
    title: Schema.String,
    copied: Schema.Boolean,
    copySeq: Schema.Number,
    focusSeq: Schema.Number,
    focusTarget: Schema.String,
  }),
  message: BlockSmartSchedulerMessage,
} as const;

const definition = Component.define(blockSmartSchedulerSpec);
const Message = BlockSmartSchedulerMessage;

const state = {
  init: definition.init(() => ({
    text: BlockSmartSchedulerData.DEFAULT_TEXT,
    phase: 'idle' as const,
    tick: 0,
    parsed: null,
    suggestions: [],
    chosen: 0,
    invite: 'none' as const,
    title: 'Evening rota check-in',
    copied: false,
    copySeq: 0,
    focusSeq: 0,
    focusTarget: '',
  })),
  update: definition.update({
    Edited: ($, { value }) => $.evolve({ text: value }),
    Edited2: ($, { value }) => $.evolve({ title: value }),
    Submitted: ($) => {
      if ($.model.phase === 'working') {
        return $.model;
      }
      const parsed = parseSentence(
        $.model.text.trim() === '' ? BlockSmartSchedulerData.PLACEHOLDER : $.model.text,
      );
      return $.evolve({
        phase: 'working',
        tick: 0,
        parsed,
        suggestions: BlockSmartSchedulerData.suggestTimes(parsed),
        chosen: 0,
        invite: 'none',
        copied: false,
      });
    },
    Tick: ($) => {
      if ($.model.phase === 'working') {
        const tick = $.model.tick + 1;
        return $.evolve(
          tick >= BlockSmartSchedulerData.WORK_TICKS ? { tick, phase: 'done' } : { tick },
        );
      }
      return $.model.copied ? $.evolve({ copied: false }) : $.model;
    },
    Picked: ($, { index }) => $.evolve({ chosen: index }),
    Stepped: ($, { delta }) => {
      const n = $.model.suggestions.length;
      if (n === 0) {
        return $.model;
      }
      const chosen = ((($.model.chosen + delta) % n) + n) % n;
      return $.evolve({
        chosen,
        focusSeq: $.model.focusSeq + 1,
        focusTarget: `slot-${chosen}`,
      });
    },
    Drafted: ($) =>
      $.evolve({ invite: 'draft', focusSeq: $.model.focusSeq + 1, focusTarget: 'title' }),
    Copied: ($) => $.evolve({ copied: true, copySeq: $.model.copySeq + 1 }),
    WentBack: ($) =>
      $.evolve({
        invite: 'none',
        focusSeq: $.model.focusSeq + 1,
        focusTarget: `slot-${$.model.chosen}`,
      }),
    Sent: ($) => $.evolve({ invite: 'sent' }),
    Restarted: ($) =>
      $.evolve({
        invite: 'none',
        focusSeq: $.model.focusSeq + 1,
        focusTarget: `slot-${$.model.chosen}`,
      }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.phase === 'working' &&
      Subscription.make('block-smart-scheduler-work', 'working', () =>
        Stream.tick(`${WORK_TICK_MS} millis`).pipe(Stream.as(Message.Tick())),
      ),
    model.phase !== 'working' &&
      model.copied &&
      Subscription.make('block-smart-scheduler-copied', model.copySeq, () =>
        Stream.fromEffect(Effect.sleep(`${COPIED_MS} millis`)).pipe(Stream.as(Message.Tick())),
      ),
  ]),
};

type Model = typeof blockSmartSchedulerSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockSmartSchedulerSpec.props.Type
>;

const blockSmartSchedulerStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

type BlockSmartSchedulerStateUpdate = Component.Update<
  typeof blockSmartSchedulerSpec.model.Type,
  typeof blockSmartSchedulerSpec.message.Type,
  never,
  typeof blockSmartSchedulerSpec.props.Type
>;

export const blockSmartSchedulerState = {
  ...blockSmartSchedulerStateRaw,
  update: (
    $: BlockSmartSchedulerStateUpdate,
    message: typeof blockSmartSchedulerSpec.message.Type,
  ) => blockSmartSchedulerStateRaw.update($, message),
};
