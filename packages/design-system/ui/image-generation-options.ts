/** The generation stage of `ImageGeneration`. */
export type ImageGenerationStage = 'shimmer' | 'progress' | 'revealed';

/** The options of `ImageGeneration`. Web and native take the same shape. */
export type ImageGenerationOptions = {
  /** Tells two placeholders in one view apart. */
  readonly key?: string | undefined;
  /** The prompt shown below the canvas. */
  readonly prompt?: string | undefined;
  /** The output resolution badge shown in the canvas corner. */
  readonly resolution?: string | undefined;
  /** Initial stage. Defaults to `'shimmer'`. */
  readonly initialStage?: ImageGenerationStage | undefined;
  /** Initial completion percentage (0–100) when starting in `'progress'`. */
  readonly initialProgress?: number | undefined;
  /** When true, automatically advances shimmer -> progress -> revealed on a timer. */
  readonly autoAdvance?: boolean | undefined;
  /** Scales the timer duration when `autoAdvance` is true. Defaults to `1`. */
  readonly pace?: number | undefined;
  readonly className?: string | undefined;
};

export const defaultImageGenerationPrompt = 'a calm mountain lake at dawn';
export const defaultImageGenerationResolution = '1024 \u00D7 1024';
