import * as BlockProductDetailData from '@repo/design-system/ui/block-product-detail-data';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockProductDetailMessage = UiSchema.TaggedEnum({
  MovedTo: { index: Schema.Number },
  Stepped: { by: Schema.Number },
  PickedFinish: { finish: Schema.String },
  PickedSize: { size: Schema.String },
  ChangedQuantity: { by: Schema.Number },
  ToggledFavourite: {},
  AddedToBag: {},
  FlashEnded: {},
});

const Message = BlockProductDetailMessage;

const clampIndex = (n: number) =>
  Math.max(0, Math.min(BlockProductDetailData.STOOL_VIEWS.length - 1, n));

export const blockProductDetailSpec = {
  name: 'DesignSystemBlockProductDetail',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    slide: Schema.Number,
    finish: Schema.String,
    size: Schema.String,
    quantity: Schema.Number,
    favourite: Schema.Boolean,
    bag: Schema.Number,
    token: Schema.Number,
    status: Schema.String,
  }),
  message: BlockProductDetailMessage,
} as const;

const definition = Component.define(blockProductDetailSpec);
export type BlockProductDetailModel = (typeof blockProductDetailSpec)['model']['Type'];
type Update = Component.Update<
  BlockProductDetailModel,
  typeof Message.Type,
  never,
  typeof blockProductDetailSpec.props.Type
>;

const state = {
  init: definition.init(() => ({
    slide: 0,
    finish: 'sage',
    size: 'standard',
    quantity: 1,
    favourite: false,
    bag: 0,
    token: 0,
    status: '',
  })),
  update: definition.update({
    MovedTo: ($, { index }) => $.evolve({ slide: clampIndex(index) }),
    Stepped: ($, { by }) => $.evolve({ slide: clampIndex($.model.slide + by) }),
    PickedFinish: ($, { finish }) => $.evolve({ finish }),
    PickedSize: ($, { size }) => $.evolve({ size }),
    ChangedQuantity: ($, { by }) =>
      $.evolve({
        quantity: Math.max(
          1,
          Math.min(BlockProductDetailData.DETAIL_MAX_QTY, $.model.quantity + by),
        ),
      }),
    ToggledFavourite: ($) => $.evolve({ favourite: !$.model.favourite }),
    AddedToBag: ($) =>
      $.evolve({
        bag: $.model.bag + $.model.quantity,
        token: $.model.token + 1,
        status: `Added ${$.model.quantity} ${BlockProductDetailData.DETAIL_TITLE} in ${BlockProductDetailData.detailFinishOf($.model.finish).name}, ${BlockProductDetailData.detailSizeOf($.model.size).name}, to the bag.`,
      }),
    FlashEnded: ($) => $.evolve({ token: 0, status: '' }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.token > 0 &&
      Subscription.make('block-product-detail-flash', model.token, () =>
        Stream.fromEffect(Effect.sleep(`${BlockProductDetailData.DETAIL_FLASH_MS} millis`)).pipe(
          Stream.as(Message.FlashEnded()),
        ),
      ),
  ]),
};

const blockProductDetailStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

type BlockProductDetailStateUpdate = Component.Update<
  typeof blockProductDetailSpec.model.Type,
  typeof blockProductDetailSpec.message.Type,
  never,
  typeof blockProductDetailSpec.props.Type
>;

export const blockProductDetailState = {
  ...blockProductDetailStateRaw,
  update: ($: BlockProductDetailStateUpdate, message: typeof blockProductDetailSpec.message.Type) =>
    blockProductDetailStateRaw.update($, message),
};
