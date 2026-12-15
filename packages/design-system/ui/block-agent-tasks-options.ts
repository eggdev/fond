/** The options of `AgentTasks`. Web and native take the same shape. */
export type AgentTasksOptions = {
  /** Tells two blocks in one view apart. */
  readonly key?: string | undefined;
  /** The pause between two beats of a running task, in milliseconds. Left out, 400. */
  readonly beatMs?: number | undefined;
  readonly className?: string | undefined;
};

export const defaultTasksBeatMs = 400;
