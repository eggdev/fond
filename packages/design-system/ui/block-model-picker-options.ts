import type { AiEffort, AiModel } from '@repo/design-system/ui/block-ai-options';
import type { BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** A model with what the picker compares: its context window and its prices. */
export type PickerModel = AiModel & {
  /** The context window, in tokens. */
  readonly contextTokens: number;
  /** The price of a million input tokens, in `currency`. */
  readonly inputPrice: number;
  /** The price of a million output tokens, in `currency`. */
  readonly outputPrice: number;
};

/** The words of the picker, in English by default. `{name}` slots are filled in. */
export const blockModelPickerLabels = {
  model: 'Model',
  effort: 'Effort',
  /** The trigger's spoken name. */
  trigger: 'Model: {model}, {effort} effort',
  about: '{model} from {maker}.',
  context: 'Context',
  input: 'Input',
  output: 'Output',
  tokens: 'tokens',
  perMillion: 'per million tokens',
  saving: 'Saving the choice',
  announcement:
    '{model}, {effort} effort. Context {context} tokens. Input {input} and output {output} per million tokens.',
  retry: 'Try again',
  loading: 'Loading the models',
  error: 'The models did not load. Try again.',
};
export type BlockModelPickerLabels = {
  readonly [K in keyof typeof blockModelPickerLabels]: string;
};

/**
 * The options of `BlockModelPicker`. Web and native take the same shape. The
 * caller owns the choice: it answers `onModelChange` and `onEffortChange` with
 * a new `modelId` or `effort`, and sets `pending` while the change saves.
 */
export type BlockModelPickerOptions<M> = BlockStatusOptions<M> & {
  /** Tells two pickers in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** What the model is for, such as `Model for the clinic assistant`. */
  readonly title: string;
  /** The models to pick from, grouped by maker in the order given. */
  readonly models: ReadonlyArray<PickerModel>;
  readonly efforts: ReadonlyArray<AiEffort>;
  /** The chosen model's id. */
  readonly modelId: string;
  /** The chosen effort's id. */
  readonly effort: string;
  /** The ISO 4217 code the prices are in. Default `USD`. */
  readonly currency?: string | undefined;
  /** A line under the figures, such as where the prices come from. */
  readonly note?: string | undefined;
  /** The last change waits for the server: the trigger shows it and takes no other pick. */
  readonly pending?: boolean | undefined;
  readonly labels?: Partial<BlockModelPickerLabels> | undefined;
  readonly onModelChange?: ((id: string) => M | undefined) | undefined;
  readonly onEffortChange?: ((id: string) => M | undefined) | undefined;
};
