import * as BlockSettingsCommandData from '@repo/design-system/ui/block-settings-command-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockSettingsCommandMessage = UiSchema.TaggedEnum({
  SetValue: { id: Schema.String, value: Schema.String },
  SetOpen: { open: Schema.Boolean },
  Jumped: { target: Schema.String },
  Spied: { section: Schema.String },
});

export const blockSettingsCommandSpec = {
  name: 'DesignSystemBlockSettingsCommand',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    values: Schema.Record(Schema.String, Schema.String),
    open: Schema.Boolean,
    section: Schema.String,
    nonce: Schema.Number,
    target: Schema.String,
  }),
  message: BlockSettingsCommandMessage,
} as const;

const definition = Component.define(blockSettingsCommandSpec);
const Message = BlockSettingsCommandMessage;

const state = {
  init: definition.init(() => ({
    values: Object.fromEntries(
      BlockSettingsCommandData.COMMAND_SETTINGS.map((s) => [s.id, s.initial]),
    ),
    open: false,
    section: 'general',
    nonce: 0,
    target: '',
  })),
  update: definition.update({
    SetValue: ($, { id, value }) => $.evolve({ values: { ...$.model.values, [id]: value } }),
    SetOpen: ($, { open }) => $.evolve({ open }),
    Jumped: ($, { target }) => {
      const section = target.startsWith('section:')
        ? target.slice(8)
        : (BlockSettingsCommandData.COMMAND_SETTINGS.find((s) => s.id === target)?.section ??
          $.model.section);
      return $.evolve({ section, target, nonce: $.model.nonce + 1, open: false });
    },
    Spied: ($, { section }) => $.evolve({ section }),
  }),
};

type Model = typeof blockSettingsCommandSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockSettingsCommandSpec.props.Type
>;

const blockSettingsCommandStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

type BlockSettingsCommandStateUpdate = Component.Update<
  typeof blockSettingsCommandSpec.model.Type,
  typeof blockSettingsCommandSpec.message.Type,
  never,
  typeof blockSettingsCommandSpec.props.Type
>;

export const blockSettingsCommandState = {
  ...blockSettingsCommandStateRaw,
  update: (
    $: BlockSettingsCommandStateUpdate,
    message: typeof blockSettingsCommandSpec.message.Type,
  ) => blockSettingsCommandStateRaw.update($, message),
};
