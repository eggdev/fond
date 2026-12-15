/** The options of `AgentBuilder`. Web and native take the same shape. */
export type AgentBuilderOptions = {
  /** Tells two blocks in one view apart. */
  readonly key?: string | undefined;
  /** The pause between two beats of a test answer or a publish, in milliseconds. Left out, 380. */
  readonly beatMs?: number | undefined;
  readonly className?: string | undefined;
};

export const defaultBuilderBeatMs = 380;
