import * as BlockSeatMapData from '@repo/design-system/ui/block-seat-map-data';
import type { TierId } from '@repo/design-system/ui/block-seat-map-data';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

const TIER_IDS = new Map<string, TierId>(BlockSeatMapData.TIERS.map((t) => [t.id, t.id]));

export const BlockSeatMapMessage = UiSchema.TaggedEnum({
  ToggledSeat: { id: Schema.String },
  SeatKey: { id: Schema.String, key: Schema.String },
  Hovered: { id: Schema.String },
  Unhovered: {},
  RemovedSeat: { id: Schema.String },
  PickedTier: { tier: Schema.String },
  Zoomed: { factor: Schema.Number },
  ResetView: {},
  PannedTo: { cx: Schema.Number, cy: Schema.Number },
  Ticked: {},
  Booked: {},
});

export const blockSeatMapSpec = {
  name: 'DesignSystemBlockSeatMap',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    tier: Schema.String,
    zoom: Schema.Number,
    cx: Schema.Number,
    cy: Schema.Number,
    picks: Schema.Array(Schema.String),
    taken: Schema.Array(Schema.String),
    focus: Schema.String,
    tick: Schema.Number,
    hover: Schema.String,
    remainingMs: Schema.Number,
    status: Schema.String,
  }),
  message: BlockSeatMapMessage,
} as const;

const definition = Component.define(blockSeatMapSpec);
const Message = BlockSeatMapMessage;

const state = {
  init: definition.init(() => ({
    tier: '',
    zoom: 1,
    cx: BlockSeatMapData.FULL_HALL.x + BlockSeatMapData.FULL_HALL.w / 2,
    cy: BlockSeatMapData.FULL_HALL.y + BlockSeatMapData.FULL_HALL.h / 2,
    picks: [],
    taken: [],
    focus: 'A7',
    tick: 0,
    hover: '',
    remainingMs: 0,
    status: '',
  })),
  update: definition.update({
    ToggledSeat: ($, { id }) => {
      const seat = BlockSeatMapData.SEAT_BY_ID.get(id);
      if (seat === undefined) {
        return $.model;
      }
      const m = $.model;
      if (m.picks.includes(id)) {
        const picks = m.picks.filter((p) => p !== id);
        return $.evolve({
          picks,
          focus: id,
          status: `Removed ${BlockSeatMapData.seatName(seat).toLowerCase()}.`,
          ...(picks.length === 0 ? { remainingMs: 0 } : {}),
        });
      }
      if (seat.base !== 'open' || m.taken.includes(id)) {
        return $.evolve({ focus: id });
      }
      if (m.picks.length >= BlockSeatMapData.MAX_SEATS) {
        return $.evolve({
          focus: id,
          status: `You can choose up to ${BlockSeatMapData.plural(BlockSeatMapData.MAX_SEATS, 'seat').replace('6 ', 'six ')}.`,
        });
      }
      return $.evolve({
        picks: [id, ...m.picks],
        focus: id,
        status: `Chose ${BlockSeatMapData.seatName(seat).toLowerCase()}.`,
        ...(m.picks.length === 0 ? { remainingMs: BlockSeatMapData.HOLD_MS } : {}),
      });
    },
    SeatKey: ($, { id, key }) => {
      const seat = BlockSeatMapData.SEAT_BY_ID.get(id);
      if (seat === undefined) {
        return $.model;
      }
      const next = BlockSeatMapData.seatNeighbour(seat, key);
      const v = BlockSeatMapData.hallView($.model.zoom, $.model.cx, $.model.cy);
      const inside =
        next.x >= v.x + 12 &&
        next.x <= v.x + v.w - 12 &&
        next.y >= v.y + 12 &&
        next.y <= v.y + v.h - 12;
      return $.evolve({
        focus: next.id,
        hover: next.id,
        tick: $.model.tick + 1,
        ...(inside ? {} : { cx: next.x, cy: next.y }),
      });
    },
    Hovered: ($, { id }) => ($.model.hover === id ? $.model : $.evolve({ hover: id })),
    Unhovered: ($) => ($.model.hover === '' ? $.model : $.evolve({ hover: '' })),
    RemovedSeat: ($, { id }) => {
      const seat = BlockSeatMapData.SEAT_BY_ID.get(id);
      const picks = $.model.picks.filter((p) => p !== id);
      return $.evolve({
        picks,
        status:
          seat === undefined ? '' : `Removed ${BlockSeatMapData.seatName(seat).toLowerCase()}.`,
        ...(picks.length === 0 ? { remainingMs: 0 } : {}),
      });
    },
    PickedTier: ($, { tier }) => {
      const tierId = TIER_IDS.get(tier);
      if ($.model.tier === tier || tierId === undefined) {
        return $.evolve({
          tier: '',
          zoom: 1,
          cx: BlockSeatMapData.FULL_HALL.x + BlockSeatMapData.FULL_HALL.w / 2,
          cy: BlockSeatMapData.FULL_HALL.y + BlockSeatMapData.FULL_HALL.h / 2,
        });
      }
      return $.evolve({ tier, ...BlockSeatMapData.fitTier(tierId) });
    },
    Zoomed: ($, { factor }) =>
      $.evolve({
        zoom: BlockSeatMapData.clamp($.model.zoom * factor, 1, BlockSeatMapData.MAX_ZOOM),
      }),
    ResetView: ($) =>
      $.evolve({
        zoom: 1,
        cx: BlockSeatMapData.FULL_HALL.x + BlockSeatMapData.FULL_HALL.w / 2,
        cy: BlockSeatMapData.FULL_HALL.y + BlockSeatMapData.FULL_HALL.h / 2,
      }),
    PannedTo: ($, { cx, cy }) => $.evolve({ cx, cy }),
    Ticked: ($) => {
      if ($.model.remainingMs <= 0) {
        return $.model;
      }
      const next = Math.max(0, $.model.remainingMs - 1000);
      if (next > 0) {
        return $.evolve({ remainingMs: next });
      }
      return $.evolve({
        picks: [],
        remainingMs: 0,
        status: 'Your hold ran out. The seats are open again.',
      });
    },
    Booked: ($) => {
      const n = $.model.picks.length;
      if (n === 0) {
        return $.model;
      }
      return $.evolve({
        taken: [...$.model.taken, ...$.model.picks],
        picks: [],
        remainingMs: 0,
        status: `Booked ${BlockSeatMapData.plural(n, 'seat')}. The tickets are on their way to your inbox.`,
      });
    },
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.remainingMs > 0 &&
      Subscription.make('block-seat-map-hold', model.remainingMs, () =>
        Stream.fromEffect(Effect.sleep('1000 millis')).pipe(Stream.as(Message.Ticked())),
      ),
  ]),
};

type Model = typeof blockSeatMapSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockSeatMapSpec.props.Type
>;

const blockSeatMapStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

type BlockSeatMapStateUpdate = Component.Update<
  typeof blockSeatMapSpec.model.Type,
  typeof blockSeatMapSpec.message.Type,
  never,
  typeof blockSeatMapSpec.props.Type
>;

export const blockSeatMapState = {
  ...blockSeatMapStateRaw,
  update: ($: BlockSeatMapStateUpdate, message: typeof blockSeatMapSpec.message.Type) =>
    blockSeatMapStateRaw.update($, message),
};
