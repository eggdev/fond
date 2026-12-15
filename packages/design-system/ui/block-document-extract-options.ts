/** The options of `BlockDocumentExtract`. Web and native take the same shape. */
export type BlockDocumentExtractOptions = {
  /** Tells two blocks in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
};
