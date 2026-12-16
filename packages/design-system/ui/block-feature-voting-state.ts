import * as BlockFeatureVotingData from '@repo/design-system/ui/block-feature-voting-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockFeatureVotingModel = Schema.Struct({
  ideas: Schema.Array(BlockFeatureVotingData.FeatureIdea),
  sort: Schema.String,
  composing: Schema.Boolean,
  idea: Schema.String,
  area: Schema.String,
  fresh: Schema.Array(Schema.String),
  nextId: Schema.Number,
  announce: Schema.String,
  focusSeq: Schema.Number,
  focusTarget: Schema.String,
});
export type BlockFeatureVotingModel = typeof BlockFeatureVotingModel.Type;

export const BlockFeatureVotingMessage = UiSchema.TaggedEnum({
  Sorted: { value: Schema.String },
  Voted: { id: Schema.String },
  FormToggled: {},
  IdeaTyped: { value: Schema.String },
  AreaPicked: { id: Schema.String, focus: Schema.Boolean },
  Posted: {},
  Cancelled: {},
});
export type BlockFeatureVotingMessage = typeof BlockFeatureVotingMessage.Type;

export const blockFeatureVotingSpec = {
  name: 'BlockFeatureVoting',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockFeatureVotingModel,
  message: BlockFeatureVotingMessage,
} as const;

const definition = Component.define(blockFeatureVotingSpec);

const blockFeatureVotingStateRaw = {
  init: definition.init((): BlockFeatureVotingModel => ({
    ideas: BlockFeatureVotingData.INITIAL_FEATURE_IDEAS,
    sort: 'top',
    composing: false,
    idea: '',
    area: 'calendar',
    fresh: [],
    nextId: 7,
    announce: '',
    focusSeq: 0,
    focusTarget: '',
  })),
  update: definition.update({
    Sorted: ($, { value }) => $.evolve({ sort: value, fresh: [] }),
    Voted: ($, { id }) => {
      const idea = $.model.ideas.find((i) => i.id === id);
      if (idea === undefined) {
        return $.model;
      }
      return $.evolve({
        ideas: $.model.ideas.map((i) =>
          i.id === id ? { ...i, voted: !i.voted, votes: i.votes + (i.voted ? -1 : 1) } : i,
        ),
        announce: idea.voted ? `Vote removed from ${idea.title}.` : `You voted for ${idea.title}.`,
      });
    },
    FormToggled: ($) =>
      $.model.composing
        ? $.evolve({
            composing: false,
            idea: '',
            focusSeq: $.model.focusSeq + 1,
            focusTarget: 'suggest',
          })
        : $.evolve({ composing: true, focusSeq: $.model.focusSeq + 1, focusTarget: 'idea' }),
    IdeaTyped: ($, { value }) => $.evolve({ idea: value }),
    AreaPicked: ($, { id, focus }) =>
      $.evolve({
        area: id,
        ...(focus ? { focusSeq: $.model.focusSeq + 1, focusTarget: `area-${id}` } : {}),
      }),
    Posted: ($) => {
      const raw = $.model.idea.trim();
      if (raw.length < 4) {
        return $.model;
      }
      const title = raw.charAt(0).toUpperCase() + raw.slice(1);
      const id = `i${$.model.nextId}`;
      const idea: BlockFeatureVotingData.FeatureIdea = {
        id,
        title,
        status: 'review',
        area: $.model.area,
        votes: 1,
        voted: true,
        comments: 0,
        age: 0,
        trend: 100,
        voters: [],
      };
      return $.evolve({
        ideas: [idea, ...$.model.ideas],
        composing: false,
        idea: '',
        nextId: $.model.nextId + 1,
        fresh: [id],
        announce: `Posted: ${title}.`,
        focusSeq: $.model.focusSeq + 1,
        focusTarget: 'suggest',
      });
    },
    Cancelled: ($) =>
      $.model.composing
        ? $.evolve({
            composing: false,
            idea: '',
            focusSeq: $.model.focusSeq + 1,
            focusTarget: 'suggest',
          })
        : $.model,
  }),
};

export function blockFeatureVotingView(model: BlockFeatureVotingModel) {
  const total = model.ideas.reduce((n, i) => n + i.votes, 0);
  const votedCount = model.ideas.filter((i) => i.voted).length;
  const sorted = model.ideas
    .map((idea, index) => ({ idea, index }))
    .toSorted((a, b) => {
      const fresh =
        Number(model.fresh.includes(b.idea.id)) - Number(model.fresh.includes(a.idea.id));
      if (fresh !== 0) {
        return fresh;
      }
      let by = b.idea.votes - a.idea.votes;
      if (model.sort === 'new') {
        by = a.idea.age - b.idea.age;
      } else if (model.sort === 'trending') {
        by = b.idea.trend - a.idea.trend;
      }
      return by || a.index - b.index;
    })
    .map((x) => x.idea);
  const similar = model.composing
    ? BlockFeatureVotingData.similarFeatureIdeas(model.idea, model.ideas)
    : [];
  const typedEnough = model.idea.trim().length >= 4;
  return { total, votedCount, sorted, similar, typedEnough };
}

type BlockFeatureVotingStateUpdate = Component.Update<
  typeof blockFeatureVotingSpec.model.Type,
  typeof blockFeatureVotingSpec.message.Type,
  never,
  typeof blockFeatureVotingSpec.props.Type
>;

export const blockFeatureVotingState = {
  ...blockFeatureVotingStateRaw,
  update: ($: BlockFeatureVotingStateUpdate, message: typeof blockFeatureVotingSpec.message.Type) =>
    blockFeatureVotingStateRaw.update($, message),
};
