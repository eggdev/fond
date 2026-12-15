import * as BlockMultiStepFormData from '@repo/design-system/ui/block-multi-step-form-data';
import { Effect, Match, Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockMultiStepFormMessage = UiSchema.TaggedEnum({
  ChangedIndex: { index: Schema.Number },
  Named: { value: Schema.String },
  PickedKind: { value: Schema.String },
  ToggledDay: { day: Schema.String, on: Schema.Boolean },
  SetOpens: { value: Schema.String },
  SetCloses: { value: Schema.String },
  SetRooms: { value: Schema.Number },
  SetPeople: { value: Schema.Number },
  SetVisit: { value: Schema.String },
  Back: {},
  Continue: {},
  Created: {},
  Restart: {},
});

export const blockMultiStepFormSpec = {
  name: 'DesignSystemBlockMultiStepForm',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    createMs: Schema.optional(Schema.Number),
  }),
  model: Schema.Struct({
    index: Schema.Number,
    furthest: Schema.Number,
    name: Schema.String,
    kind: Schema.String,
    days: Schema.Array(Schema.String),
    opens: Schema.String,
    closes: Schema.String,
    rooms: Schema.Number,
    people: Schema.Number,
    visit: Schema.String,
    nameError: Schema.String,
    daysError: Schema.String,
    hoursError: Schema.String,
    creating: Schema.Boolean,
    created: Schema.Boolean,
    createGeneration: Schema.Number,
  }),
  message: BlockMultiStepFormMessage,
} as const;

const definition = Component.define(blockMultiStepFormSpec);
const Message = BlockMultiStepFormMessage;

const initialModel = () => ({
  index: 0,
  furthest: 0,
  name: '',
  kind: 'physio',
  days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  opens: '08:00',
  closes: '18:00',
  rooms: 3,
  people: 4,
  visit: '30',
  nameError: '',
  daysError: '',
  hoursError: '',
  creating: false,
  created: false,
  createGeneration: 0,
});

const state = {
  init: definition.init(initialModel),
  update: definition.update({
    ChangedIndex: ($, { index }) => {
      const m = $.model;
      if (m.creating || m.created) {
        return m;
      }
      const next = BlockMultiStepFormData.clamp(
        index,
        0,
        Math.min(m.furthest, BlockMultiStepFormData.FORM_STEPS.length - 1),
      );
      return $.evolve({ index: next });
    },
    Named: ($, { value }) => $.evolve({ name: value, nameError: '' }),
    PickedKind: ($, { value }) => $.evolve({ kind: value }),
    ToggledDay: ($, { day, on }) =>
      $.evolve({
        days: BlockMultiStepFormData.FORM_DAYS.filter((d) =>
          d === day ? on : $.model.days.includes(d),
        ),
        daysError: '',
      }),
    SetOpens: ($, { value }) => $.evolve({ opens: value, hoursError: '' }),
    SetCloses: ($, { value }) => $.evolve({ closes: value, hoursError: '' }),
    SetRooms: ($, { value }) =>
      $.evolve({
        rooms: BlockMultiStepFormData.clamp(
          value,
          BlockMultiStepFormData.FORM_ROOMS.min,
          BlockMultiStepFormData.FORM_ROOMS.max,
        ),
      }),
    SetPeople: ($, { value }) =>
      $.evolve({
        people: BlockMultiStepFormData.clamp(
          value,
          BlockMultiStepFormData.FORM_PEOPLE.min,
          BlockMultiStepFormData.FORM_PEOPLE.max,
        ),
      }),
    SetVisit: ($, { value }) => $.evolve({ visit: value }),
    Back: ($) =>
      $.model.creating || $.model.created
        ? $.model
        : $.evolve({ index: Math.max(0, $.model.index - 1) }),
    Continue: ($) => {
      const m = $.model;
      if (m.creating || m.created) {
        return m;
      }
      return Match.value(m.index).pipe(
        Match.when(0, () =>
          m.name.trim() === ''
            ? $.evolve({ nameError: 'Enter the clinic name.' })
            : $.evolve({ index: 1, furthest: Math.max(m.furthest, 1) }),
        ),
        Match.when(1, () => {
          if (m.days.length === 0) {
            return $.evolve({ daysError: 'Pick at least one day.' });
          }
          if (m.opens >= m.closes) {
            return $.evolve({ hoursError: 'Set a closing time after the opening time.' });
          }
          return $.evolve({ index: 2, furthest: Math.max(m.furthest, 2) });
        }),
        Match.when(2, () => $.evolve({ index: 3, furthest: Math.max(m.furthest, 3) })),
        Match.orElse(() => $.evolve({ creating: true, createGeneration: m.createGeneration + 1 })),
      );
    },
    Created: ($) => ($.model.creating ? $.evolve({ creating: false, created: true }) : $.model),
    Restart: () => initialModel(),
  }),
  subscriptions: definition.subscriptions(({ model, props }) => [
    model.creating &&
      Subscription.make('block-multi-step-form-create', model.createGeneration, () =>
        Stream.fromEffect(
          Effect.sleep(props.createMs ?? BlockMultiStepFormData.FORM_CREATE_MS),
        ).pipe(Stream.as(Message.Created())),
      ),
  ]),
};

type Model = typeof blockMultiStepFormSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockMultiStepFormSpec.props.Type
>;

const blockMultiStepFormStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** Derived view model for `BlockMultiStepForm`, shared by web and native. */
export function blockMultiStepFormView(model: Model) {
  const clinicName = model.name.trim();
  const kindLabel =
    BlockMultiStepFormData.FORM_KINDS.find((k) => k.value === model.kind)?.label ?? 'Physiotherapy';
  const step =
    BlockMultiStepFormData.FORM_STEPS[model.index] ?? BlockMultiStepFormData.FORM_STEPS[0];
  const last = model.index === BlockMultiStepFormData.FORM_STEPS.length - 1;
  const summaryRows: ReadonlyArray<readonly [string, string, number]> = [
    ['Clinic', clinicName, 0],
    ['Practice', kindLabel, 0],
    [
      'Open on',
      BlockMultiStepFormData.FORM_DAYS.filter((d) => model.days.includes(d)).join(', '),
      1,
    ],
    ['Hours', `${model.opens} to ${model.closes}`, 1],
    [
      'Rooms and team',
      `${BlockMultiStepFormData.plural(model.rooms, 'room', 'rooms')}, ${BlockMultiStepFormData.plural(model.people, 'practitioner', 'practitioners')}`,
      2,
    ],
    ['Visits', `${model.visit} minutes`, 2],
  ];
  return { clinicName, kindLabel, step, last, summaryRows };
}

type BlockMultiStepFormStateUpdate = Component.Update<
  typeof blockMultiStepFormSpec.model.Type,
  typeof blockMultiStepFormSpec.message.Type,
  never,
  typeof blockMultiStepFormSpec.props.Type
>;

export const blockMultiStepFormState = {
  ...blockMultiStepFormStateRaw,
  update: ($: BlockMultiStepFormStateUpdate, message: typeof blockMultiStepFormSpec.message.Type) =>
    blockMultiStepFormStateRaw.update($, message),
};
