/** The options of `BlockAiFeatureLaunch`. Web and native take the same shape. */
export type BlockAiFeatureLaunchOptions = {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The pause between two beats of the tour, in milliseconds. Left out, 100. */
  readonly beatMs?: number | undefined;
  /** The tour stays on its first step: the host reports that the person asked for less motion. */
  readonly reducedMotion?: boolean | undefined;
};

export const defaultLaunchBeatMs = 100;
