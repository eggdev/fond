import { simulator } from '@repo/application/ui/gallery-simulator';
import * as AiModels from '@repo/design-system/fixtures/ai-models';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

/** What the model picker sample asks its stand-in server. */
export const ModelPickerIntent = UiSchema.TaggedEnum({
  ModelChanged: { id: Schema.String },
  EffortChanged: { id: Schema.String },
});

const ModelPickerData = Schema.Struct({ modelId: Schema.String, effort: Schema.String });

/** The server saves a choice in 500 ms; the picker shows it at once and waits for the save. */
export const modelPickerSample = simulator({
  name: 'GalleryBlockModelPicker',
  data: ModelPickerData,
  intent: ModelPickerIntent,
  delayMs: 500,
  asked: (data, intent) =>
    ModelPickerIntent.match(intent, {
      ModelChanged: ({ id }) => ({ ...data, modelId: id }),
      EffortChanged: ({ id }) => ({ ...data, effort: id }),
    }),
  answer: (data) => ({ data }),
});

export const modelPickerInitial: typeof modelPickerSample.spec.props.Type = {
  initial: { modelId: 'juniper-3', effort: 'medium' },
};

/** The domain copy and the sample models every state of the gallery page shares. */
export const modelPickerData = {
  title: 'Model for the clinic assistant',
  models: AiModels.AI_MODELS,
  efforts: AiModels.AI_EFFORTS,
  modelId: 'juniper-3',
  effort: 'medium',
  note: 'Prices are samples for this gallery, not quotes.',
  empty: {
    title: 'No models are switched on',
    description: 'An admin can switch models on in the workspace settings.',
  },
};
