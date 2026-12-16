import * as BlockOnboardingIllustrationData from '@repo/design-system/ui/block-onboarding-illustration-data';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const BlockOnboardingIllustrationMessage = UiSchema.TaggedEnum({
  Went: { index: Schema.Number },
  Next: {},
  Back: {},
  Skip: {},
  Arrow: { forward: Schema.Boolean },
});

export const blockOnboardingIllustrationSpec = {
  name: 'DesignSystemBlockOnboardingIllustration',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    step: Schema.Number,
    done: Schema.Boolean,
  }),
  message: BlockOnboardingIllustrationMessage,
} as const;

type Model = typeof blockOnboardingIllustrationSpec.model.Type;
const Message = BlockOnboardingIllustrationMessage;
const definition = Component.define(blockOnboardingIllustrationSpec);

type Update = Component.Update<
  Model,
  typeof Message.Type,
  never,
  typeof blockOnboardingIllustrationSpec.props.Type
>;

const state = {
  init: definition.init(() => ({ step: 0, done: false })),
  update: definition.update({
    Went: ($, { index }) =>
      $.evolve({
        step: Math.min(BlockOnboardingIllustrationData.LAST_SCENE_INDEX, Math.max(0, index)),
        done: false,
      }),
    Next: ($) => {
      const { step, done } = $.model;
      if (done) {
        return $.evolve({ step: 0, done: false });
      }
      return step < BlockOnboardingIllustrationData.LAST_SCENE_INDEX
        ? $.evolve({ step: step + 1 })
        : $.evolve({ done: true });
    },
    Back: ($) =>
      $.model.done ? $.evolve({ done: false }) : $.evolve({ step: Math.max(0, $.model.step - 1) }),
    Skip: ($) => $.evolve({ step: BlockOnboardingIllustrationData.LAST_SCENE_INDEX, done: true }),
    Arrow: ($, { forward }) => {
      const step = $.model.step + (forward ? 1 : -1);
      return step < 0 || step > BlockOnboardingIllustrationData.LAST_SCENE_INDEX
        ? $.model
        : $.evolve({ step, done: false });
    },
  }),
};

const blockOnboardingIllustrationStateRaw = {
  init: state.init,
  update: ($: Update, message: typeof Message.Type) => state.update($, message),
};

const FALLBACK_SCENE = {
  title: 'Bring your clinic in',
  body: '',
  shapes: [],
  check: 0,
};

/** Derived view model for `BlockOnboardingIllustration`, shared by web and native. */
export function blockOnboardingIllustrationView(model: Model) {
  const firstScene = BlockOnboardingIllustrationData.SCENES[0] ?? FALLBACK_SCENE;
  const scene = BlockOnboardingIllustrationData.SCENES[model.step] ?? firstScene;
  const copy = model.done ? BlockOnboardingIllustrationData.DONE_SCENE : scene;
  const activeDot = model.done ? BlockOnboardingIllustrationData.LAST_SCENE_INDEX : model.step;
  const stepText = `Step ${activeDot + 1} of ${BlockOnboardingIllustrationData.SCENES.length}`;
  let nextLabel = 'Next';
  if (model.done) {
    nextLabel = 'Replay the tour';
  } else if (model.step === BlockOnboardingIllustrationData.LAST_SCENE_INDEX) {
    nextLabel = 'Get started';
  }

  return {
    scene,
    firstScene,
    copy,
    activeDot,
    stepText,
    nextLabel,
  };
}

type BlockOnboardingIllustrationStateUpdate = Component.Update<
  typeof blockOnboardingIllustrationSpec.model.Type,
  typeof blockOnboardingIllustrationSpec.message.Type,
  never,
  typeof blockOnboardingIllustrationSpec.props.Type
>;

export const blockOnboardingIllustrationState = {
  ...blockOnboardingIllustrationStateRaw,
  update: (
    $: BlockOnboardingIllustrationStateUpdate,
    message: typeof blockOnboardingIllustrationSpec.message.Type,
  ) => blockOnboardingIllustrationStateRaw.update($, message),
};
