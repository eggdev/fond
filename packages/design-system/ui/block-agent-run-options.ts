/** The options of `AgentRun`. Web and native take the same shape. */
export type AgentRunOptions = {
  /** Tells two blocks in one view apart. */
  readonly key?: string | undefined;
  /** The pause between two tenths of a second of the run, in milliseconds. Left out, 100. */
  readonly beatMs?: number | undefined;
  readonly className?: string | undefined;
};

export const defaultRunBeatMs = 100;
