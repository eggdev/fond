import * as BlockWalletCardData from '@repo/design-system/ui/block-wallet-card-data';
import type { WalletActionId, WalletRange } from '@repo/design-system/ui/block-wallet-card-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const WalletRangeSchema = Schema.Literals(['week', 'month', 'year']);
export const WalletActionSchema = Schema.Literals(['send', 'deposit', 'move', 'bill']);

export const BlockWalletCardMessage = UiSchema.TaggedEnum({
  PickedRange: { range: Schema.String },
  ToggledHidden: {},
  OpenedAction: { id: WalletActionSchema },
  EditedAmount: { value: Schema.String },
  Confirmed: {},
  Cancelled: {},
  ToggledAll: {},
});

export const blockWalletCardSpec = {
  name: 'DesignSystemBlockWalletCard',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    range: WalletRangeSchema,
    hidden: Schema.Boolean,
    balance: Schema.Number,
    action: Schema.String,
    amount: Schema.String,
    activity: Schema.Array(BlockWalletCardData.Activity),
    nextId: Schema.Number,
    showAll: Schema.Boolean,
    notice: Schema.String,
  }),
  message: BlockWalletCardMessage,
} as const;

const definition = Component.define(blockWalletCardSpec);
const Message = BlockWalletCardMessage;

const parseRange = (value: string): WalletRange => {
  if (value === 'week' || value === 'year') {
    return value;
  }
  return 'month';
};

const state = {
  init: definition.init(() => ({
    range: 'month' as const,
    hidden: false,
    balance: BlockWalletCardData.START_BALANCE,
    action: '',
    amount: '',
    activity: [...BlockWalletCardData.INITIAL_ACTIVITY],
    nextId: 8,
    showAll: false,
    notice: '',
  })),
  update: definition.update({
    PickedRange: ($, { range }) => $.evolve({ range: parseRange(range) }),
    ToggledHidden: ($) => $.evolve({ hidden: !$.model.hidden }),
    OpenedAction: ($, { id }) =>
      $.model.action === id
        ? $.evolve({ action: '', amount: '' })
        : $.evolve({ action: id, amount: '', notice: '' }),
    EditedAmount: ($, { value }) =>
      $.evolve({ amount: value.replaceAll(/[^0-9.]/gu, '').slice(0, 10) }),
    Cancelled: ($) => $.evolve({ action: '', amount: '' }),
    ToggledAll: ($) => $.evolve({ showAll: !$.model.showAll }),
    Confirmed: ($) => {
      const action = BlockWalletCardData.ACTIONS.find((a) => a.id === $.model.action);
      const value = Math.round((Number($.model.amount) || 0) * 100) / 100;
      if (action === undefined || value <= 0 || (action.sign < 0 && value > $.model.balance)) {
        return $.model;
      }
      const delta = value * action.sign;
      return $.evolve({
        balance: Math.round(($.model.balance + delta) * 100) / 100,
        activity: [
          {
            id: $.model.nextId,
            name: action.entry,
            date: 'Nov 11',
            amount: delta,
            kind: 'transfer' as const,
          },
          ...$.model.activity,
        ],
        nextId: $.model.nextId + 1,
        action: '',
        amount: '',
        notice: `${action.entry}: ${BlockWalletCardData.usd(Math.abs(delta))}`,
      });
    },
  }),
};

type Model = typeof blockWalletCardSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockWalletCardSpec.props.Type
>;

const blockWalletCardStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function blockWalletCardView(model: Model) {
  const range =
    BlockWalletCardData.RANGES.find((r) => r.id === model.range) ?? BlockWalletCardData.RANGES[1];
  const action = BlockWalletCardData.ACTIONS.find((a) => a.id === model.action);
  const amount = Math.round((Number(model.amount) || 0) * 100) / 100;
  const tooMuch = action !== undefined && action.sign < 0 && amount > model.balance;
  const canConfirm = action !== undefined && amount > 0 && !tooMuch;
  const visible = model.showAll ? model.activity : model.activity.slice(0, 4);
  const openActionId: WalletActionId | null = action ? action.id : null;
  return {
    range: range ?? {
      id: 'month' as const,
      label: 'Month',
      period: 'this month',
      last: 'last month',
      change: 6.2,
    },
    action,
    openActionId,
    tooMuch,
    canConfirm,
    visible,
  };
}

type BlockWalletCardStateUpdate = Component.Update<
  typeof blockWalletCardSpec.model.Type,
  typeof blockWalletCardSpec.message.Type,
  never,
  typeof blockWalletCardSpec.props.Type
>;

export const blockWalletCardState = {
  ...blockWalletCardStateRaw,
  update: ($: BlockWalletCardStateUpdate, message: typeof blockWalletCardSpec.message.Type) =>
    blockWalletCardStateRaw.update($, message),
};
