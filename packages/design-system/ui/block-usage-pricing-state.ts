import * as BlockUsagePricingData from '@repo/design-system/ui/block-usage-pricing-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockUsagePricingMessage = UiSchema.TaggedEnum({
  ChangedSeats: { value: Schema.Number },
  ChangedBookings: { index: Schema.Number },
  ChangedPeriod: { yearly: Schema.Boolean },
});

export const blockUsagePricingSpec = {
  name: 'DesignSystemBlockUsagePricing',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    seats: Schema.Number,
    bookingIndex: Schema.Number,
    yearly: Schema.Boolean,
  }),
  message: BlockUsagePricingMessage,
} as const;

const definition = Component.define(blockUsagePricingSpec);
const Message = BlockUsagePricingMessage;

const state = {
  init: definition.init(() => ({
    seats: 6,
    bookingIndex: 5,
    yearly: false,
  })),
  update: definition.update({
    ChangedSeats: ($, { value }) =>
      $.evolve({
        seats: Math.min(BlockUsagePricingData.MAX_PRACTITIONERS, Math.max(1, Math.round(value))),
      }),
    ChangedBookings: ($, { index }) =>
      $.evolve({
        bookingIndex: Math.min(
          BlockUsagePricingData.BOOKING_STOPS.length - 1,
          Math.max(0, Math.round(index)),
        ),
      }),
    ChangedPeriod: ($, { yearly }) => $.evolve({ yearly }),
  }),
};

type Model = typeof blockUsagePricingSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockUsagePricingSpec.props.Type
>;

const blockUsagePricingStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

const bookingPos = (index: number) =>
  (index / (BlockUsagePricingData.BOOKING_STOPS.length - 1)) * 100;

/** Derived view model for `BlockUsagePricing`, shared by web and native. */
export function blockUsagePricingView(model: Model) {
  const bookings =
    BlockUsagePricingData.BOOKING_STOPS[model.bookingIndex] ??
    BlockUsagePricingData.BOOKING_STOPS[0];
  const quote = BlockUsagePricingData.quoteFor(model.seats, bookings, model.yearly);
  const spec = BlockUsagePricingData.PLAN_SPECS[quote.plan.id];
  const planIndex = Math.max(
    0,
    BlockUsagePricingData.PLANS.findIndex((p) => p.id === quote.plan.id),
  );
  const previousPlan = planIndex > 0 ? BlockUsagePricingData.PLANS[planIndex - 1] : quote.plan;
  const capPlan = Number.isFinite(quote.plan.cap) ? quote.plan : (previousPlan ?? quote.plan);
  const capPos = ((capPlan.cap - 1) / (BlockUsagePricingData.MAX_PRACTITIONERS - 1)) * 100;
  return {
    bookings,
    quote,
    spec,
    planIndex,
    capPlan,
    capPos,
    bookingPos,
    reason: BlockUsagePricingData.quoteReason(quote, bookings),
  };
}

type BlockUsagePricingStateUpdate = Component.Update<
  typeof blockUsagePricingSpec.model.Type,
  typeof blockUsagePricingSpec.message.Type,
  never,
  typeof blockUsagePricingSpec.props.Type
>;

export const blockUsagePricingState = {
  ...blockUsagePricingStateRaw,
  update: ($: BlockUsagePricingStateUpdate, message: typeof blockUsagePricingSpec.message.Type) =>
    blockUsagePricingStateRaw.update($, message),
};
