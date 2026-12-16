/** The options of `BlockDomainVerify`. Web and native take the same shape. */
export type BlockDomainVerifyOptions = {
  /** Tells two blocks in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
};
