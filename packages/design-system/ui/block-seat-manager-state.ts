import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const SEAT_PRICE = 24;
export const MEMBERS = 9;
export const DAYS_LEFT = 20;
export const DAYS_IN_PERIOD = 30;
export const MAX_SEATS = 50;

export const AVATAR_COLORS = ['#1d4ed8', '#15803d', '#c2410c', '#6d28d9', '#be185d'] as const;
export const PEOPLE = ['AR', 'TO', 'ML', 'SP', 'JB', 'KC', 'DN', 'HV', 'EP'] as const;

export type SeatInvite = {
  readonly id: string;
  readonly email: string;
  readonly by: string;
  readonly when: string;
};

export const INITIAL_INVITES: ReadonlyArray<SeatInvite> = [
  { id: 'i1', email: 'k.adeyemi@harbourstreet.example', by: 'Ana Ruiz', when: '2 days ago' },
  { id: 'i2', email: 'rosa.f@harbourstreet.example', by: 'Tom Okafor', when: '5 days ago' },
];

const InviteSchema = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
  by: Schema.String,
  when: Schema.String,
});

export const cents = (amount: number) => Math.round(amount * 100) / 100;
export const usd = (amount: number) => `$${amount.toFixed(2)}`;

export const seatCharge = (paid: number, target: number) => ({
  dueToday: target > paid ? cents((target - paid) * SEAT_PRICE * (DAYS_LEFT / DAYS_IN_PERIOD)) : 0,
  monthly: cents(target * SEAT_PRICE),
});

export const BlockSeatManagerMessage = UiSchema.TaggedEnum({
  ChangedSeats: { seats: Schema.Number },
  Reset: {},
  Reviewed: {},
  Cancelled: {},
  Confirmed: {},
  Resent: { id: Schema.String },
  Revoked: { id: Schema.String },
});

export const blockSeatManagerSpec = {
  name: 'DesignSystemBlockSeatManager',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    paid: Schema.Number,
    target: Schema.Number,
    invites: Schema.Array(InviteSchema),
    resent: Schema.Array(Schema.String),
    reviewing: Schema.Boolean,
    notice: Schema.NullOr(Schema.String),
  }),
  message: BlockSeatManagerMessage,
} as const;

const definition = Component.define(blockSeatManagerSpec);
const Message = BlockSeatManagerMessage;

const state = {
  init: definition.init(() => ({
    paid: 12,
    target: 12,
    invites: INITIAL_INVITES,
    resent: [],
    reviewing: false,
    notice: null,
  })),
  update: definition.update({
    ChangedSeats: ($, { seats }) => {
      const floor = MEMBERS + $.model.invites.length;
      return $.evolve({
        target: Math.max(floor, Math.min(MAX_SEATS, Math.round(seats))),
        reviewing: false,
        notice: null,
      });
    },
    Reset: ($) => $.evolve({ target: $.model.paid, reviewing: false }),
    Reviewed: ($) => ($.model.target === $.model.paid ? $.model : $.evolve({ reviewing: true })),
    Cancelled: ($) => $.evolve({ reviewing: false }),
    Confirmed: ($) => {
      const { paid, target } = $.model;
      const diff = target - paid;
      const charge = seatCharge(paid, target);
      const notice =
        diff > 0
          ? `Added ${diff} ${diff === 1 ? 'seat' : 'seats'}. ${usd(charge.dueToday)} charged today.`
          : `Removed ${-diff} ${diff === -1 ? 'seat' : 'seats'}. The change starts on Dec 1.`;
      return $.evolve({ paid: target, reviewing: false, notice });
    },
    Resent: ($, { id }) => $.evolve({ resent: [...$.model.resent.filter((r) => r !== id), id] }),
    Revoked: ($, { id }) =>
      $.evolve({
        invites: $.model.invites.filter((i) => i.id !== id),
        resent: $.model.resent.filter((r) => r !== id),
        notice: 'Invite revoked.',
      }),
  }),
};

type Model = typeof blockSeatManagerSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockSeatManagerSpec.props.Type
>;

const blockSeatManagerStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

type BlockSeatManagerStateUpdate = Component.Update<
  typeof blockSeatManagerSpec.model.Type,
  typeof blockSeatManagerSpec.message.Type,
  never,
  typeof blockSeatManagerSpec.props.Type
>;

export const blockSeatManagerState = {
  ...blockSeatManagerStateRaw,
  update: ($: BlockSeatManagerStateUpdate, message: typeof blockSeatManagerSpec.message.Type) =>
    blockSeatManagerStateRaw.update($, message),
};
