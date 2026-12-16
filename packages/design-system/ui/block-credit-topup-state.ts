import * as BlockCreditTopupData from '@repo/design-system/ui/block-credit-topup-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockCreditTopupModel = Schema.Struct({
  pack: Schema.String,
  custom: Schema.Number,
  auto: Schema.Boolean,
  card: Schema.Number,
  balance: Schema.Number,
  notice: Schema.NullOr(Schema.String),
});

export type BlockCreditTopupModelType = typeof BlockCreditTopupModel.Type;

export const BlockCreditTopupMessage = UiSchema.TaggedEnum({
  PickedPack: { pack: Schema.String },
  SlidAmount: { credits: Schema.Number },
  ToggledAuto: { on: Schema.Boolean },
  ChangedCard: {},
  Bought: {},
});

export type BlockCreditTopupMessageType = typeof BlockCreditTopupMessage.Type;

export const blockCreditTopupSpec = {
  name: 'BlockCreditTopup',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockCreditTopupModel,
  message: BlockCreditTopupMessage,
} as const;

const definition = Component.define(blockCreditTopupSpec);

const blockCreditTopupStateRaw = {
  init: definition.init(() => ({
    pack: 'p5',
    custom: 5000,
    auto: false,
    card: 0,
    balance: 412,
    notice: null,
  })),
  update: definition.update({
    PickedPack: ($, { pack }) => {
      const found = BlockCreditTopupData.PACKS.find((x) => x.id === pack);
      return found === undefined
        ? $.model
        : $.evolve({ pack, custom: found.credits, notice: null });
    },
    SlidAmount: ($, { credits }) =>
      $.evolve({
        pack: 'custom',
        custom: Math.max(
          BlockCreditTopupData.SLIDER_MIN,
          Math.min(BlockCreditTopupData.SLIDER_MAX, credits),
        ),
        notice: null,
      }),
    ToggledAuto: ($, { on }) => $.evolve({ auto: on }),
    ChangedCard: ($) => $.evolve({ card: ($.model.card + 1) % BlockCreditTopupData.CARDS.length }),
    Bought: ($) => {
      const q = BlockCreditTopupData.quote($.model.pack, $.model.custom);
      const added = q.credits + q.bonus;
      return $.evolve({
        balance: $.model.balance + added,
        notice: `Added ${BlockCreditTopupData.int(added)} credits for ${BlockCreditTopupData.usd(q.total)}.`,
      });
    },
  }),
};

export function blockCreditTopupView(model: BlockCreditTopupModelType) {
  const currentQuote = BlockCreditTopupData.quote(model.pack, model.custom);
  const daysLeft = Math.floor(model.balance / BlockCreditTopupData.CREDITS_PER_DAY);
  const low = daysLeft < 7;
  const cardLabel =
    BlockCreditTopupData.CARDS[model.card % BlockCreditTopupData.CARDS.length] ??
    BlockCreditTopupData.CARDS[0];
  return { currentQuote, daysLeft, low, cardLabel };
}

type BlockCreditTopupStateUpdate = Component.Update<
  typeof blockCreditTopupSpec.model.Type,
  typeof blockCreditTopupSpec.message.Type,
  never,
  typeof blockCreditTopupSpec.props.Type
>;

export const blockCreditTopupState = {
  ...blockCreditTopupStateRaw,
  update: ($: BlockCreditTopupStateUpdate, message: typeof blockCreditTopupSpec.message.Type) =>
    blockCreditTopupStateRaw.update($, message),
};
