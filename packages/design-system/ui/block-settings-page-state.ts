import * as BlockSettingsPageData from '@repo/design-system/ui/block-settings-page-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockSettingsPageMessage = UiSchema.TaggedEnum({
  SelectedSection: { id: Schema.String },
  Typed: { key: Schema.String, value: Schema.String },
  Toggled: { key: Schema.String, on: Schema.Boolean },
  ChangedPhoto: {},
  RemovedPhoto: {},
  Discarded: {},
  Saved: {},
});

export const blockSettingsPageSpec = {
  name: 'DesignSystemBlockSettingsPage',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    section: Schema.String,
    saved: Schema.Record(Schema.String, Schema.String),
    draft: Schema.Record(Schema.String, Schema.String),
    notice: Schema.NullOr(Schema.String),
  }),
  message: BlockSettingsPageMessage,
} as const;

const definition = Component.define(blockSettingsPageSpec);
const Message = BlockSettingsPageMessage;

const state = {
  init: definition.init(() => ({
    section: 'profile',
    saved: BlockSettingsPageData.INITIAL_SETTINGS,
    draft: BlockSettingsPageData.INITIAL_SETTINGS,
    notice: null,
  })),
  update: definition.update({
    SelectedSection: ($, { id }) => $.evolve({ section: id }),
    Typed: ($, { key, value }) =>
      $.evolve({ draft: { ...$.model.draft, [key]: value }, notice: null }),
    Toggled: ($, { key, on }) =>
      $.evolve({ draft: { ...$.model.draft, [key]: on ? '1' : '0' }, notice: null }),
    ChangedPhoto: ($) => {
      const current = $.model.draft['photo'] ?? '0';
      const next =
        current === 'none' ? 0 : (Number(current) + 1) % BlockSettingsPageData.PHOTO_HUES.length;
      return $.evolve({ draft: { ...$.model.draft, photo: String(next) }, notice: null });
    },
    RemovedPhoto: ($) => $.evolve({ draft: { ...$.model.draft, photo: 'none' }, notice: null }),
    Discarded: ($) => $.evolve({ draft: $.model.saved, notice: null }),
    Saved: ($) => {
      const n = BlockSettingsPageData.changedKeys($.model.saved, $.model.draft).length;
      if (n === 0) {
        return $.model;
      }
      return $.evolve({
        saved: $.model.draft,
        notice: `${n} ${n === 1 ? 'change' : 'changes'} saved.`,
      });
    },
  }),
};

type Model = typeof blockSettingsPageSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockSettingsPageSpec.props.Type
>;

const blockSettingsPageStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function blockSettingsPageView(model: Model) {
  const pending = BlockSettingsPageData.changedKeys(model.saved, model.draft).length;
  const photo = model.draft['photo'] ?? '0';
  const hasPhoto = photo !== 'none';
  return { pending, photo, hasPhoto };
}

type BlockSettingsPageStateUpdate = Component.Update<
  typeof blockSettingsPageSpec.model.Type,
  typeof blockSettingsPageSpec.message.Type,
  never,
  typeof blockSettingsPageSpec.props.Type
>;

export const blockSettingsPageState = {
  ...blockSettingsPageStateRaw,
  update: ($: BlockSettingsPageStateUpdate, message: typeof blockSettingsPageSpec.message.Type) =>
    blockSettingsPageStateRaw.update($, message),
};
