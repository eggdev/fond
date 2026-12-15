import * as AgentKit from '@repo/design-system/ui/agent-kit';
import * as BlockAiFeatureLaunchData from '@repo/design-system/ui/block-ai-feature-launch-data';
import { defaultLaunchBeatMs } from '@repo/design-system/ui/block-ai-feature-launch-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const LaunchMessage = UiSchema.TaggedEnum({
  Beat: {},
  Picked: { index: Schema.Number },
  Holding: { on: Schema.Boolean },
  Switched: { on: Schema.Boolean },
  Tried: {},
  Learned: {},
});

export const launchSpec = {
  name: 'DesignSystemBlockAiFeatureLaunch',
  props: Schema.Struct({
    className: Schema.optional(Schema.String),
    beatMs: Schema.optional(Schema.Number),
    reducedMotion: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    beat: Schema.Number,
    /** Counts restarts of the tour, so a pick or a try begins a fresh beat. */
    run: Schema.Number,
    /** The pointer or focus is on the card. */
    holding: Schema.Boolean,
    enabled: Schema.Boolean,
    /** The line beside the buttons. */
    note: Schema.String,
  }),
  message: LaunchMessage,
} as const;

export type LaunchModel = typeof launchSpec.model.Type;
const definition = Component.define(launchSpec);
const Message = LaunchMessage;

const state = {
  init: definition.init(() => ({ beat: 0, run: 0, holding: false, enabled: false, note: '' })),
  update: definition.update({
    Beat: ($) => $.evolve({ beat: $.model.beat + 1 }),
    Picked: ($, { index }) =>
      $.evolve({ beat: index * BlockAiFeatureLaunchData.STEP_BEATS, run: $.model.run + 1 }),
    Holding: ($, { on }) => $.evolve({ holding: on }),
    Switched: ($, { on }) => $.evolve({ enabled: on, note: on ? 'On for all four clinics' : '' }),
    Tried: ($) =>
      $.evolve({
        beat: 0,
        run: $.model.run + 1,
        note: 'A sample cancellation is on your calendar',
      }),
    Learned: ($) => $.evolve({ note: 'The Gap filler guide opened in a new tab' }),
  }),
  /** The tour's clock: one beat at a time while nothing holds it. It restarts at each beat and stops the moment the pointer or focus is on the card. */
  subscriptions: definition.subscriptions(({ model, props }) => [
    AgentKit.beatSubscription(
      'block-ai-feature-launch-beat',
      !model.holding && props.reducedMotion !== true,
      [model.beat, model.run],
      props.beatMs ?? defaultLaunchBeatMs,
      Message.Beat(),
    ),
  ]),
};

type Update = Component.Update<
  LaunchModel,
  typeof Message.Type,
  never,
  typeof launchSpec.props.Type
>;
export const launchState = {
  init: state.init,
  subscriptions: state.subscriptions,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

/** What a view draws from the model: the step on show, how far into it, and what has appeared. */
export function launchView(model: LaunchModel) {
  const steps = BlockAiFeatureLaunchData.STAGES.length;
  const stage = Math.floor(model.beat / BlockAiFeatureLaunchData.STEP_BEATS) % steps;
  return {
    steps,
    stage,
    progress:
      (model.beat % BlockAiFeatureLaunchData.STEP_BEATS) / BlockAiFeatureLaunchData.STEP_BEATS,
    filled: stage === 2,
    asking: stage >= 1,
    /** A dot shows once its step has come round, and all of them after the first lap. */
    seen: (i: number) => i <= stage || model.beat >= steps * BlockAiFeatureLaunchData.STEP_BEATS,
  };
}
