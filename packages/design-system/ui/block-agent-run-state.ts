import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentRunData from '@repo/design-system/ui/block-agent-run-data';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const RunMessage = UiSchema.TaggedEnum({
  Beat: {},
  Toggle: { index: Schema.Number },
  Pick: { index: Schema.Number },
  Approve: {},
  Reject: {},
  Stop: {},
  Restart: {},
  OpenPr: {},
});

export const runSpec = {
  name: 'DesignSystemAgentRun',
  props: Schema.Struct({ beatMs: Schema.Number, className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    phase: Schema.Literals(['running', 'waiting', 'writing', 'done', 'stopped', 'rejected']),
    /** Running time in tenths of a second. It stands still while the agent waits for you. */
    t: Schema.Number,
    open: Schema.Array(Schema.Number),
    file: Schema.Number,
    run: Schema.Number,
    /** The change was approved: its files are written. */
    approved: Schema.Boolean,
    /** The pull request: not asked for (-1), being opened (0 to 7 beats) or open. */
    pr: Schema.Number,
  }),
  message: RunMessage,
} as const;

export type RunModel = typeof runSpec.model.Type;
type Update = Component.Update<RunModel, typeof RunMessage.Type, never, typeof runSpec.props.Type>;

const opening = (pr: number) => pr >= 0 && pr < BlockAgentRunData.PR_BEATS;

const beat = ($: Update) => {
  const m = $.model;
  const pr = opening(m.pr) ? m.pr + 1 : m.pr;
  if (m.phase === 'running') {
    const t = m.t + 1;
    return t >= BlockAgentRunData.APPROVAL_AT
      ? $.evolve({ t: BlockAgentRunData.APPROVAL_AT, phase: 'waiting', pr })
      : $.evolve({ t, pr });
  }
  if (m.phase === 'writing') {
    const t = m.t + 1;
    return t >= BlockAgentRunData.TOTAL
      ? $.evolve({ t: BlockAgentRunData.TOTAL, phase: 'done', pr })
      : $.evolve({ t, pr });
  }
  return $.evolve({ pr });
};

export const runState = {
  init: (): RunModel => ({
    phase: 'running',
    t: 0,
    open: [],
    file: 0,
    run: 1,
    approved: false,
    pr: -1,
  }),
  update: ($: Update, m: typeof RunMessage.Type) => {
    const { model } = $;
    return RunMessage.match(m, {
      Beat: () => beat($),
      Toggle: ({ index }) =>
        $.evolve({
          open: model.open.includes(index)
            ? model.open.filter((i) => i !== index)
            : [...model.open, index],
        }),
      Pick: ({ index }) => $.evolve({ file: index }),
      Approve: () =>
        model.phase === 'waiting' ? $.evolve({ phase: 'writing', approved: true }) : model,
      Reject: () => (model.phase === 'waiting' ? $.evolve({ phase: 'rejected' }) : model),
      Stop: () =>
        BlockAgentRunData.isLive(model.phase) || model.phase === 'waiting'
          ? $.evolve({ phase: 'stopped' })
          : model,
      Restart: () =>
        $.evolve({
          phase: 'running',
          t: 0,
          open: [],
          file: 0,
          run: model.run + 1,
          approved: false,
          pr: -1,
        }),
      OpenPr: () => (model.pr === -1 ? $.evolve({ pr: 0 }) : model),
    });
  },
  /** One tenth of a second at a time while the agent works or a pull request opens. Waiting for you, Stop and Escape end it. */
  subscriptions: ({
    model,
    props,
  }: {
    readonly model: RunModel;
    readonly props: { readonly beatMs: number };
  }) => [
    AgentKit.beatSubscription(
      'agent-run-beat',
      BlockAgentRunData.isLive(model.phase) || opening(model.pr),
      [model.run, model.t, model.pr],
      props.beatMs,
      RunMessage.Beat(),
    ),
  ],
};
