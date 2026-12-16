/** The options of `AgentMemory`. Web and native take the same shape. */
export type AgentMemoryOptions = {
  /** Tells two blocks in one view apart. */
  readonly key?: string | undefined;
  /** The pause between two words of the note that is written from today's chat, in milliseconds. Left out, 150. */
  readonly wordMs?: number | undefined;
  readonly className?: string | undefined;
};

export const defaultMemoryWordMs = 150;
