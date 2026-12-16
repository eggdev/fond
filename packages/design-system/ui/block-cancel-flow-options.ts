/** The options of `BlockCancelFlow`. Web and native take the same shape. */
export type BlockCancelFlowOptions = {
  /** Tells two blocks in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** How long the cancel button is held, in milliseconds. Left out, 1500. */
  readonly holdMs?: number | undefined;
};

export const defaultCancelHoldMs = 1500;
