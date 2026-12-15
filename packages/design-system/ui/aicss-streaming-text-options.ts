export type AiCssStreamingTextOptions = {
  readonly key?: string;
  readonly text: string;
  /** Milliseconds between reveals. The source uses 9. */
  readonly intervalMs?: number;
  readonly className?: string;
};
