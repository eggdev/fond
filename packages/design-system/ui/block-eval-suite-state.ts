import * as BlockEvalSuiteData from '@repo/design-system/ui/block-eval-suite-data';
import type { EvalCase } from '@repo/design-system/ui/block-eval-suite-data';
import { Effect, Queue, Schema, Stream } from 'effect';
import { Component, Mount, UiSchema } from 'effect/ui';

export const BlockEvalSuiteMessage = UiSchema.TaggedEnum({
  Beat: {},
  Start: {},
  Stop: {},
  Cand: { value: Schema.String },
  Base: { value: Schema.String },
  Judge: { value: Schema.String },
  Tab: { value: Schema.String },
  Open: { id: Schema.Number },
  More: {},
});

const Message = BlockEvalSuiteMessage;

export const BlockEvalSuiteModel = Schema.Struct({
  phase: Schema.Literals(['idle', 'running', 'done', 'stopped']),
  n: Schema.Number,
  run: Schema.Number,
  cand: Schema.String,
  base: Schema.String,
  judge: Schema.String,
  tab: Schema.String,
  open: Schema.Array(Schema.Number),
  more: Schema.Boolean,
  ran: Schema.Boolean,
  note: Schema.String,
});

export type BlockEvalSuiteModel = typeof BlockEvalSuiteModel.Type;

export const blockEvalSuiteSpec = {
  name: 'DesignSystemBlockEvalSuite',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: BlockEvalSuiteModel,
  message: Message,
} as const;

const definition = Component.define(blockEvalSuiteSpec);

const blockEvalSuiteStateRaw = {
  init: definition.init(() => ({
    phase: 'idle' as const,
    n: 0,
    run: 0,
    cand: BlockEvalSuiteData.EVAL_DEFAULTS.cand,
    base: BlockEvalSuiteData.EVAL_DEFAULTS.base,
    judge: BlockEvalSuiteData.EVAL_DEFAULTS.judge,
    tab: 'all',
    open: [],
    more: false,
    ran: false,
    note: '',
  })),
  update: definition.update({
    Beat: ($) => {
      if ($.model.phase !== 'running') {
        return $.model;
      }
      const n = Math.min(BlockEvalSuiteData.EVAL_TOTAL, $.model.n + BlockEvalSuiteData.EVAL_STEP);
      return n >= BlockEvalSuiteData.EVAL_TOTAL
        ? $.evolve({ n, phase: 'done' as const, ran: true, note: 'The suite finished.' })
        : $.evolve({ n });
    },
    Start: ($) =>
      $.model.phase === 'running'
        ? $.model
        : $.evolve({
            phase: 'running' as const,
            n: 0,
            run: $.model.run + 1,
            tab: 'all',
            open: [],
            more: false,
            ran: false,
            note: 'The suite is running.',
          }),
    Stop: ($) =>
      $.model.phase === 'running'
        ? $.evolve({
            phase: 'stopped' as const,
            note: `Stopped after ${$.model.n} of ${BlockEvalSuiteData.EVAL_TOTAL} cases.`,
          })
        : $.model,
    Cand: ($, { value }) =>
      $.model.phase === 'running'
        ? $.model
        : $.evolve({
            cand: value,
            phase: 'idle' as const,
            n: 0,
            ran: false,
            open: [],
            note: `Testing ${value}.`,
          }),
    Base: ($, { value }) =>
      $.model.phase === 'running'
        ? $.model
        : $.evolve({
            base: value,
            phase: 'idle' as const,
            n: 0,
            ran: false,
            open: [],
            note: `Comparing with ${value}.`,
          }),
    Judge: ($, { value }) =>
      $.model.phase === 'running'
        ? $.model
        : $.evolve({
            judge: value,
            phase: 'idle' as const,
            n: 0,
            ran: false,
            open: [],
            note: `Graded by ${value}.`,
          }),
    Tab: ($, { value }) => $.evolve({ tab: value, more: false }),
    Open: ($, { id }) =>
      $.evolve({
        open: $.model.open.includes(id)
          ? $.model.open.filter((i) => i !== id)
          : [...$.model.open, id],
      }),
    More: ($) => $.evolve({ more: !$.model.more }),
  }),
};

/** Ticks `Beat` while `running` is true; stops when false. */
export const evalSuiteClock = Mount.makeStream(
  'EvalSuiteClock',
  { args: { running: Schema.Boolean, ms: Schema.Number } },
  (_node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function* () {
        let timer: ReturnType<typeof setInterval> | undefined;
        const apply = (args: { readonly running: boolean; readonly ms: number }) => {
          if (args.running && timer === undefined) {
            timer = setInterval(() => Queue.offerUnsafe(queue, Message.Beat()), args.ms);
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

export const blockEvalSuiteView = (model: BlockEvalSuiteModel) => {
  const { phase } = model;
  const running = phase === 'running';
  const started = phase !== 'idle';
  const cases = BlockEvalSuiteData.evalOutcomes(model.cand, model.base, model.judge);
  const finished = (c: EvalCase) => (BlockEvalSuiteData.EVAL_RANK[c.id] ?? 0) < model.n;
  const seen = cases.filter(finished);
  const passed = seen.filter((c) => c.cand).length;
  const score = seen.length === 0 ? 0 : (passed / seen.length) * 100;
  const baseScore = (cases.filter((c) => c.base).length / BlockEvalSuiteData.EVAL_TOTAL) * 100;
  const delta = score - baseScore;
  const changes = seen
    .filter((c) => c.base !== c.cand)
    .map((c) => ({ c, kind: c.cand ? ('fixed' as const) : ('worse' as const) }))
    .toSorted((a, b) => {
      if (a.kind === b.kind) {
        return (
          (BlockEvalSuiteData.EVAL_RANK[a.c.id] ?? 0) - (BlockEvalSuiteData.EVAL_RANK[b.c.id] ?? 0)
        );
      }
      return a.kind === 'worse' ? -1 : 1;
    });
  const worse = changes.filter((x) => x.kind === 'worse').length;
  const fixed = changes.length - worse;
  const shown = model.tab === 'all' ? changes : changes.filter((x) => x.kind === model.tab);
  const visible = model.more ? shown : shown.slice(0, 4);
  const sparkValues = model.ran
    ? [...BlockEvalSuiteData.EVAL_HISTORY.slice(1), score]
    : BlockEvalSuiteData.EVAL_HISTORY;

  return {
    phase,
    running,
    started,
    cases,
    finished,
    seen,
    score,
    baseScore,
    delta,
    changes,
    worse,
    fixed,
    shown,
    visible,
    sparkValues,
  };
};

type BlockEvalSuiteStateUpdate = Component.Update<
  typeof blockEvalSuiteSpec.model.Type,
  typeof blockEvalSuiteSpec.message.Type,
  never,
  typeof blockEvalSuiteSpec.props.Type
>;

export const blockEvalSuiteState = {
  ...blockEvalSuiteStateRaw,
  update: ($: BlockEvalSuiteStateUpdate, message: typeof blockEvalSuiteSpec.message.Type) =>
    blockEvalSuiteStateRaw.update($, message),
};
