import * as FineTuneCardOptions from '@repo/design-system/ui/fine-tune-card-options';
import type {
  FineTuneFieldName,
  FineTuneSnapshot,
} from '@repo/design-system/ui/fine-tune-card-options';
import { Match, Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

const FineTuneFieldSchema = Schema.Literals(['width', 'height', 'radius', 'opacity']);
const FineTuneLayoutSchema = Schema.Literals(['row', 'col', 'grid']);

export const FineTuneMessage = UiSchema.TaggedEnum({
  LayoutChanged: { value: FineTuneLayoutSchema },
  Scrubbed: { field: FineTuneFieldSchema, value: Schema.Number },
  Nudged: { field: FineTuneFieldSchema, delta: Schema.Number },
  Typed: { field: FineTuneFieldSchema, raw: Schema.String },
  MenuToggled: {},
  TypePicked: { item: Schema.String },
  ResetPressed: {},
  ApplyPressed: {},
});

export const FineTuneEvents = UiSchema.TaggedEnum({
  Applied: {
    layout: FineTuneLayoutSchema,
    width: Schema.Number,
    height: Schema.Number,
    radius: Schema.Number,
    opacity: Schema.Number,
    typeValue: Schema.String,
  },
  Reset: {},
});

export const fineTuneCardSpec = {
  name: 'DesignSystemFineTuneCard',
  props: Schema.Struct({
    target: Schema.String,
    typeOptions: Schema.Array(Schema.String),
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    layout: FineTuneLayoutSchema,
    width: Schema.Number,
    height: Schema.Number,
    radius: Schema.Number,
    opacity: Schema.Number,
    menuOpen: Schema.Boolean,
    typeValue: Schema.String,
    applied: Schema.Boolean,
  }),
  message: FineTuneMessage,
  events: FineTuneEvents,
} as const;

type Model = typeof fineTuneCardSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof FineTuneMessage.Type,
  typeof FineTuneEvents.Type,
  typeof fineTuneCardSpec.props.Type
>;

/** Clamp a numeric value to a field's configured `[min, max]` integer range. */
export const clampFineTuneField = (field: FineTuneFieldName, value: number) => {
  const spec = FineTuneCardOptions.fineTuneFields[field];
  return Math.min(spec.max, Math.max(spec.min, Math.round(value)));
};

/** True when any parameter differs from its initial value. */
export const isFineTuneEdited = (model: Model) =>
  model.layout !== 'row' ||
  model.width !== FineTuneCardOptions.fineTuneFields.width.start ||
  model.height !== FineTuneCardOptions.fineTuneFields.height.start ||
  model.radius !== FineTuneCardOptions.fineTuneFields.radius.start ||
  model.opacity !== FineTuneCardOptions.fineTuneFields.opacity.start ||
  model.typeValue !== FineTuneCardOptions.defaultFineTuneType;

const initialModel = (): Model => ({
  layout: 'row',
  width: FineTuneCardOptions.fineTuneFields.width.start,
  height: FineTuneCardOptions.fineTuneFields.height.start,
  radius: FineTuneCardOptions.fineTuneFields.radius.start,
  opacity: FineTuneCardOptions.fineTuneFields.opacity.start,
  menuOpen: false,
  typeValue: FineTuneCardOptions.defaultFineTuneType,
  applied: false,
});

const patchField = (field: FineTuneFieldName, value: number) =>
  Match.value(field).pipe(
    Match.when('width', () => ({ width: value, applied: false })),
    Match.when('height', () => ({ height: value, applied: false })),
    Match.when('radius', () => ({ radius: value, applied: false })),
    Match.when('opacity', () => ({ opacity: value, applied: false })),
    Match.exhaustive,
  );

export const snapshotFromModel = (model: Model): FineTuneSnapshot => ({
  layout: model.layout,
  width: model.width,
  height: model.height,
  radius: model.radius,
  opacity: model.opacity,
  typeValue: model.typeValue,
});

export const fineTuneCardState = {
  init: initialModel,
  update: ($: Update, m: typeof FineTuneMessage.Type) =>
    FineTuneMessage.match(m, {
      LayoutChanged: ({ value }) => $.evolve({ layout: value, applied: false }),
      Scrubbed: ({ field, value }) => $.evolve(patchField(field, clampFineTuneField(field, value))),
      Nudged: ({ field, delta }) => {
        const next = clampFineTuneField(field, $.model[field] + delta);
        return $.evolve(patchField(field, next));
      },
      Typed: ({ field, raw }) => {
        const cleaned = raw.replaceAll(/[^\d-]/gu, '');
        if (cleaned === '' || cleaned === '-') {
          return $.model;
        }
        const parsed = Number(cleaned);
        if (Number.isNaN(parsed)) {
          return $.model;
        }
        return $.evolve(patchField(field, clampFineTuneField(field, parsed)));
      },
      MenuToggled: () => $.evolve({ menuOpen: !$.model.menuOpen }),
      TypePicked: ({ item }) => $.evolve({ typeValue: item, menuOpen: false, applied: false }),
      ResetPressed: () => $.evolve(initialModel()).emit(FineTuneEvents.Reset()),
      ApplyPressed: () => {
        const snap = snapshotFromModel($.model);
        return $.evolve({ applied: true, menuOpen: false }).emit(FineTuneEvents.Applied(snap));
      },
    }),
};
