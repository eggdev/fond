export type ModelSetting = {
  readonly id: string;
  readonly label: string;
  readonly values: ReadonlyArray<string>;
  readonly default: string;
};

export type ModelRating = {
  readonly label: string;
  /** 0 to 10. */
  readonly value: number;
};

export type ModelInfo = {
  readonly id: string;
  readonly name: string;
  readonly provider: string;
  /** The group the category chips filter by, such as `Reasoning`. */
  readonly category: string;
  readonly description: string;
  /** `400K tokens`. */
  readonly context: string;
  /** `$2.50 / 1M`. */
  readonly input: string;
  readonly output: string;
  readonly ratings: ReadonlyArray<ModelRating>;
  readonly settings: ReadonlyArray<ModelSetting>;
};

/** What `onSubmit` receives: the prompt, the chosen model and that model's settings. */
export type ModelSelectorSubmit = {
  readonly prompt: string;
  readonly model: string;
  readonly settings: Readonly<globalThis.Record<string, string>>;
};

/** The options of `AdvancedModelSelector`. Web and native share this contract. */
export type AdvancedModelSelectorOptions<M> = {
  /** Tells two selectors in one view apart. */
  readonly key?: string | undefined;
  readonly models?: ReadonlyArray<ModelInfo> | undefined;
  /** The model chosen at first. Defaults to the first model. */
  readonly defaultModel?: string | undefined;
  readonly placeholder?: string | undefined;
  /** The prompt in the box at first. */
  readonly defaultPrompt?: string | undefined;
  readonly statusIdle?: string | undefined;
  readonly statusSent?: string | undefined;
  readonly sendLabel?: string | undefined;
  readonly onModelChange?: ((id: string) => M | undefined) | undefined;
  readonly onSubmit?: ((send: ModelSelectorSubmit) => M | undefined) | undefined;
  readonly className?: string | undefined;
};

/** The category chip that shows every model. */
export const allModelsCategory = 'All';

/** Illustrative data for the gallery and the defaults. */
export const sampleModels: ReadonlyArray<ModelInfo> = [
  {
    id: 'atlas-reasoning',
    name: 'Atlas Reasoning',
    provider: 'Northwind',
    category: 'Reasoning',
    description: 'Illustrative reasoning model for demonstrating the selector contract.',
    context: '400K tokens',
    input: '$2.50 / 1M',
    output: '$15.00 / 1M',
    ratings: [
      { label: 'Intelligence', value: 9 },
      { label: 'Speed', value: 7 },
      { label: 'Context', value: 8 },
      { label: 'Cost efficiency', value: 7 },
    ],
    settings: [
      { id: 'reasoning', label: 'Reasoning', values: ['low', 'medium', 'high'], default: 'medium' },
      { id: 'speed', label: 'Speed', values: ['standard', 'fast'], default: 'standard' },
    ],
  },
  {
    id: 'fable-long-context',
    name: 'Fable Long Context',
    provider: 'Contoso',
    category: 'Long context',
    description: 'Illustrative long-context model for preview and search states.',
    context: '1M tokens',
    input: '$5.00 / 1M',
    output: '$25.00 / 1M',
    ratings: [
      { label: 'Intelligence', value: 9 },
      { label: 'Speed', value: 5 },
      { label: 'Context', value: 10 },
      { label: 'Cost efficiency', value: 5 },
    ],
    settings: [
      { id: 'reasoning', label: 'Reasoning', values: ['low', 'medium', 'high'], default: 'medium' },
    ],
  },
  {
    id: 'quill-fast',
    name: 'Quill Fast',
    provider: 'Northwind',
    category: 'Fast',
    description: 'Illustrative low-latency model for quick drafts and short answers.',
    context: '128K tokens',
    input: '$0.25 / 1M',
    output: '$1.25 / 1M',
    ratings: [
      { label: 'Intelligence', value: 6 },
      { label: 'Speed', value: 10 },
      { label: 'Context', value: 5 },
      { label: 'Cost efficiency', value: 10 },
    ],
    settings: [],
  },
];
