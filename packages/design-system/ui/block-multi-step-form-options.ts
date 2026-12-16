/** The options of `BlockMultiStepForm`. Web and native take the same shape. */
export type BlockMultiStepFormOptions = {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** Milliseconds for the simulated create request (default 900). */
  readonly createMs?: number | undefined;
};
