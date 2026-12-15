import * as BlockOnboardingSurveyData from '@repo/design-system/ui/block-onboarding-survey-data';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount, UiSchema } from 'effect/ui';

export const BlockOnboardingSurveyMessage = UiSchema.TaggedEnum({
  Picked: { index: Schema.Number, byArrow: Schema.Boolean },
  Continued: {},
  Skipped: {},
  WentBack: {},
  Changed: { question: Schema.Number },
  Ticked: {},
  Opened: {},
});

const Phase = Schema.Literals(['ask', 'setup', 'ready']);

export const blockOnboardingSurveySpec = {
  name: 'DesignSystemBlockOnboardingSurvey',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    phase: Phase,
    question: Schema.Number,
    answers: Schema.Array(Schema.String),
    editing: Schema.Boolean,
    finished: Schema.Number,
    seq: Schema.Number,
    opening: Schema.Boolean,
  }),
  message: BlockOnboardingSurveyMessage,
} as const;

type Model = typeof blockOnboardingSurveySpec.model.Type;
const Message = BlockOnboardingSurveyMessage;
const definition = Component.define(blockOnboardingSurveySpec);

type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockOnboardingSurveySpec.props.Type
>;

function advance($: Update, nextAnswers: ReadonlyArray<string>) {
  const m = $.model;
  if (m.editing) {
    return $.evolve({ answers: nextAnswers, phase: 'ready', editing: false });
  }
  if (m.question < BlockOnboardingSurveyData.QUESTIONS.length - 1) {
    return $.evolve({ answers: nextAnswers, question: m.question + 1 });
  }
  return $.evolve({ answers: nextAnswers, phase: 'setup', finished: 0 });
}

const state = {
  init: definition.init(() => ({
    phase: 'ask',
    question: 0,
    answers: ['', '', ''],
    editing: false,
    finished: 0,
    seq: 0,
    opening: false,
  })),
  update: definition.update({
    Picked: ($, { index, byArrow }) => {
      if ($.model.phase !== 'ask') {
        return $.model;
      }
      const q = BlockOnboardingSurveyData.QUESTIONS[$.model.question];
      if (q === undefined || index < 0 || index >= q.options.length) {
        return $.model;
      }
      return $.evolve({
        answers: $.model.answers.map((a, qi) => (qi === $.model.question ? String(index) : a)),
        seq: byArrow ? $.model.seq + 1 : $.model.seq,
      });
    },
    Continued: ($) => {
      const m = $.model;
      if (m.phase !== 'ask' || m.answers[m.question] === BlockOnboardingSurveyData.UNANSWERED) {
        return m;
      }
      return advance($, m.answers);
    },
    Skipped: ($) => {
      const m = $.model;
      if (m.phase !== 'ask') {
        return m;
      }
      const nextAnswers = m.answers.map((a, q) =>
        q === m.question ? BlockOnboardingSurveyData.SKIPPED : a,
      );
      return advance($, nextAnswers);
    },
    WentBack: ($) => {
      const m = $.model;
      if (m.phase !== 'ask') {
        return m;
      }
      if (m.editing) {
        return $.evolve({ phase: 'ready', editing: false });
      }
      return m.question === 0 ? m : $.evolve({ question: m.question - 1 });
    },
    Changed: ($, { question }) =>
      $.model.phase === 'ready' ? $.evolve({ phase: 'ask', question, editing: true }) : $.model,
    Ticked: ($) => {
      if ($.model.phase !== 'setup') {
        return $.model;
      }
      const total = BlockOnboardingSurveyData.setupTasks($.model.answers).length;
      return $.model.finished >= total
        ? $.evolve({ phase: 'ready' })
        : $.evolve({ finished: $.model.finished + 1 });
    },
    Opened: ($) => ($.model.phase === 'ready' ? $.evolve({ opening: true }) : $.model),
  }),
};

const blockOnboardingSurveyStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** Ticks `Ticked` every `TASK_MS` while `running`; stops when false. */
export const onboardingSurveyClock = Mount.makeStream(
  'BlockOnboardingSurveyClock',
  { args: { running: Schema.Boolean } },
  (_node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function* () {
        let timer: ReturnType<typeof setInterval> | undefined;
        const apply = (args: { readonly running: boolean }) => {
          if (args.running && timer === undefined) {
            timer = setInterval(
              () => Queue.offerUnsafe(queue, Message.Ticked()),
              BlockOnboardingSurveyData.TASK_MS,
            );
          } else if (!args.running && timer !== undefined) {
            clearInterval(timer);
            timer = undefined;
          }
        };
        apply(first);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            if (timer !== undefined) {
              clearInterval(timer);
            }
          }),
        );
        yield* Stream.runForEach(changes, (next) => Effect.sync(() => apply(next)));
      }),
    ),
);

const FALLBACK_QUESTION = {
  title: 'What kind of practice do you run?',
  hint: '',
  summary: '',
  options: [],
};

/** Derived view model for `BlockOnboardingSurvey`, shared by web and native. */
export function blockOnboardingSurveyView(model: Model) {
  const question =
    BlockOnboardingSurveyData.QUESTIONS[model.question] ??
    BlockOnboardingSurveyData.QUESTIONS[0] ??
    FALLBACK_QUESTION;
  const answer = model.answers[model.question] ?? BlockOnboardingSurveyData.UNANSWERED;
  const picked =
    answer === BlockOnboardingSurveyData.UNANSWERED || answer === BlockOnboardingSurveyData.SKIPPED
      ? -1
      : Number(answer);
  const total = BlockOnboardingSurveyData.QUESTIONS.length;
  const tasks = BlockOnboardingSurveyData.setupTasks(model.answers);
  let status = 'Ready';
  if (model.phase === 'ask') {
    status = `Step ${model.question + 1} of ${total}`;
  } else if (model.phase === 'setup') {
    status = 'Setting up';
  }
  const progress = model.phase === 'ask' ? (model.question + 1) / (total + 1) : 1;
  const summaryRows = BlockOnboardingSurveyData.QUESTIONS.map((qq, i) => ({
    question: qq.summary,
    answer: BlockOnboardingSurveyData.answerLabel(model.answers, i),
  }));

  return {
    question,
    picked,
    total,
    tasks,
    status,
    progress,
    summaryRows,
  };
}

type BlockOnboardingSurveyStateUpdate = Component.Update<
  typeof blockOnboardingSurveySpec.model.Type,
  typeof blockOnboardingSurveySpec.message.Type,
  never,
  typeof blockOnboardingSurveySpec.props.Type
>;

export const blockOnboardingSurveyState = {
  ...blockOnboardingSurveyStateRaw,
  update: (
    $: BlockOnboardingSurveyStateUpdate,
    message: typeof blockOnboardingSurveySpec.message.Type,
  ) => blockOnboardingSurveyStateRaw.update($, message),
};
