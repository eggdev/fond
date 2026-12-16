/** The options of `AgentOrchestrator`. Web and native take the same shape. */
export type AgentOrchestratorOptions = {
  /** Tells two blocks in one view apart. */
  readonly key?: string | undefined;
  /** The pause between two beats of a run, in milliseconds. Left out, 260. */
  readonly beatMs?: number | undefined;
  readonly className?: string | undefined;
};

export const defaultOrchestratorBeatMs = 260;
