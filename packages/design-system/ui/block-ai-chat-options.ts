/** The options of `BlockAiChat`. Web and native take the same shape. */
export type BlockAiChatOptions = {
  /** Tells two chats in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** The pause between two words of a reply, in milliseconds. Left out, 42. */
  readonly wordMs?: number | undefined;
  /** How the host writes to the clipboard. Native uses the device clipboard. */
  readonly writeText?: ((value: string) => Promise<unknown>) | undefined;
};

export const defaultChatWordMs = 42;
