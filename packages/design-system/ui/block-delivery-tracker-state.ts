import * as BlockDeliveryTrackerData from '@repo/design-system/ui/block-delivery-tracker-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockDeliveryTrackerMessage = UiSchema.TaggedEnum({
  PlayedNext: {},
  OpenedContact: {},
  ClosedContact: {},
  Called: {},
  Messaged: {},
  PickedNote: { note: Schema.String },
  SentNote: {},
});

const Message = BlockDeliveryTrackerMessage;

export const BlockDeliveryTrackerModel = Schema.Struct({
  stage: Schema.Number,
  contact: Schema.Boolean,
  toggled: Schema.Number,
  note: Schema.String,
  sent: Schema.Boolean,
  status: Schema.String,
});

export type BlockDeliveryTrackerModel = typeof BlockDeliveryTrackerModel.Type;

export const blockDeliveryTrackerSpec = {
  name: 'DesignSystemBlockDeliveryTracker',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockDeliveryTrackerModel,
  message: Message,
} as const;

const definition = Component.define(blockDeliveryTrackerSpec);

const blockDeliveryTrackerStateRaw = {
  init: definition.init(() => ({
    stage: 2,
    contact: false,
    toggled: 0,
    note: BlockDeliveryTrackerData.DELIVERY_NOTES[0],
    sent: false,
    status: '',
  })),
  update: definition.update({
    PlayedNext: ($) =>
      $.evolve({
        stage:
          $.model.stage >= BlockDeliveryTrackerData.LAST_DELIVERY_STAGE ? 0 : $.model.stage + 1,
      }),
    OpenedContact: ($) => $.evolve({ contact: true, toggled: $.model.toggled + 1, status: '' }),
    ClosedContact: ($) => $.evolve({ contact: false, toggled: $.model.toggled + 1, status: '' }),
    Called: ($) => $.evolve({ status: 'Calling the driver on the depot line.' }),
    Messaged: ($) => $.evolve({ status: 'Message to the driver opened.' }),
    PickedNote: ($, { note }) => $.evolve({ note, sent: false, status: '' }),
    SentNote: ($) =>
      $.model.sent ? $.model : $.evolve({ sent: true, status: 'The driver has your note.' }),
  }),
};

export const blockDeliveryTrackerView = (model: BlockDeliveryTrackerModel) => {
  const stage =
    BlockDeliveryTrackerData.DELIVERY_STAGES[model.stage] ??
    BlockDeliveryTrackerData.DELIVERY_STAGES[0];
  if (stage === undefined) {
    throw new Error('Missing delivery stage');
  }
  const shown = BlockDeliveryTrackerData.DELIVERY_UPDATES.slice(0, model.stage + 1).toReversed();
  return { stage, shown };
};

type BlockDeliveryTrackerStateUpdate = Component.Update<
  typeof blockDeliveryTrackerSpec.model.Type,
  typeof blockDeliveryTrackerSpec.message.Type,
  never,
  typeof blockDeliveryTrackerSpec.props.Type
>;

export const blockDeliveryTrackerState = {
  ...blockDeliveryTrackerStateRaw,
  update: (
    $: BlockDeliveryTrackerStateUpdate,
    message: typeof blockDeliveryTrackerSpec.message.Type,
  ) => blockDeliveryTrackerStateRaw.update($, message),
};
