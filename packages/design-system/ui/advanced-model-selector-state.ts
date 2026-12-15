import * as AdvancedModelSelectorOptions from '@repo/design-system/ui/advanced-model-selector-options';
import type { ModelInfo } from '@repo/design-system/ui/advanced-model-selector-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

const settingSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  values: Schema.Array(Schema.String),
  default: Schema.String,
});

export const modelInfoSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  provider: Schema.String,
  category: Schema.String,
  description: Schema.String,
  context: Schema.String,
  input: Schema.String,
  output: Schema.String,
  ratings: Schema.Array(Schema.Struct({ label: Schema.String, value: Schema.Number })),
  settings: Schema.Array(settingSchema),
});

export const modelSelectorMessage = UiSchema.TaggedEnum({
  Toggled: {},
  Closed: { refocus: Schema.Boolean },
  Searched: { value: Schema.String },
  CategoryPicked: { category: Schema.String },
  Highlighted: { id: Schema.String },
  KeyPressed: { key: Schema.String },
  Picked: { id: Schema.String },
  Set: { model: Schema.String, setting: Schema.String, value: Schema.String },
  Typed: { value: Schema.String },
  Submitted: {},
});

export const modelSelectorEvent = UiSchema.TaggedEnum({
  ModelChanged: { id: Schema.String },
  Submitted: {
    prompt: Schema.String,
    model: Schema.String,
    settings: Schema.Record(Schema.String, Schema.String),
  },
});

export const modelSelectorSpec = {
  name: 'AdvancedModelSelector',
  props: Schema.Struct({
    uid: Schema.String,
    models: Schema.Array(modelInfoSchema),
    defaultModel: Schema.String,
    placeholder: Schema.String,
    prompt: Schema.String,
    statusIdle: Schema.String,
    statusSent: Schema.String,
    sendLabel: Schema.String,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    open: Schema.Boolean,
    query: Schema.String,
    category: Schema.String,
    selected: Schema.String,
    active: Schema.String,
    settings: Schema.Record(Schema.String, Schema.String),
    prompt: Schema.String,
    sent: Schema.Boolean,
    searchSeq: Schema.Number,
    triggerSeq: Schema.Number,
  }),
  message: modelSelectorMessage,
  events: modelSelectorEvent,
} as const;

type Update = Component.Update<
  typeof modelSelectorSpec.model.Type,
  typeof modelSelectorMessage.Type,
  typeof modelSelectorEvent.Type,
  typeof modelSelectorSpec.props.Type
>;

type Models = ReadonlyArray<Pick<ModelInfo, 'id' | 'name' | 'provider' | 'category'>>;

export const settingKey = (model: string, setting: string) => `${model}:${setting}`;

/** `All`, then each category once, in the order the models list them. */
export const categoriesOf = (models: Models): ReadonlyArray<string> => [
  AdvancedModelSelectorOptions.allModelsCategory,
  ...new Set(models.map((model) => model.category)),
];

/** The models whose name or provider holds the query, within the category. */
export function filterModels<T extends Models[number]>(
  models: ReadonlyArray<T>,
  query: string,
  category: string,
): ReadonlyArray<T> {
  const needle = query.trim().toLowerCase();
  return models.filter(
    (model) =>
      (category === AdvancedModelSelectorOptions.allModelsCategory ||
        model.category === category) &&
      (needle === '' || `${model.name} ${model.provider}`.toLowerCase().includes(needle)),
  );
}

const matchesOf = ($: Update) => filterModels($.props.models, $.model.query, $.model.category);

function closePanel($: Update, refocus: boolean) {
  if (!$.model.open) {
    return $.model;
  }
  const closed = $.evolve({ open: false, active: '' });
  return refocus ? closed.evolve({ triggerSeq: (n) => n + 1 }) : closed;
}

function pick($: Update, id: string) {
  const closed = $.evolve({
    selected: id,
    open: false,
    active: '',
    triggerSeq: (n) => n + 1,
  });
  return id === $.model.selected ? closed : closed.emit(modelSelectorEvent.ModelChanged({ id }));
}

function moveActive($: Update, key: string) {
  const ids = matchesOf($).map((model) => model.id);
  if (ids.length === 0) {
    return $.model;
  }
  const at = ids.indexOf($.model.active);
  let next = at === -1 ? ids.length - 1 : Math.max(0, at - 1);
  if (key === 'Home') {
    next = 0;
  } else if (key === 'End') {
    next = ids.length - 1;
  } else if (key === 'ArrowDown') {
    next = Math.min(ids.length - 1, at + 1);
  }
  return $.evolve({ active: ids[next] ?? '' });
}

export const modelSelectorState = {
  init: ($: { readonly props: typeof modelSelectorSpec.props.Type }) => ({
    open: false,
    query: '',
    category: AdvancedModelSelectorOptions.allModelsCategory,
    selected: $.props.defaultModel || $.props.models[0]?.id || '',
    active: '',
    settings: Object.fromEntries<string>([]),
    prompt: $.props.prompt,
    sent: false,
    searchSeq: 0,
    triggerSeq: 0,
  }),
  update: {
    Toggled: ($: Update) =>
      $.model.open
        ? closePanel($, true)
        : $.evolve({
            open: true,
            query: '',
            category: AdvancedModelSelectorOptions.allModelsCategory,
            active: '',
            searchSeq: (n) => n + 1,
          }),
    Closed: ($: Update, { refocus }: { readonly refocus: boolean }) => closePanel($, refocus),
    Searched: ($: Update, { value }: { readonly value: string }) =>
      $.evolve({ query: value, active: '' }),
    CategoryPicked: ($: Update, { category }: { readonly category: string }) =>
      $.evolve({ category, active: '' }),
    Highlighted: ($: Update, { id }: { readonly id: string }) =>
      $.model.active === id ? $.model : $.evolve({ active: id }),
    KeyPressed: ($: Update, { key }: { readonly key: string }) => {
      if (!$.model.open) {
        return $.model;
      }
      if (key === 'Escape') {
        return closePanel($, true);
      }
      if (key === 'Enter') {
        const target = $.model.active === '' ? matchesOf($)[0]?.id : $.model.active;
        return target === undefined ? $.model : pick($, target);
      }
      return moveActive($, key);
    },
    Picked: ($: Update, { id }: { readonly id: string }) => pick($, id),
    Set: (
      $: Update,
      { model, setting, value }: { model: string; setting: string; value: string },
    ) => $.evolve({ settings: { ...$.model.settings, [settingKey(model, setting)]: value } }),
    Typed: ($: Update, { value }: { readonly value: string }) =>
      $.evolve({ prompt: value, sent: false }),
    Submitted: ($: Update) => {
      const prompt = $.model.prompt.trim();
      const info = $.props.models.find((model) => model.id === $.model.selected);
      if (prompt === '' || info === undefined) {
        return $.model;
      }
      const settings: globalThis.Record<string, string> = {};
      for (const setting of info.settings) {
        settings[setting.id] = $.model.settings[settingKey(info.id, setting.id)] ?? setting.default;
      }
      return $.evolve({ sent: true }).emit(
        modelSelectorEvent.Submitted({ prompt, model: info.id, settings }),
      );
    },
  },
};
