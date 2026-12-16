/** The options of `BlockAiSearchBar`. Web and native take the same shape. */
export type BlockAiSearchBarOptions = {
  /** Tells two search bars in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The pause between two words of the answer, in milliseconds. Left out, 38. */
  readonly wordMs?: number | undefined;
  /** The answer arrives whole: the host reports that the person asked for less motion. */
  readonly reducedMotion?: boolean | undefined;
};

export const defaultSearchWordMs = 38;
