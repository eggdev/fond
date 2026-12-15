import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

const Item = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  columns: Schema.Array(
    Schema.Struct({ title: Schema.String, items: Schema.Array(Schema.String) }),
  ),
});

/** A layer of the panel's content, one per trigger. `direction` is the one it entered with. */
const Layer = Schema.Struct({ id: Schema.String, direction: Schema.Number });

export const megaMenuMessage = UiSchema.TaggedEnum({
  /** The pointer entered a trigger. */
  Open: { id: Schema.String },
  /** The pointer left the menu. */
  Close: {},
  /** A press on a trigger: native opens a panel and closes it again. */
  Toggle: { id: Schema.String },
  /** A layer finished leaving. */
  LayerExited: { id: Schema.String },
  /** The panel finished leaving. */
  PanelGone: {},
});

export const megaMenuSpec = {
  name: 'DesignSystemMegaMenu',
  props: Schema.Struct({ items: Schema.Array(Item), label: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    active: Schema.NullOr(Schema.String),
    /** 1 when the panel moved toward the end of the bar, -1 toward the start, 0 from nothing. */
    direction: Schema.Number,
    /** The last trigger that was active: the panel keeps its content while it leaves. */
    shown: Schema.NullOr(Schema.String),
    /** The layers drawn: `shown`, and the ones still on their way out. */
    layers: Schema.Array(Layer),
  }),
  message: megaMenuMessage,
} as const;

type Update = Component.Update<
  typeof megaMenuSpec.model.Type,
  typeof megaMenuMessage.Type,
  never,
  typeof megaMenuSpec.props.Type
>;

const open = ($: Update, id: string) => {
  const { active, layers } = $.model;
  let direction = 0;
  if (active !== null && active !== id) {
    const from = $.props.items.findIndex((item) => item.id === active);
    const to = $.props.items.findIndex((item) => item.id === id);
    direction = to > from ? 1 : -1;
  }
  return $.evolve({
    active: id,
    direction,
    shown: id,
    layers: layers.some((layer) => layer.id === id) ? layers : [...layers, { id, direction }],
  });
};

export const megaMenuState = {
  init: () => ({
    active: null,
    direction: 0,
    shown: null,
    layers: [] as const,
  }),
  update: {
    Open: ($: Update, { id }: { readonly id: string }) => open($, id),
    Close: ($: Update) => $.evolve({ direction: 0, active: null }),
    Toggle: ($: Update, { id }: { readonly id: string }) =>
      $.model.active === id ? $.evolve({ direction: 0, active: null }) : open($, id),
    LayerExited: ($: Update, { id }: { readonly id: string }) =>
      $.model.shown === id
        ? $.model
        : $.evolve({ layers: $.model.layers.filter((layer) => layer.id !== id) }),
    PanelGone: ($: Update) =>
      $.model.active === null ? $.evolve({ shown: null, layers: [] }) : $.model,
  },
};

export const megaMenuProps = (items: ReadonlyArray<typeof Item.Type>) => ({
  items: items.map((item) => ({
    id: item.id,
    label: item.label,
    columns: item.columns.map((column) => ({ title: column.title, items: [...column.items] })),
  })),
});
