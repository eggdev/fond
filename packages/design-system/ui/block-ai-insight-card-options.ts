/** The options of `BlockAiInsightCard`. Web and native take the same shape. */
export type BlockAiInsightCardOptions = {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The pause between two words of the explanation, in milliseconds. Left out, 42. */
  readonly wordMs?: number | undefined;
  /** The explanation arrives whole: the host reports that the person asked for less motion. */
  readonly reducedMotion?: boolean | undefined;
};

export const defaultInsightWordMs = 42;
