import * as UiImageGenerationOptions from '@repo/design-system/ui/image-generation-options';
import type { ImageGenerationOptions } from '@repo/design-system/ui/image-generation-options';
import { Effect, Match, Schema, Stream } from 'effect';
import { Subscription, UiSchema } from 'effect/ui';
import type { Component } from 'effect/ui';

export const ImageGenerationStage = Schema.Literals(['shimmer', 'progress', 'revealed']);
export type ImageGenerationStage = typeof ImageGenerationStage.Type;

export const ImageGenerationMessage = UiSchema.TaggedEnum({
  Advanced: { step: Schema.Number },
  Progressed: {},
  Revealed: {},
  Regenerated: {},
});

export const imageGenerationSpec = {
  name: 'DesignSystemImageGeneration',
  props: Schema.Struct({
    prompt: Schema.String,
    resolution: Schema.String,
    initialStage: ImageGenerationStage,
    initialProgress: Schema.Number,
    autoAdvance: Schema.Boolean,
    pace: Schema.Number,
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({
    stage: ImageGenerationStage,
    progress: Schema.Number,
    step: Schema.Number,
    running: Schema.Boolean,
  }),
  message: ImageGenerationMessage,
} as const;

type Model = typeof imageGenerationSpec.model.Type;
type Props = typeof imageGenerationSpec.props.Type;
type Update = Component.Update<Model, typeof ImageGenerationMessage.Type, never, Props>;

const clampProgress = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

const initialProgressFor = (stage: ImageGenerationStage, initialProgress: number) => {
  if (stage === 'revealed') {
    return 100;
  }
  if (stage === 'progress') {
    return clampProgress(initialProgress > 0 ? initialProgress : 45);
  }
  return 0;
};

export const imageGenerationProps = (options: ImageGenerationOptions = {}): Props => ({
  prompt: options.prompt ?? UiImageGenerationOptions.defaultImageGenerationPrompt,
  resolution: options.resolution ?? UiImageGenerationOptions.defaultImageGenerationResolution,
  initialStage: options.initialStage ?? 'shimmer',
  initialProgress: options.initialProgress ?? 45,
  autoAdvance: options.autoAdvance ?? false,
  pace: options.pace ?? 1,
  ...(options.className === undefined ? {} : { className: options.className }),
});

/** Human-readable status label for the current generation stage. */
export const stageLabel = (stage: ImageGenerationStage, progress: number) =>
  Match.value(stage).pipe(
    Match.when('shimmer', () => 'Generating image'),
    Match.when('progress', () => `Rendering \u00B7 ${progress}%`),
    Match.when('revealed', () => 'Image ready'),
    Match.exhaustive,
  );

const nextStep = (model: Model): Model => {
  if (model.stage === 'shimmer') {
    return { ...model, stage: 'progress', progress: 35, step: model.step + 1 };
  }
  if (model.stage === 'progress') {
    if (model.progress < 70) {
      return { ...model, progress: 70, step: model.step + 1 };
    }
    return { ...model, stage: 'revealed', progress: 100, step: model.step + 1, running: false };
  }
  return { ...model, running: false };
};

export const imageGenerationState = {
  init: ({ props }: { readonly props: Props }): Model => ({
    stage: props.initialStage,
    progress: initialProgressFor(props.initialStage, props.initialProgress),
    step: 0,
    running: props.autoAdvance && props.initialStage !== 'revealed',
  }),
  update: ($: Update, m: typeof ImageGenerationMessage.Type) =>
    ImageGenerationMessage.match(m, {
      Advanced: ({ step }) => ($.model.step === step ? nextStep($.model) : $.model),
      Progressed: () => nextStep($.model),
      Revealed: () =>
        $.evolve({
          stage: 'revealed',
          progress: 100,
          step: $.model.step + 1,
          running: false,
        }),
      Regenerated: () =>
        $.evolve({
          stage: 'shimmer',
          progress: 0,
          step: $.model.step + 1,
          running: $.props.autoAdvance,
        }),
    }),
  subscriptions: ({ model, props }: { readonly model: Model; readonly props: Props }) => [
    model.running &&
      model.stage !== 'revealed' &&
      Subscription.make(
        'image-generation-tick',
        [model.step, props.pace] as const,
        ([step, pace]) =>
          Stream.fromEffect(Effect.sleep(Math.max(10, Math.round(900 * pace)))).pipe(
            Stream.as(ImageGenerationMessage.Advanced({ step })),
          ),
      ),
  ],
};
