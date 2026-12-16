import * as BlockCheckoutSummaryData from '@repo/design-system/ui/block-checkout-summary-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockCheckoutSummaryMessage = UiSchema.TaggedEnum({
  EditedCode: { value: Schema.String },
  AppliedCode: {},
  RemovedCode: {},
  PickedCard: { card: Schema.String },
  Paid: {},
});

const Message = BlockCheckoutSummaryMessage;

export const blockCheckoutSummarySpec = {
  name: 'DesignSystemBlockCheckoutSummary',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    draft: Schema.String,
    applied: Schema.NullOr(Schema.String),
    error: Schema.NullOr(Schema.String),
    card: Schema.String,
    paid: Schema.Boolean,
  }),
  message: Message,
} as const;

const definition = Component.define(blockCheckoutSummarySpec);

const blockCheckoutSummaryStateRaw = {
  init: definition.init(() => ({
    draft: '',
    applied: null,
    error: null,
    card: 'visa-4242',
    paid: false,
  })),
  update: definition.update({
    EditedCode: ($, { value }) => $.evolve({ draft: value, error: null }),
    AppliedCode: ($) => {
      const code = $.model.draft.trim().toUpperCase();
      if (code === '') {
        return $.evolve({ error: 'Enter a promo code.' });
      }
      if (BlockCheckoutSummaryData.PROMOS[code] === undefined) {
        return $.evolve({ error: `${code} is not a valid code. Check it and try again.` });
      }
      return $.evolve({ applied: code, draft: '', error: null });
    },
    RemovedCode: ($) => $.evolve({ applied: null, error: null }),
    PickedCard: ($, { card }) => {
      const picked = BlockCheckoutSummaryData.CARDS.find((c) => c.id === card);
      return picked === undefined || picked.expired ? $.model : $.evolve({ card });
    },
    Paid: ($) => {
      const picked = BlockCheckoutSummaryData.CARDS.find((c) => c.id === $.model.card);
      return picked === undefined || picked.expired ? $.model : $.evolve({ paid: true });
    },
  }),
};

export type BlockCheckoutSummaryModel = typeof blockCheckoutSummarySpec.model.Type;

export function blockCheckoutSummaryView(model: BlockCheckoutSummaryModel) {
  const amounts = BlockCheckoutSummaryData.totals(model.applied);
  const card = BlockCheckoutSummaryData.CARDS.find((c) => c.id === model.card) ?? {
    id: 'visa-4242',
    name: 'Visa ending 4242',
    note: 'Expires 08/28',
    expired: false,
  };
  const appliedPromo =
    model.applied === null ? undefined : BlockCheckoutSummaryData.PROMOS[model.applied];
  return { amounts, card, appliedPromo };
}

type BlockCheckoutSummaryStateUpdate = Component.Update<
  typeof blockCheckoutSummarySpec.model.Type,
  typeof blockCheckoutSummarySpec.message.Type,
  never,
  typeof blockCheckoutSummarySpec.props.Type
>;

export const blockCheckoutSummaryState = {
  ...blockCheckoutSummaryStateRaw,
  update: (
    $: BlockCheckoutSummaryStateUpdate,
    message: typeof blockCheckoutSummarySpec.message.Type,
  ) => blockCheckoutSummaryStateRaw.update($, message),
};
