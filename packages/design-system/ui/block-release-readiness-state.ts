import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockReleaseReadinessData from '@repo/design-system/ui/block-release-readiness-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockReleaseReadinessMessage = UiSchema.TaggedEnum({
  Toggled: { id: Schema.String, on: Schema.Boolean },
  SetNotify: { on: Schema.Boolean },
  Started: {},
  Advanced: {},
  Reset: {},
});

const Phase = Schema.Literals(['idle', 'rolling', 'done']);

export const blockReleaseReadinessSpec = {
  name: 'DesignSystemBlockReleaseReadiness',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    done: Schema.Array(Schema.String),
    notify: Schema.Boolean,
    phase: Phase,
    waves: Schema.Number,
  }),
  message: BlockReleaseReadinessMessage,
} as const;

const definition = Component.define(blockReleaseReadinessSpec);
const Message = BlockReleaseReadinessMessage;

const state = {
  init: definition.init(() => ({
    done: ['migration', 'rollback'],
    notify: true,
    phase: 'idle' as const,
    waves: 0,
  })),
  update: definition.update({
    Toggled: ($, { id, on }) =>
      $.model.phase === 'idle'
        ? $.evolve({
            done: on
              ? [...$.model.done.filter((d) => d !== id), id]
              : $.model.done.filter((d) => d !== id),
          })
        : $.model,
    SetNotify: ($, { on }) => ($.model.phase === 'rolling' ? $.model : $.evolve({ notify: on })),
    Started: ($) =>
      $.model.phase === 'idle' && $.model.done.length === BlockReleaseReadinessData.CHECKS.length
        ? $.evolve({ phase: 'rolling' as const, waves: 0 })
        : $.model,
    Advanced: ($) => {
      if ($.model.phase !== 'rolling') {
        return $.model;
      }
      const waves = $.model.waves + 1;
      return waves >= BlockReleaseReadinessData.WAVES.length
        ? $.evolve({ phase: 'done' as const, waves: BlockReleaseReadinessData.WAVES.length })
        : $.evolve({ waves });
    },
    Reset: ($) => $.evolve({ done: [], phase: 'idle' as const, waves: 0 }),
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    AgentKit.beatSubscription(
      'block-release-readiness-wave',
      model.phase === 'rolling',
      [model.waves],
      BlockReleaseReadinessData.WAVE_MS,
      Message.Advanced(),
    ),
  ]),
};

type Model = typeof blockReleaseReadinessSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockReleaseReadinessSpec.props.Type
>;

const blockReleaseReadinessStateRaw = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

function hintTextOf(phase: Model['phase'], complete: boolean, notify: boolean) {
  if (phase === 'idle') {
    return complete ? 'Ready when you are.' : 'Starts once every check is done.';
  }
  if (!notify) {
    return 'The clinic managers channel was not told.';
  }
  return phase === 'done'
    ? 'Clinic managers got the release notes.'
    : 'Clinic managers were told it started.';
}

export function blockReleaseReadinessView(model: Model) {
  const total = BlockReleaseReadinessData.CHECKS.length;
  const doneCount = model.done.length;
  const left = total - doneCount;
  const complete = left === 0;
  const locked = model.phase !== 'idle';
  const summary = complete
    ? 'Every check is done'
    : `${left} ${left === 1 ? 'check' : 'checks'} left`;
  const rolloutPct =
    model.phase === 'done'
      ? 100
      : ((model.waves + 0.5) / BlockReleaseReadinessData.WAVES.length) * 100;
  const waveName =
    BlockReleaseReadinessData.WAVES[
      Math.min(model.waves, BlockReleaseReadinessData.WAVES.length - 1)
    ] ?? BlockReleaseReadinessData.WAVES[0];
  const rolloutLabel =
    model.phase === 'done' ? 'Live in every clinic' : `Rolling out to ${waveName}`;
  const hintText = hintTextOf(model.phase, complete, model.notify);

  return {
    total,
    doneCount,
    left,
    complete,
    locked,
    summary,
    rolloutPct,
    rolloutLabel,
    hintText,
  };
}

type BlockReleaseReadinessStateUpdate = Component.Update<
  typeof blockReleaseReadinessSpec.model.Type,
  typeof blockReleaseReadinessSpec.message.Type,
  never,
  typeof blockReleaseReadinessSpec.props.Type
>;

export const blockReleaseReadinessState = {
  ...blockReleaseReadinessStateRaw,
  update: (
    $: BlockReleaseReadinessStateUpdate,
    message: typeof blockReleaseReadinessSpec.message.Type,
  ) => blockReleaseReadinessStateRaw.update($, message),
};
