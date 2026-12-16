import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAgentOrchestratorData from '@repo/design-system/ui/block-agent-orchestrator-data';
import type { Work } from '@repo/design-system/ui/block-agent-orchestrator-data';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const WorkSchema = Schema.Struct({
  state: Schema.Literals(['waiting', 'working', 'done', 'stopped']),
  p: Schema.Number,
  tokens: Schema.Number,
});

export const OrchestratorMessage = UiSchema.TaggedEnum({
  Beat: {},
  Start: {},
  Stop: {},
  Limit: { value: Schema.Number },
  Toggle: { index: Schema.Number },
});

export const orchestratorSpec = {
  name: 'DesignSystemAgentOrchestrator',
  props: Schema.Struct({ beatMs: Schema.Number, className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    phase: Schema.Literals(['idle', 'planning', 'working', 'merging', 'done', 'stopped']),
    limit: Schema.Number,
    run: Schema.Number,
    beat: Schema.Number,
    t: Schema.Number,
    leadTokens: Schema.Number,
    works: Schema.Array(WorkSchema),
    words: Schema.Number,
    open: Schema.Array(Schema.Number),
    note: Schema.String,
  }),
  message: OrchestratorMessage,
} as const;

type Model = typeof orchestratorSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof OrchestratorMessage.Type,
  never,
  typeof orchestratorSpec.props.Type
>;

const beat = ($: Update) => {
  const m = $.model;
  const { phase } = m;
  if (!BlockAgentOrchestratorData.isLive(phase)) {
    return m;
  }
  const t = m.t + 1;
  const ticks = m.beat + 1;
  if (phase === 'planning') {
    const leadTokens = m.leadTokens + 160;
    return t >= BlockAgentOrchestratorData.PLAN_BEATS
      ? $.evolve({
          t,
          beat: ticks,
          leadTokens,
          phase: 'working',
          works: BlockAgentOrchestratorData.startFree(m.works, m.limit),
          note: 'The plan is ready. Workers have started.',
        })
      : $.evolve({ t, beat: ticks, leadTokens });
  }
  if (phase === 'working') {
    const ticked = m.works.map((w, i): Work => {
      const def = BlockAgentOrchestratorData.WORKERS[i];
      if (w.state !== 'working' || def === undefined) {
        return w;
      }
      const p = w.p + 1;
      return p >= def.dur
        ? { state: 'done', p: def.dur, tokens: def.total }
        : { state: 'working', p, tokens: Math.round((def.total * p) / def.dur) };
    });
    const works = BlockAgentOrchestratorData.startFree(ticked, m.limit);
    const leadTokens = m.leadTokens + 40;
    return works.every((w) => w.state === 'done')
      ? $.evolve({
          t,
          beat: ticks,
          leadTokens,
          works,
          phase: 'merging',
          note: 'Every worker is done. The lead is merging the results.',
        })
      : $.evolve({ t, beat: ticks, leadTokens, works });
  }
  const words = Math.min(
    BlockAgentOrchestratorData.SUMMARY_WORDS.length,
    m.words + BlockAgentOrchestratorData.WORDS_PER_BEAT,
  );
  const leadTokens = m.leadTokens + 120;
  return words >= BlockAgentOrchestratorData.SUMMARY_WORDS.length
    ? $.evolve({
        t,
        beat: ticks,
        leadTokens,
        words,
        phase: 'done',
        note: `Done in ${t} seconds. The merged summary is ready.`,
      })
    : $.evolve({ t, beat: ticks, leadTokens, words });
};

export const orchestratorState = {
  init: (): Model => ({
    phase: 'idle',
    limit: 2,
    run: 0,
    beat: 0,
    t: 0,
    leadTokens: 0,
    works: BlockAgentOrchestratorData.FRESH,
    words: 0,
    open: [],
    note: '',
  }),
  update: ($: Update, m: typeof OrchestratorMessage.Type) => {
    const { model } = $;
    return OrchestratorMessage.match(m, {
      Start: () =>
        BlockAgentOrchestratorData.isLive(model.phase)
          ? model
          : $.evolve({
              phase: 'planning',
              run: model.run + 1,
              beat: 0,
              t: 0,
              leadTokens: 0,
              works: BlockAgentOrchestratorData.FRESH,
              words: 0,
              note: 'The lead agent is writing the plan.',
            }),
      Stop: () =>
        BlockAgentOrchestratorData.isLive(model.phase)
          ? $.evolve({
              phase: 'stopped',
              works: model.works.map((w): Work =>
                w.state === 'working' ? { ...w, state: 'stopped' } : w,
              ),
              note: 'Stopped. Finished workers keep their results.',
            })
          : model,
      Limit: ({ value }) =>
        BlockAgentOrchestratorData.isLive(model.phase)
          ? model
          : $.evolve({ limit: Math.min(4, Math.max(1, value)) }),
      Toggle: ({ index }) =>
        $.evolve({
          open: model.open.includes(index)
            ? model.open.filter((i) => i !== index)
            : [...model.open, index],
        }),
      Beat: () => beat($),
    });
  },
  /** One beat at a time while the lead plans, works or merges. Stop ends the run and the next beat never comes. */
  subscriptions: ({
    model,
    props,
  }: {
    readonly model: Model;
    readonly props: { readonly beatMs: number };
  }) => [
    AgentKit.beatSubscription(
      'agent-orchestrator-beat',
      BlockAgentOrchestratorData.isLive(model.phase),
      [model.run, model.beat],
      props.beatMs,
      OrchestratorMessage.Beat(),
    ),
  ],
};
