/** The options of `BlockAiComposer`. Web and native take the same shape. */
export type BlockAiComposerOptions = {
  /** Tells two prompt boxes in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The pause between two words of a reply, in milliseconds. Left out, 40. */
  readonly wordMs?: number | undefined;
  /** How the host writes to the clipboard. Native uses the device clipboard. */
  readonly writeText?: ((value: string) => Promise<unknown>) | undefined;
};

export const defaultComposerWordMs = 40;
