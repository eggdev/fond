/** The options of `BlockEvalSuite`. Web and native take the same shape. */
export type BlockEvalSuiteOptions = {
  /** Tells two blocks in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
};
