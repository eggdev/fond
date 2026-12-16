import * as BlockProfilePageData from '@repo/design-system/ui/block-profile-page-data';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockProfilePageMessage = UiSchema.TaggedEnum({
  SelectedTab: { value: Schema.String },
  Starred: { id: Schema.String },
  Shared: {},
  StatsReady: {},
  SetOpen: { open: Schema.Boolean },
  Edited: { field: Schema.String, value: Schema.String },
  SavedProfile: {},
  Cancelled: {},
});

const Message = BlockProfilePageMessage;

export const blockProfilePageSpec = {
  name: 'DesignSystemBlockProfilePage',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    profile: Schema.Record(Schema.String, Schema.String),
    draft: Schema.Record(Schema.String, Schema.String),
    open: Schema.Boolean,
    tab: Schema.String,
    starred: Schema.Array(Schema.String),
    statsReady: Schema.Boolean,
    shareNonce: Schema.Number,
    invalid: Schema.Boolean,
    notice: Schema.String,
  }),
  message: BlockProfilePageMessage,
} as const;

const definition = Component.define(blockProfilePageSpec);
export type BlockProfilePageModel = (typeof blockProfilePageSpec)['model']['Type'];
type Update = Component.Update<
  BlockProfilePageModel,
  typeof Message.Type,
  never,
  typeof blockProfilePageSpec.props.Type
>;

const state = {
  init: definition.init(() => ({
    profile: BlockProfilePageData.INITIAL_PROFILE,
    draft: BlockProfilePageData.INITIAL_PROFILE,
    open: false,
    tab: 'activity',
    starred: ['saturday'],
    statsReady: false,
    shareNonce: 0,
    invalid: false,
    notice: '',
  })),
  update: definition.update({
    SelectedTab: ($, { value }) => $.evolve({ tab: value }),
    Starred: ($, { id }) => {
      const on = $.model.starred.includes(id);
      const title =
        BlockProfilePageData.PROFILE_PROJECTS.find((p) => p.id === id)?.title ?? 'project';
      return $.evolve({
        starred: on ? $.model.starred.filter((s) => s !== id) : [...$.model.starred, id],
        notice: `${on ? 'Unstarred' : 'Starred'} ${title}.`,
      });
    },
    Shared: ($) =>
      $.evolve({
        shareNonce: $.model.shareNonce + 1,
        notice: `Share this link: https://${BlockProfilePageData.PROFILE_SITE}`,
      }),
    StatsReady: ($) => $.evolve({ statsReady: true }),
    SetOpen: ($, { open }) =>
      open
        ? $.evolve({ open: true, draft: $.model.profile, invalid: false })
        : $.evolve({ open: false, draft: $.model.profile, invalid: false }),
    Edited: ($, { field, value }) =>
      $.evolve({
        draft: { ...$.model.draft, [field]: value },
        invalid: field === 'name' ? false : $.model.invalid,
      }),
    SavedProfile: ($) => {
      if (($.model.draft['name'] ?? '').trim() === '') {
        return $.evolve({ invalid: true });
      }
      const trimmed = Object.fromEntries(
        BlockProfilePageData.PROFILE_FIELDS.map((f) => [f.id, ($.model.draft[f.id] ?? '').trim()]),
      );
      const changed = BlockProfilePageData.PROFILE_FIELDS.filter(
        (f) => trimmed[f.id] !== $.model.profile[f.id],
      ).length;
      return $.evolve({
        profile: trimmed,
        draft: trimmed,
        open: false,
        invalid: false,
        notice:
          changed === 0
            ? 'No changes to save.'
            : `Profile saved. ${changed} ${changed === 1 ? 'field' : 'fields'} changed.`,
      });
    },
    Cancelled: ($) => $.evolve({ open: false, draft: $.model.profile, invalid: false }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    !model.statsReady &&
      Subscription.make('block-profile-page-stats', 'ready', () =>
        Stream.fromEffect(Effect.sleep('60 millis')).pipe(Stream.as(Message.StatsReady())),
      ),
  ]),
};

const blockProfilePageStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function profileInitials(name: string): string {
  return name
    .split(/\s+/u)
    .filter((w) => w !== '')
    .slice(0, 2)
    .map((w) => (w[0] ?? '').toUpperCase())
    .join('');
}

export function profileHref(site: string): string {
  return /^https?:\/\//u.test(site) ? site : `https://${site}`;
}

type BlockProfilePageStateUpdate = Component.Update<
  typeof blockProfilePageSpec.model.Type,
  typeof blockProfilePageSpec.message.Type,
  never,
  typeof blockProfilePageSpec.props.Type
>;

export const blockProfilePageState = {
  ...blockProfilePageStateRaw,
  update: ($: BlockProfilePageStateUpdate, message: typeof blockProfilePageSpec.message.Type) =>
    blockProfilePageStateRaw.update($, message),
};
