import * as BlockUsageBillingData from '@repo/design-system/ui/block-usage-billing-data';
import type { BillingThreshold } from '@repo/design-system/ui/block-usage-billing-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BillingAlertSchema = Schema.Struct({
  id: Schema.Number,
  amount: Schema.String,
  channels: Schema.Array(Schema.String),
});

export type BillingAlert = typeof BillingAlertSchema.Type;

export const alertValue = (alert: BillingAlert) =>
  Math.max(0, Math.trunc(Number(alert.amount)) || 0);

export const BlockUsageBillingMessage = UiSchema.TaggedEnum({
  Upgraded: {},
  Downgraded: {},
  EditedAlert: { id: Schema.Number, value: Schema.String },
  ToggledChannel: { id: Schema.Number, channel: Schema.String },
  RemovedAlert: { id: Schema.Number },
  AddedAlert: {},
  Downloaded: { date: Schema.String },
  Measured: { width: Schema.Number, height: Schema.Number },
});

export const blockUsageBillingSpec = {
  name: 'DesignSystemBlockUsageBilling',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    plan: Schema.Literals(['practice', 'network']),
    alerts: Schema.Array(BillingAlertSchema),
    nextId: Schema.Number,
    notice: Schema.String,
    plotWidth: Schema.Number,
    plotHeight: Schema.Number,
  }),
  message: BlockUsageBillingMessage,
} as const;

const definition = Component.define(blockUsageBillingSpec);
const Message = BlockUsageBillingMessage;

const state = {
  init: definition.init(() => ({
    plan: 'practice' as const,
    alerts: [
      { id: 1, amount: '300', channels: ['email', 'chat'] },
      { id: 2, amount: '480', channels: ['email', 'chat'] },
      { id: 3, amount: '600', channels: ['email', 'chat'] },
    ],
    nextId: 4,
    notice: '',
    plotWidth: 320,
    plotHeight: 200,
  })),
  update: definition.update({
    Upgraded: ($) =>
      $.evolve({ plan: 'network', notice: 'You are on Network from the next invoice.' }),
    Downgraded: ($) => $.evolve({ plan: 'practice', notice: '' }),
    EditedAlert: ($, { id, value }) =>
      $.evolve({
        alerts: $.model.alerts.map((a) =>
          a.id === id ? { ...a, amount: value.replaceAll(/[^0-9]/gu, '').slice(0, 5) } : a,
        ),
      }),
    ToggledChannel: ($, { id, channel }) =>
      $.evolve({
        alerts: $.model.alerts.map((a) =>
          a.id === id
            ? {
                ...a,
                channels: a.channels.includes(channel)
                  ? a.channels.filter((c) => c !== channel)
                  : [...a.channels, channel],
              }
            : a,
        ),
      }),
    RemovedAlert: ($, { id }) => $.evolve({ alerts: $.model.alerts.filter((a) => a.id !== id) }),
    AddedAlert: ($) =>
      $.model.alerts.length >= BlockUsageBillingData.MAX_ALERTS
        ? $.model
        : $.evolve({
            alerts: [
              ...$.model.alerts,
              {
                id: $.model.nextId,
                amount: String(Math.round(BlockUsageBillingData.BILLING_BUDGET * 0.9)),
                channels: ['email'],
              },
            ],
            nextId: $.model.nextId + 1,
          }),
    Downloaded: ($, { date }) => $.evolve({ notice: `Invoice for ${date} is downloading.` }),
    Measured: ($, { width, height }) =>
      width === $.model.plotWidth && height === $.model.plotHeight
        ? $.model
        : $.evolve({ plotWidth: Math.max(1, width), plotHeight: Math.max(1, height) }),
  }),
};

type Model = typeof blockUsageBillingSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockUsageBillingSpec.props.Type
>;

const blockUsageBillingStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** Derived view model for `BlockUsageBilling`, shared by web and native. */
export function blockUsageBillingView(model: Model) {
  const plan = BlockUsageBillingData.BILLING_PLANS[model.plan];
  const sorted = model.alerts.toSorted((a, b) => alertValue(a) - alertValue(b));
  const firstAlert = sorted.find((a) => alertValue(a) > BlockUsageBillingData.BILLING_SPENT);
  const over = BlockUsageBillingData.BILLING_PROJECTED - BlockUsageBillingData.BILLING_BUDGET;
  const thresholds: ReadonlyArray<BillingThreshold> = [
    {
      key: 'budget',
      value: BlockUsageBillingData.BILLING_BUDGET,
      color: BlockUsageBillingData.BILLING_BUDGET_COLOR,
    },
    ...sorted
      .filter((a) => alertValue(a) > 0 && alertValue(a) !== BlockUsageBillingData.BILLING_BUDGET)
      .map((a, i) => ({
        key: `alert-${a.id}`,
        value: alertValue(a),
        color:
          BlockUsageBillingData.BILLING_ALERT_COLORS[
            i % BlockUsageBillingData.BILLING_ALERT_COLORS.length
          ] ?? BlockUsageBillingData.BILLING_ALERT_COLORS[0],
      })),
  ];
  const top = Math.max(BlockUsageBillingData.BILLING_PROJECTED, ...thresholds.map((t) => t.value));
  const yMax = Math.max(800, Math.ceil(top / 200) * 200);
  const yTicks = globalThis.Array.from({ length: yMax / 200 + 1 }, (_, i) => i * 200);
  const alertSummary =
    firstAlert === undefined
      ? 'No alert is left to reach this period.'
      : `At this pace you reach the ${BlockUsageBillingData.fmtUsd0(alertValue(firstAlert))} alert around Nov ${Math.ceil(alertValue(firstAlert) / BlockUsageBillingData.BILLING_RATE)}.`;
  const meters = BlockUsageBillingData.billingMeters(plan);

  return { plan, over, thresholds, yMax, yTicks, alertSummary, meters };
}

type BlockUsageBillingStateUpdate = Component.Update<
  typeof blockUsageBillingSpec.model.Type,
  typeof blockUsageBillingSpec.message.Type,
  never,
  typeof blockUsageBillingSpec.props.Type
>;

export const blockUsageBillingState = {
  ...blockUsageBillingStateRaw,
  update: ($: BlockUsageBillingStateUpdate, message: typeof blockUsageBillingSpec.message.Type) =>
    blockUsageBillingStateRaw.update($, message),
};
