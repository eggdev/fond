import * as BlockTeamDirectoryData from '@repo/design-system/ui/block-team-directory-data';
import { Effect, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const COPY_RESET_MS = 1600;

export const BlockTeamDirectoryMessage = UiSchema.TaggedEnum({
  Searched: { value: Schema.String },
  SetGroup: { group: Schema.String },
  GroupKey: { key: Schema.String },
  Select: { id: Schema.String },
  ListKey: { key: Schema.String },
  Copy: {},
  CopyDone: {},
});

export const blockTeamDirectorySpec = {
  name: 'DesignSystemBlockTeamDirectory',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    query: Schema.String,
    group: Schema.String,
    selected: Schema.String,
    focusNonce: Schema.Number,
    focusId: Schema.String,
    copyNonce: Schema.Number,
    copied: Schema.Boolean,
  }),
  message: BlockTeamDirectoryMessage,
} as const;

const definition = Component.define(blockTeamDirectorySpec);
const Message = BlockTeamDirectoryMessage;

function nextGroupForKey(current: string, key: string): string | undefined {
  const index = Math.max(0, BlockTeamDirectoryData.GROUPS.map(String).indexOf(current));
  if (key === 'ArrowRight' || key === 'ArrowDown') {
    return BlockTeamDirectoryData.GROUPS[(index + 1) % BlockTeamDirectoryData.GROUPS.length];
  }
  if (key === 'ArrowLeft' || key === 'ArrowUp') {
    return BlockTeamDirectoryData.GROUPS[
      (index + BlockTeamDirectoryData.GROUPS.length - 1) % BlockTeamDirectoryData.GROUPS.length
    ];
  }
  if (key === 'Home') {
    return BlockTeamDirectoryData.GROUPS[0];
  }
  if (key === 'End') {
    return BlockTeamDirectoryData.GROUPS.at(-1);
  }
  return undefined;
}

function nextIndexForListKey(at: number, length: number, key: string): number {
  if (key === 'ArrowDown') {
    return Math.min(length - 1, at + 1);
  }
  if (key === 'ArrowUp') {
    return Math.max(0, at - 1);
  }
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return length - 1;
  }
  return -1;
}

const state = {
  init: definition.init(() => ({
    query: '',
    group: 'Everyone',
    selected: 'ao',
    focusNonce: 0,
    focusId: '',
    copyNonce: 0,
    copied: false,
  })),
  update: definition.update({
    Searched: ($, { value }) =>
      $.evolve({
        query: value,
        selected: BlockTeamDirectoryData.settleSelected(value, $.model.group, $.model.selected),
      }),
    SetGroup: ($, { group }) =>
      $.evolve({
        group,
        selected: BlockTeamDirectoryData.settleSelected($.model.query, group, $.model.selected),
      }),
    GroupKey: ($, { key }) => {
      const next = nextGroupForKey($.model.group, key);
      if (next === undefined) {
        return $.model;
      }
      return $.evolve({
        group: next,
        selected: BlockTeamDirectoryData.settleSelected($.model.query, next, $.model.selected),
        focusNonce: $.model.focusNonce + 1,
        focusId: `g:${next}`,
      });
    },
    Select: ($, { id }) => $.evolve({ selected: id, copied: false }),
    ListKey: ($, { key }) => {
      const visible = BlockTeamDirectoryData.inGroup(
        BlockTeamDirectoryData.matchingPeople($.model.query),
        $.model.group,
      );
      if (visible.length === 0) {
        return $.model;
      }
      const at = Math.max(
        0,
        visible.findIndex((p) => p.id === $.model.selected),
      );
      const next = nextIndexForListKey(at, visible.length, key);
      const person = visible[next];
      if (next < 0 || !person) {
        return $.model;
      }
      return $.evolve({
        selected: person.id,
        copied: false,
        focusNonce: $.model.focusNonce + 1,
        focusId: `p:${person.id}`,
      });
    },
    Copy: ($) => $.evolve({ copyNonce: $.model.copyNonce + 1, copied: true }),
    CopyDone: ($) => $.evolve({ copied: false }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.copied &&
      Subscription.make('block-team-directory-copy', model.copyNonce, () =>
        Stream.fromEffect(Effect.sleep(`${COPY_RESET_MS} millis`)).pipe(
          Stream.as(Message.CopyDone()),
        ),
      ),
  ]),
};

type Model = typeof blockTeamDirectorySpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockTeamDirectorySpec.props.Type
>;

const blockTeamDirectoryStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** Computes filtered people, active selection, and per-group counts for the view. */
export function blockTeamDirectoryView(model: Model) {
  const found = BlockTeamDirectoryData.matchingPeople(model.query);
  const visible = BlockTeamDirectoryData.inGroup(found, model.group);
  const current =
    BlockTeamDirectoryData.PEOPLE.find((p) => p.id === model.selected) ??
    BlockTeamDirectoryData.PEOPLE[0];
  const countFor = (group: string) => BlockTeamDirectoryData.inGroup(found, group).length;
  return { found, visible, current, countFor };
}

type BlockTeamDirectoryStateUpdate = Component.Update<
  typeof blockTeamDirectorySpec.model.Type,
  typeof blockTeamDirectorySpec.message.Type,
  never,
  typeof blockTeamDirectorySpec.props.Type
>;

export const blockTeamDirectoryState = {
  ...blockTeamDirectoryStateRaw,
  update: ($: BlockTeamDirectoryStateUpdate, message: typeof blockTeamDirectorySpec.message.Type) =>
    blockTeamDirectoryStateRaw.update($, message),
};
