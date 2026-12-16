/** The options of `BlockAiSidePanel`. Web and native take the same shape. */
export type BlockAiSidePanelOptions = {
  /** Tells two side panels in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The pause between two words of a reply, in milliseconds. Left out, 60. */
  readonly wordMs?: number | undefined;
  /** A reply arrives whole: the host reports that the person asked for less motion. */
  readonly reducedMotion?: boolean | undefined;
};

export const defaultPanelWordMs = 60;
