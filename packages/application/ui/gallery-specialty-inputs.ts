import type { Update } from '@repo/application/ui/update';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const sampleInputMessage = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  NumberChanged: { value: Schema.Number },
  TagsChanged: { tags: Schema.Array(Schema.String) },
  LimitedChanged: { limited: Schema.Array(Schema.String) },
});
export const sampleInputSpec = {
  name: 'GallerySpecialtyInput',
  props: Schema.Literals(['number-input', 'password-input', 'tag-input', 'search-input']),
  model: Schema.Struct({
    query: Schema.String,
    quantity: Schema.Number,
    tags: Schema.Array(Schema.String),
    limited: Schema.Array(Schema.String),
  }),
  message: sampleInputMessage,
} as const;
const definition = Component.define({
  ...sampleInputSpec,
  props: Schema.Struct({ kind: sampleInputSpec.props }),
});
export const sampleInputState = {
  init: () => ({ query: '', quantity: 2, tags: ['design', 'ui'], limited: ['one', 'two'] }),
  update: {
    Typed: ($: Update<typeof definition>, { value }: typeof sampleInputMessage.cases.Typed.Type) =>
      $.evolve({ query: value }),
    NumberChanged: (
      $: Update<typeof definition>,
      { value }: typeof sampleInputMessage.cases.NumberChanged.Type,
    ) => $.evolve({ quantity: value }),
    TagsChanged: (
      $: Update<typeof definition>,
      { tags }: typeof sampleInputMessage.cases.TagsChanged.Type,
    ) => $.evolve({ tags }),
    LimitedChanged: (
      $: Update<typeof definition>,
      { limited }: typeof sampleInputMessage.cases.LimitedChanged.Type,
    ) => $.evolve({ limited }),
  },
};
