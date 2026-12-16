import * as BlockHelpCenterData from '@repo/design-system/ui/block-help-center-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockHelpCenterMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Cleared: {},
  Tried: { text: Schema.String },
  Picked: { delta: Schema.Number },
  OpenedArticle: { id: Schema.String },
  OpenedTopic: { id: Schema.String },
  Back: {},
  Spied: { id: Schema.String },
  Jumped: { id: Schema.String },
  Helpful: { value: Schema.String },
});

export const blockHelpCenterSpec = {
  name: 'DesignSystemBlockHelpCenter',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    view: Schema.String,
    topic: Schema.String,
    article: Schema.String,
    query: Schema.String,
    pick: Schema.Number,
    active: Schema.String,
    jumpSeq: Schema.Number,
    jumpId: Schema.String,
    helpful: Schema.String,
    focusSeq: Schema.Number,
  }),
  message: BlockHelpCenterMessage,
} as const;

const definition = Component.define(blockHelpCenterSpec);
const Message = BlockHelpCenterMessage;

export type BlockHelpCenterModel = (typeof blockHelpCenterSpec.model)['Type'];

const state = {
  init: definition.init(() => ({
    view: 'home',
    topic: '',
    article: '',
    query: '',
    pick: -1,
    active: '',
    jumpSeq: 0,
    jumpId: '',
    helpful: '',
    focusSeq: 0,
  })),
  update: definition.update({
    Typed: ($, { value }) => $.evolve({ query: value, pick: -1 }),
    Cleared: ($) => $.evolve({ query: '', pick: -1, focusSeq: $.model.focusSeq + 1 }),
    Tried: ($, { text }) => $.evolve({ query: text, pick: -1, focusSeq: $.model.focusSeq + 1 }),
    Picked: ($, { delta }) => {
      const hits = BlockHelpCenterData.searchArticles(
        BlockHelpCenterData.HELP_ARTICLES,
        $.model.query,
      ).length;
      return hits === 0
        ? $.model
        : $.evolve({ pick: Math.min(hits - 1, Math.max(0, $.model.pick + delta)) });
    },
    OpenedArticle: ($, { id }) => {
      const article = BlockHelpCenterData.HELP_ARTICLES.find((a) => a.id === id);
      if (article === undefined) {
        return $.model;
      }
      return $.evolve({
        view: 'article',
        article: id,
        topic: article.topic,
        active: article.sections[0]?.id ?? '',
        helpful: '',
        query: '',
        pick: -1,
      });
    },
    OpenedTopic: ($, { id }) =>
      $.evolve({ view: 'topic', topic: id, article: '', query: '', pick: -1 }),
    Back: ($) =>
      $.model.view === 'article'
        ? $.evolve({ view: 'topic', article: '', helpful: '' })
        : $.evolve({ view: 'home', topic: '', article: '' }),
    Spied: ($, { id }) => ($.model.active === id ? $.model : $.evolve({ active: id })),
    Jumped: ($, { id }) => $.evolve({ active: id, jumpId: id, jumpSeq: $.model.jumpSeq + 1 }),
    Helpful: ($, { value }) => $.evolve({ helpful: value }),
  }),
};

type Update = Component.Update<
  BlockHelpCenterModel,
  typeof Message.Type,
  never,
  typeof blockHelpCenterSpec.props.Type
>;

const blockHelpCenterStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

const countIn = (id: string) =>
  BlockHelpCenterData.HELP_ARTICLES.filter((a) => a.topic === id).length;

export function blockHelpCenterView(model: BlockHelpCenterModel) {
  const searching = model.query.trim() !== '';
  const hits = searching
    ? BlockHelpCenterData.searchArticles(BlockHelpCenterData.HELP_ARTICLES, model.query)
    : [];
  const topic = BlockHelpCenterData.HELP_TOPICS.find((t) => t.id === model.topic);
  const article = BlockHelpCenterData.HELP_ARTICLES.find((a) => a.id === model.article);

  return { searching, hits, topic, article, countIn };
}

type BlockHelpCenterStateUpdate = Component.Update<
  typeof blockHelpCenterSpec.model.Type,
  typeof blockHelpCenterSpec.message.Type,
  never,
  typeof blockHelpCenterSpec.props.Type
>;

export const blockHelpCenterState = {
  ...blockHelpCenterStateRaw,
  update: ($: BlockHelpCenterStateUpdate, message: typeof blockHelpCenterSpec.message.Type) =>
    blockHelpCenterStateRaw.update($, message),
};
