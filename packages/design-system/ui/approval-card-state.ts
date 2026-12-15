import type { ApprovalQuestion } from '@repo/design-system/ui/approval-card-options';
import { Effect, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

/** A radio pick advances, or sends, this long after the pick. */
export const autoAdvanceMs = 480;

const Pending = Schema.Struct({
  id: Schema.Number,
  last: Schema.Boolean,
  answers: Schema.Record(Schema.String, Schema.Array(Schema.String)),
});
export const ApprovalMessage = UiSchema.TaggedEnum({
  Picked: { index: Schema.Number },
  CustomTyped: { value: Schema.String },
  Went: { to: Schema.Number },
  Stepped: { delta: Schema.Number },
  SendPressed: {},
  Restarted: {},
  AutoAdvanced: { id: Schema.Number },
});
export const ApprovalEvents = UiSchema.TaggedEnum({
  Submitted: { answers: Schema.Record(Schema.String, Schema.Array(Schema.String)) },
});
export const approvalCardSpec = {
  name: 'DesignSystemApprovalCard',
  props: Schema.Struct({
    questions: Schema.Array(
      Schema.Struct({
        q: Schema.String,
        type: Schema.Literals(['radio', 'check']),
        options: Schema.Array(Schema.String),
      }),
    ),
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    qi: Schema.Number,
    answers: Schema.Record(Schema.String, Schema.Array(Schema.Number)),
    custom: Schema.Record(Schema.String, Schema.String),
    sent: Schema.Boolean,
    pending: Schema.Array(Pending),
    nextId: Schema.Number,
  }),
  message: ApprovalMessage,
  events: ApprovalEvents,
} as const;

type Model = typeof approvalCardSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof ApprovalMessage.Type,
  typeof ApprovalEvents.Type,
  typeof approvalCardSpec.props.Type
>;
type Answers = Readonly<globalThis.Record<string, ReadonlyArray<number>>>;
type Custom = Readonly<globalThis.Record<string, string>>;

/** The answers as text, by question number, with a typed answer last. */
export const collectAnswers = (
  questions: ReadonlyArray<ApprovalQuestion>,
  answers: Answers,
  custom: Custom,
) =>
  Object.fromEntries(
    questions.map((question, i) => {
      const typed = custom[String(i)]?.trim();
      return [
        String(i),
        [
          ...(answers[String(i)] ?? []).flatMap((index) => question.options[index] ?? []),
          ...(typed ? [typed] : []),
        ],
      ];
    }),
  );

export const hasAnswer = (model: Model, qi: number) =>
  (model.answers[String(qi)] ?? []).length > 0 || Boolean(model.custom[String(qi)]?.trim());

export const toNumberedAnswers = (
  answers: Readonly<globalThis.Record<string, ReadonlyArray<string>>>,
): globalThis.Record<number, ReadonlyArray<string>> => {
  const result: globalThis.Record<number, ReadonlyArray<string>> = {};
  for (const [key, value] of Object.entries(answers)) {
    result[Number(key)] = value;
  }
  return result;
};

const picked = ($: Update, index: number) => {
  const { questions } = $.props;
  const { qi, answers, custom } = $.model;
  const question = questions[qi];
  if (question === undefined) {
    return $.model;
  }
  const key = String(qi);
  const held = answers[key] ?? [];
  let next: ReadonlyArray<number>;
  if (question.type === 'radio') {
    next = [index];
  } else if (held.includes(index)) {
    next = held.filter((item) => item !== index);
  } else {
    next = [...held, index];
  }
  const step = $.evolve({ answers: { ...answers, [key]: next } });
  if (question.type !== 'radio') {
    return step;
  }
  return step.evolve({
    custom: { ...custom, [key]: '' },
    pending: [
      ...$.model.pending,
      {
        id: $.model.nextId,
        last: qi === questions.length - 1,
        answers: collectAnswers(questions, { ...answers, [key]: next }, custom),
      },
    ],
    nextId: $.model.nextId + 1,
  });
};

const pressed = ($: Update) => {
  const { questions } = $.props;
  const { qi, answers, custom } = $.model;
  if (!hasAnswer($.model, qi)) {
    return $.model;
  }
  return qi === questions.length - 1
    ? $.evolve({ sent: true }).emit(
        ApprovalEvents.Submitted({ answers: collectAnswers(questions, answers, custom) }),
      )
    : $.evolve({ qi: qi + 1 });
};

const advanced = ($: Update, id: number) => {
  const entry = $.model.pending.find((p) => p.id === id);
  if (entry === undefined) {
    return $.model;
  }
  const step = $.evolve({ pending: $.model.pending.filter((p) => p.id !== id) });
  return entry.last
    ? step.evolve({ sent: true }).emit(ApprovalEvents.Submitted({ answers: entry.answers }))
    : step.evolve({ qi: Math.min($.props.questions.length - 1, $.model.qi + 1) });
};

export const approvalCardState = {
  init: (): Model => ({
    qi: 0,
    answers: {},
    custom: {},
    sent: false,
    pending: [],
    nextId: 1,
  }),
  update: ($: Update, m: typeof ApprovalMessage.Type) => {
    const { model } = $;
    return ApprovalMessage.match(m, {
      Picked: ({ index }) => picked($, index),
      CustomTyped: ({ value }) => {
        const key = String(model.qi);
        const step = $.evolve({ custom: { ...model.custom, [key]: value } });
        return $.props.questions[model.qi]?.type === 'radio'
          ? step.evolve({ answers: { ...model.answers, [key]: [] } })
          : step;
      },
      Went: ({ to }) => $.evolve({ qi: to }),
      Stepped: ({ delta }) =>
        $.evolve({
          qi: Math.min($.props.questions.length - 1, Math.max(0, model.qi + delta)),
        }),
      SendPressed: () => pressed($),
      Restarted: () => $.evolve({ qi: 0, answers: {}, custom: {}, sent: false }),
      AutoAdvanced: ({ id }) => advanced($, id),
    });
  },
  /** One timer per pick, each keyed by the pick it will advance. */
  subscriptions: ({ model }: { readonly model: Model }) =>
    model.pending.map((entry) =>
      Subscription.make(`approval-card-advance-${entry.id}`, [entry.id], ([id]) =>
        Stream.fromEffect(Effect.sleep(autoAdvanceMs)).pipe(
          Stream.as(ApprovalMessage.AutoAdvanced({ id })),
        ),
      ),
    ),
};
