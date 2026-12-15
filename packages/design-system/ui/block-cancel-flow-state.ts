import * as AgentKit from '@repo/design-system/ui/agent-kit';
import { defaultCancelHoldMs } from '@repo/design-system/ui/block-cancel-flow-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const CancelMessage = UiSchema.TaggedEnum({
  PickedReason: { id: Schema.String },
  Continued: {},
  WentBack: {},
  AcceptedOffer: {},
  PickedPause: { months: Schema.Number },
  EditedNote: { value: Schema.String },
  Exported: {},
  HoldStarted: {},
  HoldEnded: {},
  HoldDone: {},
  Restarted: {},
});

const Message = CancelMessage;

export const cancelSpec = {
  name: 'DesignSystemBlockCancelFlow',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    holdMs: Schema.optional(Schema.Number),
  }),
  model: Schema.Struct({
    step: Schema.Number,
    reason: Schema.String,
    accepted: Schema.Boolean,
    pauseMonths: Schema.Number,
    note: Schema.String,
    exported: Schema.Boolean,
    holding: Schema.Boolean,
    cancelled: Schema.Boolean,
  }),
  message: Message,
} as const;

export type CancelModel = typeof cancelSpec.model.Type;
const definition = Component.define(cancelSpec);

const fresh = (): CancelModel => ({
  step: 0,
  reason: '',
  accepted: false,
  pauseMonths: 2,
  note: '',
  exported: false,
  holding: false,
  cancelled: false,
});

const state = {
  init: definition.init(fresh),
  update: definition.update({
    PickedReason: ($, { id }) => $.evolve({ reason: id, accepted: false, exported: false }),
    PickedPause: ($, { months }) => $.evolve({ pauseMonths: months }),
    EditedNote: ($, { value }) => $.evolve({ note: value }),
    Exported: ($) => $.evolve({ exported: true }),
    Continued: ($) =>
      $.model.step === 0 && $.model.reason === ''
        ? $.model
        : $.evolve({ step: Math.min(2, $.model.step + 1) }),
    WentBack: ($) =>
      $.evolve({
        step: Math.max(0, $.model.step - 1),
        accepted: false,
        exported: false,
        holding: false,
      }),
    AcceptedOffer: ($) => $.evolve({ accepted: true }),
    HoldStarted: ($) => ($.model.cancelled ? $.model : $.evolve({ holding: true })),
    HoldEnded: ($) => ($.model.holding ? $.evolve({ holding: false }) : $.model),
    HoldDone: ($) => ($.model.holding ? $.evolve({ holding: false, cancelled: true }) : $.model),
    Restarted: () => fresh(),
  }),
  /** One wait while the cancel button is held. It ends the moment the hold does, so a short press never cancels. */
  subscriptions: definition.subscriptions(({ model, props }) => [
    AgentKit.beatSubscription(
      'cancel-flow-hold',
      model.holding,
      [model.step],
      props.holdMs ?? defaultCancelHoldMs,
      Message.HoldDone(),
    ),
  ]),
};

type Update = Component.Update<
  CancelModel,
  typeof Message.Type,
  never,
  typeof cancelSpec.props.Type
>;

export const cancelState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};
