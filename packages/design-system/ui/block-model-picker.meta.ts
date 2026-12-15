import type { ComponentMeta } from '@repo/design-system/ui/component-meta';

export const blockModelPickerMeta = {
  component: 'blockModelPicker',
  whenNotToUse: [],
  aliases: ['model selector', 'LLM picker', 'reasoning effort'],
  example:
    "blockModelPicker(h, { key: 'model-picker', title: 'Model for the clinic assistant', models: model.models, efforts: model.efforts, modelId: model.modelId, effort: model.effort, note: 'Prices are samples, not quotes.', empty: { title: 'No models are switched on for this workspace.' }, pending: model.saving, onModelChange: (id) => Message.ModelPicked({ id }), onEffortChange: (id) => Message.EffortPicked({ id }) })",
} satisfies ComponentMeta;
