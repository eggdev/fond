import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiSetupWizardData from '@repo/design-system/ui/block-ai-setup-wizard-data';
import { defaultSyncMs } from '@repo/design-system/ui/block-ai-setup-wizard-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const WizardMessage = UiSchema.TaggedEnum({
  Go: { step: Schema.Number },
  Connect: { index: Schema.Number },
  SyncBeat: {},
  Picked: { index: Schema.Number },
  Tone: { index: Schema.Number },
  Guard: { index: Schema.Number, on: Schema.Boolean },
  Typed: { value: Schema.String },
  Ask: { question: Schema.String },
  Submitted: {},
  Stopped: {},
  AnswerBeat: {},
  Published: {},
});

export const wizardSpec = {
  name: 'DesignSystemBlockAiSetupWizard',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    wordMs: Schema.optional(Schema.Number),
    syncMs: Schema.optional(Schema.Number),
    reducedMotion: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    step: Schema.Number,
    /** Per source: -1 not connected, -2 synced, 0 or more the sync beat it started on. */
    sync: Schema.Array(Schema.Number),
    syncTick: Schema.Number,
    syncRun: Schema.Number,
    model: Schema.Number,
    tone: Schema.Number,
    guardrails: Schema.Array(Schema.Boolean),
    draft: Schema.String,
    /** The question being answered, if any. */
    asked: Schema.String,
    answer: Schema.Literals(['none', 'running', 'done', 'stopped']),
    answerRun: Schema.Number,
    answerTick: Schema.Number,
    published: Schema.Boolean,
  }),
  message: WizardMessage,
} as const;

export type WizardModel = typeof wizardSpec.model.Type;
const definition = Component.define(wizardSpec);
const Message = WizardMessage;
type Update = Component.Update<
  WizardModel,
  typeof Message.Type,
  never,
  typeof wizardSpec.props.Type
>;

const STEP_LAST = 2;

const totalOf = (m: WizardModel) =>
  (BlockAiSetupWizardData.MODELS[m.model]?.lead ?? 0) +
  BlockAiSetupWizardData.answerFor(
    m.asked,
    BlockAiSetupWizardData.connectedOf(m.sync),
    m.tone,
    m.guardrails,
  ).length;

/** Start an answer to `question`: it fills the box, and the beat starts over. */
function ask($: Update, question: string) {
  const m = $.model;
  if (m.answer === 'running') {
    return m;
  }
  const next = { ...m, asked: question };
  const instant = $.props.reducedMotion === true;
  return $.evolve({
    draft: question,
    asked: question,
    answer: instant ? 'done' : 'running',
    answerRun: m.answerRun + 1,
    answerTick: instant ? totalOf(next) : 0,
  });
}

const initialSync: ReadonlyArray<number> = BlockAiSetupWizardData.INITIAL_SYNCED.map((s) =>
  s ? BlockAiSetupWizardData.SYNCED : BlockAiSetupWizardData.NOT_CONNECTED,
);
const initialGuardrails: ReadonlyArray<boolean> = [true, true, false];

const state = {
  init: definition.init(() => ({
    step: 0,
    sync: initialSync,
    syncTick: 0,
    syncRun: 0,
    model: 1,
    tone: 0,
    guardrails: initialGuardrails,
    draft: '',
    asked: '',
    answer: 'none' as const,
    answerRun: 0,
    answerTick: 0,
    published: false,
  })),
  update: definition.update({
    Go: ($, { step }) => $.evolve({ step: Math.max(0, Math.min(STEP_LAST, step)) }),
    Connect: ($, { index }) => {
      if ($.model.sync[index] === BlockAiSetupWizardData.NOT_CONNECTED) {
        const start =
          $.props.reducedMotion === true ? BlockAiSetupWizardData.SYNCED : $.model.syncTick;
        return $.evolve({
          sync: $.model.sync.map((s, i) => (i === index ? start : s)),
          syncRun: $.model.syncRun + 1,
        });
      }
      return $.model;
    },
    SyncBeat: ($) => {
      const tick = $.model.syncTick + 1;
      return $.evolve({
        syncTick: tick,
        sync: $.model.sync.map((s) =>
          s >= 0 && tick - s >= BlockAiSetupWizardData.SYNC_TICKS
            ? BlockAiSetupWizardData.SYNCED
            : s,
        ),
      });
    },
    Picked: ($, { index }) => $.evolve({ model: index }),
    Tone: ($, { index }) => $.evolve({ tone: index }),
    Guard: ($, { index, on }) =>
      $.evolve({ guardrails: $.model.guardrails.map((g, i) => (i === index ? on : g)) }),
    Typed: ($, { value }) => $.evolve({ draft: value }),
    Ask: ($, { question }) => ask($, question),
    Submitted: ($) => ($.model.draft.trim() === '' ? $.model : ask($, $.model.draft.trim())),
    Stopped: ($) => ($.model.answer === 'running' ? $.evolve({ answer: 'stopped' }) : $.model),
    AnswerBeat: ($) => {
      const m = $.model;
      if (m.answer !== 'running') {
        return m;
      }
      const total = totalOf(m);
      return $.evolve(
        m.answerTick + 1 >= total
          ? { answerTick: total, answer: 'done' }
          : { answerTick: m.answerTick + 1 },
      );
    },
    Published: ($) => ($.model.published ? $.model : $.evolve({ published: true })),
  }),
  /** Two clocks, each asked for only while it has work: the syncs, and the answer. */
  subscriptions: definition.subscriptions(({ model, props }) => [
    AgentKit.beatSubscription(
      'block-ai-setup-wizard-sync',
      model.sync.some((s) => s >= 0),
      [model.syncTick, model.syncRun],
      props.syncMs ?? defaultSyncMs,
      Message.SyncBeat(),
    ),
    AgentKit.beatSubscription(
      'block-ai-setup-wizard-answer',
      model.answer === 'running',
      [model.answerTick, model.answerRun],
      props.wordMs ?? BlockAiSetupWizardData.MODELS[model.model]?.ms ?? 34,
      Message.AnswerBeat(),
    ),
  ]),
};

export const wizardState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

function finalFooter(published: boolean, running: boolean): string {
  if (published) {
    return 'Patients can now ask it questions';
  }
  return running ? 'Writing the answer' : 'Test it, then publish';
}

/** How a step's marker reads: the one showing, one passed, or one still to come. */
export function stepKind(index: number, step: number): 'current' | 'done' | 'todo' {
  if (index === step) {
    return 'current';
  }
  return index < step ? 'done' : 'todo';
}

/** How much of the rule after a step is filled, in percent. */
export function ruleFill(index: number, step: number): number {
  const fills = { current: 50, done: 100, todo: 0 };
  return fills[stepKind(index, step)];
}

/** The model an arrow key moves the radio group to, or null for any other key. */
export function modelAfterKey(key: string, current: number, count: number): number | null {
  if (key === 'ArrowRight' || key === 'ArrowDown') {
    return (current + 1) % count;
  }
  if (key === 'ArrowLeft' || key === 'ArrowUp') {
    return (current + count - 1) % count;
  }
  return null;
}

/** What a key in the question box asks for: send on Enter, stop on Escape while writing. */
export function questionKey(key: string, running: boolean) {
  if (key === 'Enter') {
    return Message.Submitted();
  }
  return key === 'Escape' && running ? Message.Stopped() : undefined;
}

/** What a view draws from the model. */
export function wizardView(model: WizardModel) {
  const connected = BlockAiSetupWizardData.connectedOf(model.sync);
  const ready = connected.filter(Boolean).length;
  const running = model.answer === 'running';
  const spec = BlockAiSetupWizardData.MODELS[model.model] ?? BlockAiSetupWizardData.MODELS[1];
  const pieces =
    model.answer === 'none'
      ? []
      : BlockAiSetupWizardData.answerFor(model.asked, connected, model.tone, model.guardrails);
  const shown = pieces.slice(0, Math.max(0, model.answerTick - spec.lead));
  const guardsOn = model.guardrails.filter(Boolean).length;
  const cited = BlockAiSetupWizardData.cites(pieces);
  const tone = (
    BlockAiSetupWizardData.TONES[model.tone] ?? BlockAiSetupWizardData.TONES[0]
  ).toLowerCase();
  const guards = `${guardsOn} ${guardsOn === 1 ? 'guardrail' : 'guardrails'}`;
  const footers = [
    `${ready} of ${BlockAiSetupWizardData.SOURCES.length} sources ready`,
    `${spec.id}, ${tone}, ${guards}`,
    finalFooter(model.published, running),
  ];
  const footer = footers[Math.min(model.step, 2)] ?? '';
  return {
    connected,
    running,
    spec,
    pieces,
    shown,
    footer,
    cited,
    /** Whether the third guardrail puts the sources under a finished answer. */
    sourcesUnder: model.guardrails[2] === true && model.answer === 'done' && cited.length > 0,
    canSend: running || model.draft.trim() !== '',
  };
}
