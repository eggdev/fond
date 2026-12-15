import * as BlockBillingOverviewData from '@repo/design-system/ui/block-billing-overview-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockBillingOverviewMessage = UiSchema.TaggedEnum({
  OpenedPlans: { plan: Schema.String },
  PickedPlan: { plan: Schema.String },
  ConfirmedPlan: {},
  ClosedPlans: {},
  OpenedCard: {},
  EditedNumber: { value: Schema.String },
  EditedExpiry: { value: Schema.String },
  EditedHolder: { value: Schema.String },
  SavedCard: {},
  ClosedCard: {},
});

export const blockBillingOverviewSpec = {
  name: 'DesignSystemBlockBillingOverview',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    plan: Schema.String,
    panel: Schema.Literals(['none', 'plans', 'card']),
    pick: Schema.String,
    last4: Schema.String,
    expiry: Schema.String,
    holder: Schema.String,
    draftNumber: Schema.String,
    draftExpiry: Schema.String,
    draftHolder: Schema.String,
    cardError: Schema.NullOr(Schema.String),
    notice: Schema.NullOr(Schema.String),
  }),
  message: BlockBillingOverviewMessage,
} as const;

const definition = Component.define(blockBillingOverviewSpec);
const Message = BlockBillingOverviewMessage;

const state = {
  init: definition.init(() => ({
    plan: 'clinic',
    panel: 'none' as const,
    pick: 'group',
    last4: '4412',
    expiry: '08/28',
    holder: 'Harbour Street Physio',
    draftNumber: '',
    draftExpiry: '',
    draftHolder: 'Harbour Street Physio',
    cardError: null,
    notice: null,
  })),
  update: definition.update({
    OpenedPlans: ($, { plan }) => $.evolve({ panel: 'plans', pick: plan, notice: null }),
    PickedPlan: ($, { plan }) => $.evolve({ pick: plan }),
    ConfirmedPlan: ($) => {
      const picked = BlockBillingOverviewData.PLANS.find((p) => p.id === $.model.pick);
      if (picked === undefined) {
        return $.model;
      }
      return $.evolve({
        plan: picked.id,
        panel: 'none',
        notice:
          picked.id === $.model.plan
            ? null
            : `Switched to ${picked.name}. The new price starts at your next renewal.`,
      });
    },
    ClosedPlans: ($) => $.evolve({ panel: 'none' }),
    OpenedCard: ($) =>
      $.evolve({
        panel: 'card',
        draftNumber: '',
        draftExpiry: '',
        draftHolder: $.model.holder,
        cardError: null,
        notice: null,
      }),
    EditedNumber: ($, { value }) => $.evolve({ draftNumber: value, cardError: null }),
    EditedExpiry: ($, { value }) => $.evolve({ draftExpiry: value, cardError: null }),
    EditedHolder: ($, { value }) => $.evolve({ draftHolder: value, cardError: null }),
    SavedCard: ($) => {
      const digits = BlockBillingOverviewData.cardDigits($.model.draftNumber);
      const expiry = BlockBillingOverviewData.parseExpiry($.model.draftExpiry);
      if (digits.length < 12 || digits.length > 19) {
        return $.evolve({ cardError: 'Enter the card number.' });
      }
      if (expiry === null) {
        return $.evolve({ cardError: 'Enter the expiry as MM/YY.' });
      }
      if ($.model.draftHolder.trim() === '') {
        return $.evolve({ cardError: 'Enter the name on the card.' });
      }
      return $.evolve({
        last4: digits.slice(-4),
        expiry,
        holder: $.model.draftHolder.trim(),
        panel: 'none',
        cardError: null,
        notice: 'Card updated.',
      });
    },
    ClosedCard: ($) => $.evolve({ panel: 'none', cardError: null }),
  }),
};

type Model = typeof blockBillingOverviewSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockBillingOverviewSpec.props.Type
>;

const blockBillingOverviewStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** The plan on the account, the plan Upgrade goes to, and each meter with its state. */
export function blockBillingOverviewView(model: Model) {
  const plan = BlockBillingOverviewData.planById(model.plan);
  const upgrade = BlockBillingOverviewData.nextPlan(plan);
  return {
    plan,
    upgrade,
    atTop: upgrade.id === plan.id,
    meters: BlockBillingOverviewData.metersFor(plan).map((meter) => ({
      ...meter,
      ...BlockBillingOverviewData.usageState(meter.used, meter.limit),
    })),
    cardLabel: `Visa card ending ${model.last4}, expires ${model.expiry}`,
  };
}

type BlockBillingOverviewStateUpdate = Component.Update<
  typeof blockBillingOverviewSpec.model.Type,
  typeof blockBillingOverviewSpec.message.Type,
  never,
  typeof blockBillingOverviewSpec.props.Type
>;

export const blockBillingOverviewState = {
  ...blockBillingOverviewStateRaw,
  update: (
    $: BlockBillingOverviewStateUpdate,
    message: typeof blockBillingOverviewSpec.message.Type,
  ) => blockBillingOverviewStateRaw.update($, message),
};
