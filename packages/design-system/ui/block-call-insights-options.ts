/** The options of `BlockCallInsights`. Web and native take the same shape. */
export type BlockCallInsightsOptions = {
  /** Tells two blocks in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The pause between two tenths of a second of a playing quote, in milliseconds. Left out, 100. */
  readonly beatMs?: number | undefined;
  /** The pause between two words of the summary as it is written, in milliseconds. Left out, 40. */
  readonly writeMs?: number | undefined;
  /** Show the summary at once instead of word by word. Native reads the system setting. */
  readonly reducedMotion?: boolean | undefined;
};

export const defaultCallBeatMs = 100;
export const defaultCallWriteMs = 40;
