import * as BlockAvailabilityPickerData from '@repo/design-system/ui/block-availability-picker-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockAvailabilityPickerMessage = UiSchema.TaggedEnum({
  PickedDay: { day: Schema.Number },
  PickedSlot: { slot: Schema.Number },
  Confirmed: {},
});

export const blockAvailabilityPickerSpec = {
  name: 'DesignSystemBlockAvailabilityPicker',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({ day: Schema.Number, slot: Schema.Number, confirmed: Schema.Boolean }),
  message: BlockAvailabilityPickerMessage,
} as const;

const definition = Component.define(blockAvailabilityPickerSpec);
const Message = BlockAvailabilityPickerMessage;

const state = {
  init: definition.init(() => ({ day: 2, slot: 0, confirmed: false })),
  update: definition.update({
    PickedDay: ($, { day }) => {
      const picked = BlockAvailabilityPickerData.DAYS[day];
      return $.model.day === day || picked === undefined
        ? $.model
        : $.evolve({
            day,
            slot: BlockAvailabilityPickerData.defaultSlot(picked),
            confirmed: false,
          });
    },
    PickedSlot: ($, { slot }) =>
      $.model.slot === slot ? $.model : $.evolve({ slot, confirmed: false }),
    Confirmed: ($) => $.evolve({ confirmed: true }),
  }),
};

type Model = typeof blockAvailabilityPickerSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockAvailabilityPickerSpec.props.Type
>;

const blockAvailabilityPickerStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** The day and slot that are picked, who would miss the slot and how the choice reads. */
export function blockAvailabilityPickerView(model: Model) {
  const day = BlockAvailabilityPickerData.DAYS[model.day] ?? BlockAvailabilityPickerData.DAYS[0];
  const bits = day.slots[model.slot] ?? '';
  return {
    day,
    busy: BlockAvailabilityPickerData.busyCount(bits),
    people: BlockAvailabilityPickerData.INVITEES.length,
    chosen: `${day.long}, ${day.date}, ${BlockAvailabilityPickerData.range(model.slot)}`,
  };
}

type BlockAvailabilityPickerStateUpdate = Component.Update<
  typeof blockAvailabilityPickerSpec.model.Type,
  typeof blockAvailabilityPickerSpec.message.Type,
  never,
  typeof blockAvailabilityPickerSpec.props.Type
>;

export const blockAvailabilityPickerState = {
  ...blockAvailabilityPickerStateRaw,
  update: (
    $: BlockAvailabilityPickerStateUpdate,
    message: typeof blockAvailabilityPickerSpec.message.Type,
  ) => blockAvailabilityPickerStateRaw.update($, message),
};
