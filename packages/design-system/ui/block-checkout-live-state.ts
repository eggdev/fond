import * as BlockCheckoutLiveData from '@repo/design-system/ui/block-checkout-live-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockCheckoutLiveMessage = UiSchema.TaggedEnum({
  PickedPeriod: { period: Schema.Literals(['monthly', 'yearly']) },
  PickedPlan: { plan: Schema.String },
  ChangedSeats: { seats: Schema.Number },
  ToggledAddon: { id: Schema.String, on: Schema.Boolean },
  OpenedCoupon: {},
  EditedCoupon: { value: Schema.String },
  AppliedCoupon: {},
  RemovedCoupon: {},
  EditedEmail: { value: Schema.String },
  Paid: { method: Schema.String },
  Reset: {},
});

const Message = BlockCheckoutLiveMessage;

export const blockCheckoutLiveSpec = {
  name: 'DesignSystemBlockCheckoutLive',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    period: Schema.Literals(['monthly', 'yearly']),
    plan: Schema.String,
    seats: Schema.Number,
    addons: Schema.Array(Schema.String),
    couponOpen: Schema.Boolean,
    couponDraft: Schema.String,
    couponError: Schema.NullOr(Schema.String),
    coupon: Schema.NullOr(Schema.String),
    email: Schema.String,
    emailError: Schema.Boolean,
    paidWith: Schema.NullOr(Schema.String),
  }),
  message: Message,
} as const;

const definition = Component.define(blockCheckoutLiveSpec);

const blockCheckoutLiveStateRaw = {
  init: definition.init(() => ({
    period: 'yearly' as const,
    plan: 'practice',
    seats: 8,
    addons: ['support'],
    couponOpen: false,
    couponDraft: '',
    couponError: null,
    coupon: null,
    email: 'accounts@harbourstreet.example',
    emailError: false,
    paidWith: null,
  })),
  update: definition.update({
    PickedPeriod: ($, { period }) => $.evolve({ period }),
    PickedPlan: ($, { plan }) => {
      const picked = BlockCheckoutLiveData.PLANS.find((p) => p.id === plan);
      if (picked === undefined) {
        return $.model;
      }
      return $.evolve({ plan, seats: Math.min($.model.seats, picked.maxSeats) });
    },
    ChangedSeats: ($, { seats }) => {
      const plan = BlockCheckoutLiveData.PLANS.find((p) => p.id === $.model.plan) ?? {
        id: 'practice',
        name: 'Practice',
        monthly: 24,
        blurb: 'Check-in and room calendars',
        maxSeats: 25,
      };
      return $.evolve({ seats: Math.max(1, Math.min(plan.maxSeats, Math.round(seats))) });
    },
    ToggledAddon: ($, { id, on }) =>
      $.evolve({
        addons: on
          ? [...$.model.addons.filter((a) => a !== id), id]
          : $.model.addons.filter((a) => a !== id),
      }),
    OpenedCoupon: ($) => $.evolve({ couponOpen: true }),
    EditedCoupon: ($, { value }) => $.evolve({ couponDraft: value, couponError: null }),
    AppliedCoupon: ($) => {
      const code = $.model.couponDraft.trim().toUpperCase();
      if (BlockCheckoutLiveData.COUPONS[code] === undefined) {
        return $.evolve({
          couponError:
            code === ''
              ? 'Enter a coupon code.'
              : 'That coupon is not valid. Check it and try again.',
        });
      }
      return $.evolve({ coupon: code, couponOpen: false, couponDraft: '', couponError: null });
    },
    RemovedCoupon: ($) => $.evolve({ coupon: null }),
    EditedEmail: ($, { value }) => $.evolve({ email: value, emailError: false }),
    Paid: ($, { method }) =>
      /^\S+@\S+\.\S+$/u.test($.model.email.trim())
        ? $.evolve({ paidWith: method })
        : $.evolve({ emailError: true }),
    Reset: ($) => $.evolve({ paidWith: null }),
  }),
};

export type BlockCheckoutLiveModel = typeof blockCheckoutLiveSpec.model.Type;

export function blockCheckoutLiveView(model: BlockCheckoutLiveModel) {
  return BlockCheckoutLiveData.computeOrder({
    period: model.period,
    plan: model.plan,
    seats: model.seats,
    addons: model.addons,
    coupon: model.coupon,
  });
}

type BlockCheckoutLiveStateUpdate = Component.Update<
  typeof blockCheckoutLiveSpec.model.Type,
  typeof blockCheckoutLiveSpec.message.Type,
  never,
  typeof blockCheckoutLiveSpec.props.Type
>;

export const blockCheckoutLiveState = {
  ...blockCheckoutLiveStateRaw,
  update: ($: BlockCheckoutLiveStateUpdate, message: typeof blockCheckoutLiveSpec.message.Type) =>
    blockCheckoutLiveStateRaw.update($, message),
};
