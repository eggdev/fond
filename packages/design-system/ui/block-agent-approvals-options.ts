/** The options of `BlockAgentApprovals`. Web and native take the same shape. */
export type BlockAgentApprovalsOptions = {
  /** Tells two queues in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** How long one beat of an answer in flight lasts, in milliseconds. */
  readonly beatMs?: number | undefined;
};

export const defaultApprovalsBeatMs = 100;
