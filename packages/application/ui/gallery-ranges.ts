import type { Update } from '@repo/application/ui/update';
import { Function, Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

const numbers = Schema.Array(Schema.Number);
export const RangeDemoMessage = UiSchema.TaggedEnum({
  Advance: {},
  Reset: {},
  Values: { values: numbers },
  Range: { values: numbers },
  Commit: { values: numbers },
  Volume: { value: Schema.Number },
  Budget: { value: Schema.Number },
  Rate: { value: Schema.Number },
});
export const rangeGallerySpec = {
  name: 'GalleryRanges',
  props: Schema.Struct({
    name: Schema.Literals(['slider', 'ix-slider-detents', 'progress', 'rating']),
  }),
  model: Schema.Struct({
    values: numbers,
    range: numbers,
    committed: Schema.String,
    volume: Schema.Number,
    budget: Schema.Number,
    progress: Schema.Number,
    rating: Schema.Number,
  }),
  message: RangeDemoMessage,
} as const;
const def = Component.define(rangeGallerySpec);
export const rangeGalleryState = {
  init: () => ({
    values: [40],
    range: [25, 75],
    committed: 'none',
    volume: 50,
    budget: 1800,
    progress: 33,
    rating: 3,
  }),
  update: ($: Update<typeof def>, m: typeof RangeDemoMessage.Type) =>
    RangeDemoMessage.match(m, {
      Advance: () => $.evolve({ progress: Math.min(100, $.model.progress + 25) }),
      Reset: () => $.evolve({ progress: 0 }),
      Values: ({ values }) => $.evolve({ values }),
      Range: ({ values }) => $.evolve({ range: values }),
      Commit: ({ values }) => $.evolve({ committed: values.join(',') }),
      Volume: ({ value }) => $.evolve({ volume: value }),
      Budget: ({ value }) => $.evolve({ budget: value }),
      Rate: ({ value }) => $.evolve({ rating: value }),
    }),
};
type Model = typeof rangeGallerySpec.model.Type;
export const rangeSamples = (m: Model) => ({
  before: [
    { key: 'volume', defaultValue: [50], attrs: { 'aria-label': 'Volume' } },
    { key: 'steps', defaultValue: [20], step: 5, attrs: { 'aria-label': 'Stepped' } },
    { key: 'disabled', defaultValue: [30], disabled: true, attrs: { 'aria-label': 'Disabled' } },
  ],
  controlled: {
    key: 'controlled',
    value: m.values,
    step: 10,
    attrs: { 'aria-label': 'Controlled' },
    onValueChange: (values: number[]) => RangeDemoMessage.Values({ values }),
  },
  multiple: {
    key: 'range',
    value: m.range,
    step: 5,
    minStepsBetweenThumbs: 2,
    attrs: { 'aria-label': 'Range' },
    onValueChange: (values: number[]) => RangeDemoMessage.Range({ values }),
    onValueCommit: (values: number[]) => RangeDemoMessage.Commit({ values }),
  },
  after: [
    { key: 'three', defaultValue: [10, 50, 90], attrs: { 'aria-label': 'Three' } },
    {
      key: 'preserve',
      defaultValue: [30, 60],
      step: 10,
      preserveThumbOrder: true,
      attrs: { 'aria-label': 'Preserve' },
    },
    { key: 'rtl', defaultValue: [30], dir: 'rtl' as const, attrs: { 'aria-label': 'Rtl' } },
    { key: 'inverted', defaultValue: [30], inverted: true, attrs: { 'aria-label': 'Inverted' } },
    {
      key: 'rtl-inverted',
      defaultValue: [30],
      dir: 'rtl' as const,
      inverted: true,
      attrs: { 'aria-label': 'Rtl inverted' },
    },
  ],
  vertical: [
    {
      key: 'vertical',
      orientation: 'vertical' as const,
      defaultValue: [40],
      attrs: { 'aria-label': 'Vertical' },
    },
    {
      key: 'vertical-inverted',
      orientation: 'vertical' as const,
      inverted: true,
      defaultValue: [40],
      attrs: { 'aria-label': 'Vertical inverted' },
    },
  ],
  form: {
    key: 'budget',
    name: 'budget',
    defaultValue: [20, 80],
    attrs: { 'aria-label': 'In form' },
  },
});
export const detentSamples = (m: Model) => [
  {
    key: 'volume',
    label: 'Volume',
    value: m.volume,
    detents: [
      { value: 0, label: 'Mute' },
      { value: 50, label: 'Half' },
      { value: 100, label: 'Max' },
    ],
    format: (v: number) => `${v}%`,
    onValueChange: (value: number) => RangeDemoMessage.Volume({ value }),
  },
  {
    key: 'budget',
    label: 'Monthly budget',
    value: m.budget,
    min: 800,
    max: 3200,
    step: 50,
    detents: [1200, 1800, 2400],
    format: (v: number) => `$${v.toLocaleString('en-US')}`,
    onValueChange: (value: number) => RangeDemoMessage.Budget({ value }),
  },
  {
    key: 'locked',
    label: 'Locked',
    value: 30,
    disabled: true,
    onValueChange: Function.constUndefined,
  },
];
export const ratingSamples = (m: Model) => [
  { key: 'edit', value: m.rating, onChange: (value: number) => RangeDemoMessage.Rate({ value }) },
  { key: 'large', value: 4, size: 'lg' as const, readonly: true },
  { key: 'small', value: 2, size: 'sm' as const },
];
