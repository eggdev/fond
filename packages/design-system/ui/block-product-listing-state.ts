import * as BlockProductListingData from '@repo/design-system/ui/block-product-listing-data';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockProductListingMessage = UiSchema.TaggedEnum({
  ChangedPrice: { lo: Schema.Number, hi: Schema.Number },
  ToggledTone: { tone: Schema.String },
  ToggledSize: { size: Schema.String },
  ToggledStock: { on: Schema.Boolean },
  ClearedFilters: {},
  Sorted: { sort: Schema.String },
  ToggledFilterPanel: {},
  ToggledQuick: { id: Schema.String },
  ClosedQuick: { refocus: Schema.Boolean },
  Added: { id: Schema.String, size: Schema.String },
  FlashEnded: {},
});

const Message = BlockProductListingMessage;

export const blockProductListingSpec = {
  name: 'DesignSystemBlockProductListing',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    lo: Schema.Number,
    hi: Schema.Number,
    tones: Schema.Array(Schema.String),
    sizes: Schema.Array(Schema.String),
    inStock: Schema.Boolean,
    sort: Schema.String,
    panel: Schema.Boolean,
    quick: Schema.String,
    back: Schema.Number,
    backId: Schema.String,
    flashId: Schema.String,
    flashSize: Schema.String,
    token: Schema.Number,
    bag: Schema.Number,
    status: Schema.String,
  }),
  message: BlockProductListingMessage,
} as const;

const definition = Component.define(blockProductListingSpec);
export type BlockProductListingModel = (typeof blockProductListingSpec)['model']['Type'];
type Update = Component.Update<
  BlockProductListingModel,
  typeof Message.Type,
  never,
  typeof blockProductListingSpec.props.Type
>;

const state = {
  init: definition.init(() => ({
    lo: BlockProductListingData.PRICE_MIN,
    hi: BlockProductListingData.PRICE_MAX,
    tones: [],
    sizes: [],
    inStock: false,
    sort: 'featured',
    panel: false,
    quick: '',
    back: 0,
    backId: '',
    flashId: '',
    flashSize: '',
    token: 0,
    bag: 0,
    status: '',
  })),
  update: definition.update({
    ChangedPrice: ($, { lo, hi }) =>
      $.evolve({
        lo: Math.max(BlockProductListingData.PRICE_MIN, Math.round(lo)),
        hi: Math.min(BlockProductListingData.PRICE_MAX, Math.round(hi)),
        quick: '',
      }),
    ToggledTone: ($, { tone }) =>
      $.evolve({
        tones: $.model.tones.includes(tone)
          ? $.model.tones.filter((t) => t !== tone)
          : [...$.model.tones, tone],
        quick: '',
      }),
    ToggledSize: ($, { size }) =>
      $.evolve({
        sizes: $.model.sizes.includes(size)
          ? $.model.sizes.filter((s) => s !== size)
          : [...$.model.sizes, size],
        quick: '',
      }),
    ToggledStock: ($, { on }) => $.evolve({ inStock: on, quick: '' }),
    ClearedFilters: ($) =>
      $.evolve({
        lo: BlockProductListingData.PRICE_MIN,
        hi: BlockProductListingData.PRICE_MAX,
        tones: [],
        sizes: [],
        inStock: false,
        quick: '',
      }),
    Sorted: ($, { sort }) => $.evolve({ sort, quick: '' }),
    ToggledFilterPanel: ($) => $.evolve({ panel: !$.model.panel }),
    ToggledQuick: ($, { id }) => $.evolve({ quick: $.model.quick === id ? '' : id }),
    ClosedQuick: ($, { refocus }) =>
      $.model.quick === ''
        ? $.model
        : $.evolve(
            refocus ? { quick: '', back: $.model.back + 1, backId: $.model.quick } : { quick: '' },
          ),
    Added: ($, { id, size }) => {
      const product = BlockProductListingData.PRODUCTS.find((p) => p.id === id);
      if (product === undefined) {
        return $.model;
      }
      return $.evolve({
        bag: $.model.bag + 1,
        quick: '',
        back: $.model.back + 1,
        flashId: id,
        flashSize: size,
        token: $.model.token + 1,
        status: `Added ${product.name}, size ${size}, to the bag.`,
      });
    },
    FlashEnded: ($) => $.evolve({ flashId: '', flashSize: '', token: 0 }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.token > 0 &&
      Subscription.make('block-product-listing-flash', model.token, () =>
        Stream.fromEffect(Effect.sleep(`${BlockProductListingData.FLASH_MS} millis`)).pipe(
          Stream.as(Message.FlashEnded()),
        ),
      ),
  ]),
};

const blockProductListingStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function blockProductListingView(model: BlockProductListingModel) {
  const shown = BlockProductListingData.visibleProducts(
    {
      lo: model.lo,
      hi: model.hi,
      tones: model.tones,
      sizes: model.sizes,
      inStock: model.inStock,
    },
    model.sort,
  );
  const dirty =
    model.lo !== BlockProductListingData.PRICE_MIN ||
    model.hi !== BlockProductListingData.PRICE_MAX ||
    model.tones.length > 0 ||
    model.sizes.length > 0 ||
    model.inStock;
  const sortLabel =
    BlockProductListingData.PRODUCT_SORTS.find((s) => s.value === model.sort)?.label ?? 'Featured';
  return { shown, dirty, sortLabel };
}

type BlockProductListingStateUpdate = Component.Update<
  typeof blockProductListingSpec.model.Type,
  typeof blockProductListingSpec.message.Type,
  never,
  typeof blockProductListingSpec.props.Type
>;

export const blockProductListingState = {
  ...blockProductListingStateRaw,
  update: (
    $: BlockProductListingStateUpdate,
    message: typeof blockProductListingSpec.message.Type,
  ) => blockProductListingStateRaw.update($, message),
};
