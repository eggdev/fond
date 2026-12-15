import * as BlockFeedbackBoardData from '@repo/design-system/ui/block-feedback-board-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockFeedbackBoardModel = Schema.Struct({
  items: Schema.Array(BlockFeedbackBoardData.FeedbackItem),
  filter: Schema.String,
  sort: Schema.String,
  open: Schema.Array(Schema.String),
  composing: Schema.Boolean,
  idea: Schema.String,
  area: Schema.String,
  drafts: Schema.Record(Schema.String, Schema.String),
  fresh: Schema.Array(Schema.String),
  nextId: Schema.Number,
  focusSeq: Schema.Number,
  focusTarget: Schema.String,
});
export type BlockFeedbackBoardModel = typeof BlockFeedbackBoardModel.Type;

export const BlockFeedbackBoardMessage = UiSchema.TaggedEnum({
  Filtered: { value: Schema.String },
  Sorted: { value: Schema.String },
  Voted: { id: Schema.String },
  ThreadToggled: { id: Schema.String },
  FormToggled: {},
  IdeaTyped: { value: Schema.String },
  AreaPicked: { id: Schema.String, focus: Schema.Boolean },
  Posted: {},
  Cancelled: {},
  CommentTyped: { id: Schema.String, value: Schema.String },
  CommentPosted: { id: Schema.String },
});
export type BlockFeedbackBoardMessage = typeof BlockFeedbackBoardMessage.Type;

export const blockFeedbackBoardSpec = {
  name: 'BlockFeedbackBoard',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockFeedbackBoardModel,
  message: BlockFeedbackBoardMessage,
} as const;

const definition = Component.define(blockFeedbackBoardSpec);

const blockFeedbackBoardStateRaw = {
  init: definition.init((): BlockFeedbackBoardModel => ({
    items: BlockFeedbackBoardData.INITIAL_FEEDBACK_ITEMS,
    filter: 'all',
    sort: 'top',
    open: [],
    composing: false,
    idea: '',
    area: 'calendar',
    drafts: {},
    fresh: [],
    nextId: 7,
    focusSeq: 0,
    focusTarget: '',
  })),
  update: definition.update({
    Filtered: ($, { value }) => $.evolve({ filter: value, fresh: [] }),
    Sorted: ($, { value }) => $.evolve({ sort: value, fresh: [] }),
    Voted: ($, { id }) =>
      $.evolve({
        items: $.model.items.map((i) =>
          i.id === id ? { ...i, voted: !i.voted, votes: i.votes + (i.voted ? -1 : 1) } : i,
        ),
      }),
    ThreadToggled: ($, { id }) =>
      $.evolve({
        open: $.model.open.includes(id)
          ? $.model.open.filter((x) => x !== id)
          : [...$.model.open, id],
      }),
    FormToggled: ($) =>
      $.model.composing
        ? $.evolve({ composing: false, idea: '' })
        : $.evolve({ composing: true, focusSeq: $.model.focusSeq + 1, focusTarget: 'idea' }),
    IdeaTyped: ($, { value }) => $.evolve({ idea: value }),
    AreaPicked: ($, { id, focus }) =>
      $.evolve({
        area: id,
        ...(focus ? { focusSeq: $.model.focusSeq + 1, focusTarget: `area-${id}` } : {}),
      }),
    Posted: ($) => {
      const title = $.model.idea.trim();
      if (title === '') {
        return $.model;
      }
      const id = `i${$.model.nextId}`;
      const item: BlockFeedbackBoardData.FeedbackItem = {
        id,
        title,
        desc: 'Posted from the board.',
        status: 'review',
        area: $.model.area,
        votes: 1,
        voted: true,
        comments: 0,
        author: BlockFeedbackBoardData.FEEDBACK_ME,
        when: 'today',
        age: 0,
        voters: [],
        thread: [],
      };
      return $.evolve({
        items: [item, ...$.model.items],
        composing: false,
        idea: '',
        nextId: $.model.nextId + 1,
        fresh: [id],
        focusSeq: $.model.focusSeq + 1,
        focusTarget: 'new-request',
      });
    },
    Cancelled: ($) =>
      $.model.composing
        ? $.evolve({
            composing: false,
            idea: '',
            focusSeq: $.model.focusSeq + 1,
            focusTarget: 'new-request',
          })
        : $.model,
    CommentTyped: ($, { id, value }) => $.evolve({ drafts: { ...$.model.drafts, [id]: value } }),
    CommentPosted: ($, { id }) => {
      const text = ($.model.drafts[id] ?? '').trim();
      if (text === '') {
        return $.model;
      }
      return $.evolve({
        items: $.model.items.map((i) =>
          i.id === id
            ? {
                ...i,
                comments: i.comments + 1,
                thread: [
                  ...i.thread,
                  { who: BlockFeedbackBoardData.FEEDBACK_ME, when: 'today', text },
                ],
              }
            : i,
        ),
        drafts: { ...$.model.drafts, [id]: '' },
      });
    },
  }),
};

export function blockFeedbackBoardView(model: BlockFeedbackBoardModel) {
  const count = (value: string) =>
    value === 'all' ? model.items.length : model.items.filter((i) => i.status === value).length;
  const filterLabel =
    BlockFeedbackBoardData.FEEDBACK_FILTERS.find((f) => f.value === model.filter)?.label ?? 'All';
  const visible = model.items
    .filter((i) => model.filter === 'all' || i.status === model.filter)
    .map((item, index) => ({ item, index }))
    .toSorted((a, b) => {
      const fresh =
        Number(model.fresh.includes(b.item.id)) - Number(model.fresh.includes(a.item.id));
      if (fresh !== 0) {
        return fresh;
      }
      const by = model.sort === 'new' ? a.item.age - b.item.age : b.item.votes - a.item.votes;
      return by || a.index - b.index;
    })
    .map((x) => x.item);
  return { count, filterLabel, visible };
}

type BlockFeedbackBoardStateUpdate = Component.Update<
  typeof blockFeedbackBoardSpec.model.Type,
  typeof blockFeedbackBoardSpec.message.Type,
  never,
  typeof blockFeedbackBoardSpec.props.Type
>;

export const blockFeedbackBoardState = {
  ...blockFeedbackBoardStateRaw,
  update: ($: BlockFeedbackBoardStateUpdate, message: typeof blockFeedbackBoardSpec.message.Type) =>
    blockFeedbackBoardStateRaw.update($, message),
};
