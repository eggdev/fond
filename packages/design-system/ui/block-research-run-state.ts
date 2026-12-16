import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockResearchRunData from '@repo/design-system/ui/block-research-run-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockResearchRunMessage = UiSchema.TaggedEnum({
  Tick: { n: Schema.Number },
  Stopped: {},
  Restarted: {},
  Asked: { index: Schema.Number },
  Typed: { value: Schema.String },
  Submitted: {},
  ToggledSteps: {},
  Peek: { n: Schema.Number },
  Unpeek: {},
  Pinned: { n: Schema.Number },
});

export const blockResearchRunSpec = {
  name: 'DesignSystemBlockResearchRun',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    phase: Schema.Literals(['running', 'done', 'stopped']),
    run: Schema.Number,
    tick: Schema.Number,
    which: Schema.Number,
    typed: Schema.String,
    stepsOpen: Schema.Boolean,
    draft: Schema.String,
    peek: Schema.Number,
    pinned: Schema.Number,
  }),
  message: BlockResearchRunMessage,
} as const;

const definition = Component.define(blockResearchRunSpec);
const Message = BlockResearchRunMessage;

const state = {
  init: definition.init(() => ({
    phase: 'running' as const,
    run: 1,
    tick: 0,
    which: -1,
    typed: '',
    stepsOpen: true,
    draft: '',
    peek: 0,
    pinned: 0,
  })),
  update: definition.update({
    Tick: ($, { n }) => {
      const m = $.model;
      if (m.phase !== 'running') {
        return m;
      }
      const run = BlockResearchRunData.currentRun(m.which, m.typed);
      const total = BlockResearchRunData.totalTicks(run);
      return $.evolve(n >= total ? { tick: total, phase: 'done' as const } : { tick: n });
    },
    Stopped: ($) =>
      $.model.phase === 'running' ? $.evolve({ phase: 'stopped' as const }) : $.model,
    Restarted: ($) =>
      $.evolve({
        phase: 'running' as const,
        run: $.model.run + 1,
        tick: 0,
        peek: 0,
        pinned: 0,
      }),
    Asked: ($, { index }) =>
      $.evolve({
        phase: 'running' as const,
        run: $.model.run + 1,
        tick: 0,
        which: index,
        typed: '',
        draft: '',
        peek: 0,
        pinned: 0,
      }),
    Typed: ($, { value }) => $.evolve({ draft: value }),
    Submitted: ($) => {
      const text = $.model.draft.trim();
      if (text === '' || $.model.phase === 'running') {
        return $.model;
      }
      return $.evolve({
        phase: 'running' as const,
        run: $.model.run + 1,
        tick: 0,
        which: 3,
        typed: text,
        draft: '',
        peek: 0,
        pinned: 0,
      });
    },
    ToggledSteps: ($) => $.evolve({ stepsOpen: !$.model.stepsOpen }),
    Peek: ($, { n }) => $.evolve({ peek: n }),
    Unpeek: ($) => $.evolve({ peek: 0 }),
    Pinned: ($, { n }) => $.evolve({ pinned: $.model.pinned === n ? 0 : n }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    AgentKit.beatSubscription(
      'block-research-run-tick',
      model.phase === 'running',
      [model.run, model.tick],
      BlockResearchRunData.TICK_MS,
      Message.Tick({ n: model.tick + 1 }),
    ),
  ]),
};

type Model = typeof blockResearchRunSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockResearchRunSpec.props.Type
>;

const blockResearchRunStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

export function blockResearchRunView(model: Model) {
  const run = BlockResearchRunData.currentRun(model.which, model.typed);
  const running = model.phase === 'running';
  const done = model.phase === 'done';
  const stopped = model.phase === 'stopped';
  const finished = BlockResearchRunData.stepsDone(run, model.tick);
  const read = BlockResearchRunData.sourcesRead(run, done ? run.steps.length : finished);
  const pieces = BlockResearchRunData.shownPieces(run, model.tick);
  const writing = running && pieces.length > 0;
  const active = model.peek || model.pinned;
  const seconds = BlockResearchRunData.secondsAt(model.tick);
  const hasDraft = model.draft.trim() !== '';
  let statusText = `Stopped after ${BlockResearchRunData.clock(seconds)}`;
  if (running) {
    statusText = `Researching for ${BlockResearchRunData.clock(seconds)}, ${finished} of ${run.steps.length} searches done`;
  } else if (done) {
    statusText = `Researched in ${BlockResearchRunData.clock(seconds)}, ${AgentKit.plural(read.length, 'source')} read`;
  }

  return {
    run,
    running,
    done,
    stopped,
    finished,
    read,
    pieces,
    writing,
    active,
    seconds,
    hasDraft,
    statusText,
  };
}

type BlockResearchRunStateUpdate = Component.Update<
  typeof blockResearchRunSpec.model.Type,
  typeof blockResearchRunSpec.message.Type,
  never,
  typeof blockResearchRunSpec.props.Type
>;

export const blockResearchRunState = {
  ...blockResearchRunStateRaw,
  update: ($: BlockResearchRunStateUpdate, message: typeof blockResearchRunSpec.message.Type) =>
    blockResearchRunStateRaw.update($, message),
};
