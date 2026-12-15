/** The options of `AgentGallery`. Web and native take the same shape. */
export type AgentGalleryOptions = {
  /** Tells two blocks in one view apart. */
  readonly key?: string | undefined;
  /** The pause between two beats of a sample run, an Allow or an install, in milliseconds. Left out, 420. */
  readonly beatMs?: number | undefined;
  readonly className?: string | undefined;
};

export const defaultGalleryBeatMs = 420;
