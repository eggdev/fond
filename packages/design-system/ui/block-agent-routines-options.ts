/** The options of `AgentRoutines`. Web and native take the same shape. */
export type AgentRoutinesOptions = {
  /** Tells two blocks in one view apart. */
  readonly key?: string | undefined;
  /** The pause between two steps of a run by hand, in milliseconds. Left out, 700. */
  readonly beatMs?: number | undefined;
  readonly className?: string | undefined;
};

export const defaultRoutinesBeatMs = 700;
