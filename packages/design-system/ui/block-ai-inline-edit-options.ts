/** The options of `BlockAiInlineEdit`. Web and native take the same shape. */
export type BlockAiInlineEditOptions = {
  /** Tells two documents in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The pause between two words of a rewrite, in milliseconds. Left out, 38. */
  readonly wordMs?: number | undefined;
};

export const defaultInlineEditWordMs = 38;
