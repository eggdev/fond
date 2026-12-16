import * as BlockCartDrawerData from '@repo/design-system/ui/block-cart-drawer-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockCartDrawerMessage = UiSchema.TaggedEnum({
  SetOpen: { open: Schema.Boolean },
  AddedItem: { id: Schema.String },
  ChangedQuantity: { id: Schema.String, qty: Schema.Number },
  RemovedItem: { id: Schema.String },
  EditedCode: { value: Schema.String },
  AppliedCode: {},
  RemovedCode: {},
  CheckedOut: {},
  KeptShopping: {},
});

const Message = BlockCartDrawerMessage;

export const blockCartDrawerSpec = {
  name: 'DesignSystemBlockCartDrawer',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    open: Schema.Boolean,
    lines: Schema.Array(Schema.Struct({ id: Schema.String, qty: Schema.Number })),
    code: Schema.String,
    draft: Schema.String,
    error: Schema.String,
    placed: Schema.Boolean,
    closed: Schema.Number,
    status: Schema.String,
  }),
  message: Message,
} as const;

const definition = Component.define(blockCartDrawerSpec);

type Update = Component.Update<
  typeof blockCartDrawerSpec.model.Type,
  typeof Message.Type,
  never,
  typeof blockCartDrawerSpec.props.Type
>;
const update = definition.update({
  SetOpen: ($, { open }) =>
    open
      ? $.evolve({ open: true, error: '' })
      : $.evolve({
          open: false,
          placed: false,
          closed: $.model.closed + 1,
          error: '',
          draft: '',
        }),
  AddedItem: ($, { id }) => {
    const supply = BlockCartDrawerData.supplyOf(id);
    if (supply === undefined) {
      return $.model;
    }
    const exists = $.model.lines.some((l) => l.id === id);
    const lines = exists
      ? $.model.lines.map((l) =>
          l.id === id ? { ...l, qty: Math.min(BlockCartDrawerData.MAX_QTY, l.qty + 1) } : l,
        )
      : [...$.model.lines, { id, qty: 1 }];
    return $.evolve({ lines, status: `${supply.name} added to the cart.` });
  },
  ChangedQuantity: ($, { id, qty }) =>
    $.evolve({
      lines: $.model.lines.map((l) =>
        l.id === id ? { ...l, qty: Math.max(1, Math.min(BlockCartDrawerData.MAX_QTY, qty)) } : l,
      ),
    }),
  RemovedItem: ($, { id }) =>
    $.evolve({
      lines: $.model.lines.filter((l) => l.id !== id),
      status: `${BlockCartDrawerData.supplyOf(id)?.name ?? 'Item'} removed from the cart.`,
    }),
  EditedCode: ($, { value }) => $.evolve({ draft: value, error: '' }),
  AppliedCode: ($) => {
    const code = $.model.draft.trim().toUpperCase();
    if (code === '') {
      return $.evolve({ error: 'Enter a promo code.' });
    }
    const promo = BlockCartDrawerData.PROMOS[code];
    if (promo === undefined) {
      return $.evolve({ error: `${code} is not a valid code. Check it and try again.` });
    }
    return $.evolve({
      code,
      draft: '',
      error: '',
      status: `${code} applied, ${promo.label}.`,
    });
  },
  RemovedCode: ($) => $.evolve({ code: '', status: `${$.model.code} removed.` }),
  CheckedOut: ($) =>
    $.model.lines.length === 0
      ? $.model
      : $.evolve({
          placed: true,
          lines: [],
          code: '',
          status: `Order ${BlockCartDrawerData.ORDER_ID} placed.`,
        }),
  KeptShopping: ($) => $.evolve({ open: false, placed: false, closed: $.model.closed + 1 }),
});

const blockCartDrawerStateRaw = {
  init: definition.init(() => ({
    open: false,
    lines: [{ id: 'cards', qty: 2 }],
    code: '',
    draft: '',
    error: '',
    placed: false,
    closed: 0,
    status: '',
  })),
  update: ($: Update, message: typeof Message.Type) => update($, message),
};

export type BlockCartDrawerModel = typeof blockCartDrawerSpec.model.Type;

export function blockCartDrawerView(model: BlockCartDrawerModel) {
  const totals = BlockCartDrawerData.totalsOf(model.lines, model.code);
  const count = model.lines.reduce((sum, l) => sum + l.qty, 0);
  const toFree = BlockCartDrawerData.cents(
    Math.max(0, BlockCartDrawerData.FREE_DELIVERY_FROM - totals.subtotal),
  );
  const free = toFree === 0 && totals.subtotal > 0;
  return { totals, count, toFree, free };
}

type BlockCartDrawerStateUpdate = Component.Update<
  typeof blockCartDrawerSpec.model.Type,
  typeof blockCartDrawerSpec.message.Type,
  never,
  typeof blockCartDrawerSpec.props.Type
>;

export const blockCartDrawerState = {
  ...blockCartDrawerStateRaw,
  update: ($: BlockCartDrawerStateUpdate, message: typeof blockCartDrawerSpec.message.Type) =>
    blockCartDrawerStateRaw.update($, message),
};
