import * as BlockLayoutMorphData from '@repo/design-system/ui/block-layout-morph-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockLayoutMorphMessage = UiSchema.TaggedEnum({
  Measured: { width: Schema.Number },
  Picked: { layout: Schema.String },
  Stepped: { by: Schema.Number },
  Moved: { to: Schema.Number },
  Opened: { index: Schema.Number },
  Closed: {},
  Requested: { index: Schema.Number },
});

const Message = BlockLayoutMorphMessage;

export const blockLayoutMorphSpec = {
  name: 'DesignSystemBlockLayoutMorph',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    layout: Schema.String,
    active: Schema.Number,
    width: Schema.Number,
    open: Schema.Number,
    requested: Schema.Array(Schema.Number),
    status: Schema.String,
  }),
  message: Message,
} as const;

const definition = Component.define(blockLayoutMorphSpec);

const blockLayoutMorphStateRaw = {
  init: () => ({
    layout: 'grid',
    active: 0,
    width: 760,
    open: -1,
    requested: [],
    status: '',
  }),
  update: definition.update({
    Measured: ($, { width }) => (width > 0 ? $.evolve({ width }) : $.model),
    Picked: ($, { layout }) => $.evolve({ layout }),
    Stepped: ($, { by }) => {
      const next =
        BlockLayoutMorphData.MORPH_LAYOUTS[
          (BlockLayoutMorphData.morphLayoutIndex($.model.layout) +
            by +
            BlockLayoutMorphData.MORPH_LAYOUTS.length) %
            BlockLayoutMorphData.MORPH_LAYOUTS.length
        ];
      return next === undefined ? $.model : $.evolve({ layout: next.id });
    },
    Moved: ($, { to }) => $.evolve({ active: to }),
    Opened: ($, { index }) => $.evolve({ open: index, active: index }),
    Closed: ($) => $.evolve({ open: -1 }),
    Requested: ($, { index }) => {
      const room = BlockLayoutMorphData.MORPH_ROOMS[index];
      if (room === undefined) {
        return $.model;
      }
      const on = $.model.requested.includes(index);
      return $.evolve({
        requested: on
          ? $.model.requested.filter((i) => i !== index)
          : [...$.model.requested, index],
        status: on ? `Request for ${room.name} withdrawn.` : `${room.name} requested for tomorrow.`,
      });
    },
  }),
};

export type BlockLayoutMorphModel = typeof blockLayoutMorphSpec.model.Type;

type BlockLayoutMorphStateUpdate = Component.Update<
  typeof blockLayoutMorphSpec.model.Type,
  typeof blockLayoutMorphSpec.message.Type,
  never,
  typeof blockLayoutMorphSpec.props.Type
>;

export const blockLayoutMorphState = {
  ...blockLayoutMorphStateRaw,
  update: ($: BlockLayoutMorphStateUpdate, message: typeof blockLayoutMorphSpec.message.Type) =>
    blockLayoutMorphStateRaw.update($, message),
};
