import * as BlockSpendAlertData from '@repo/design-system/ui/block-spend-alert-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockSpendAlertMessage = UiSchema.TaggedEnum({
  EditedBudget: { value: Schema.String },
  MovedAlert: { pct: Schema.Number },
  NudgedAlert: { delta: Schema.Number },
  ToggledRow: { id: Schema.String, on: Schema.Boolean },
});

export const blockSpendAlertSpec = {
  name: 'DesignSystemBlockSpendAlert',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    budget: Schema.String,
    alertPct: Schema.Number,
    on: Schema.Array(Schema.String),
  }),
  message: BlockSpendAlertMessage,
} as const;

const definition = Component.define(blockSpendAlertSpec);
const Message = BlockSpendAlertMessage;

const state = {
  init: definition.init(() => ({
    budget: '200',
    alertPct: 80,
    on: ['email', 'chat'],
  })),
  update: definition.update({
    EditedBudget: ($, { value }) =>
      $.evolve({ budget: value.replaceAll(/[^0-9]/gu, '').slice(0, 6) }),
    MovedAlert: ($, { pct }) =>
      $.evolve({
        alertPct: BlockSpendAlertData.clamp(
          pct,
          BlockSpendAlertData.MIN_PCT,
          BlockSpendAlertData.MAX_PCT,
        ),
      }),
    NudgedAlert: ($, { delta }) =>
      $.evolve({
        alertPct: BlockSpendAlertData.clamp(
          $.model.alertPct + delta,
          BlockSpendAlertData.MIN_PCT,
          BlockSpendAlertData.MAX_PCT,
        ),
      }),
    ToggledRow: ($, { id, on }) => {
      if (on) {
        return $.model.on.includes(id) ? $.model : $.evolve({ on: [...$.model.on, id] });
      }
      return $.evolve({ on: $.model.on.filter((x) => x !== id) });
    },
  }),
};

type Model = typeof blockSpendAlertSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockSpendAlertSpec.props.Type
>;

const blockSpendAlertStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

function statusFor(budget: number): {
  readonly label: string;
  readonly variant: 'error' | 'warning-light' | 'success-light';
} {
  if (BlockSpendAlertData.SPENT >= budget) {
    return { label: 'Over budget', variant: 'error' };
  }
  return BlockSpendAlertData.FORECAST > budget
    ? { label: 'Alert likely', variant: 'warning-light' }
    : { label: 'On track', variant: 'success-light' };
}

export function blockSpendAlertView(model: Model) {
  const budget = Math.max(1, Math.trunc(Number(model.budget)) || 0);
  const alertAmount = Math.round((budget * model.alertPct) / 100);
  const barMax = Math.max(BlockSpendAlertData.FORECAST, budget, BlockSpendAlertData.SPENT);
  const at = (dollars: number) => (dollars / barMax) * 100;
  const status = statusFor(budget);
  const channels = BlockSpendAlertData.ROWS.flatMap((r) =>
    r.short !== undefined && model.on.includes(r.id) ? [r.short] : [],
  );
  return { budget, alertAmount, barMax, at, status, channels };
}

type BlockSpendAlertStateUpdate = Component.Update<
  typeof blockSpendAlertSpec.model.Type,
  typeof blockSpendAlertSpec.message.Type,
  never,
  typeof blockSpendAlertSpec.props.Type
>;

export const blockSpendAlertState = {
  ...blockSpendAlertStateRaw,
  update: ($: BlockSpendAlertStateUpdate, message: typeof blockSpendAlertSpec.message.Type) =>
    blockSpendAlertStateRaw.update($, message),
};
