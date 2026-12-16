/** The options of `BlockAiAnswer`. Web and native take the same shape. */
export type BlockAiAnswerOptions = {
  /** Tells two answers in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The pause between two words of the answer, in milliseconds. Left out, 38. */
  readonly wordMs?: number | undefined;
  /** How the host writes to the clipboard. Native uses the device clipboard. */
  readonly writeText?: ((value: string) => Promise<unknown>) | undefined;
};

export const defaultAnswerWordMs = 38;
