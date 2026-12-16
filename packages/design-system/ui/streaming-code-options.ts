/** The syntax role of a code token. Web and native color each role from the same tokens. */
export type CodeTone = 'kw' | 'str' | 'num' | 'fn' | 'dim';
export type CodeToken = { readonly t: string; readonly c?: CodeTone | undefined };
export type CodeLine = ReadonlyArray<CodeToken>;

/** Agent-written code that streams in line by line. Web and native take the same shape. */
export type StreamingCodeOptions<M = never> = {
  readonly key?: string | undefined;
  readonly filename?: string | undefined;
  readonly language?: string | undefined;
  /** Tokenised lines to reveal. */
  readonly lines?: ReadonlyArray<CodeLine> | undefined;
  /** The plain text `Copy code` writes. Defaults to the joined tokens of `lines`. */
  readonly raw?: string | undefined;
  /** Wait before the first line, in ms. */
  readonly startMs?: number | undefined;
  /** Wait between lines, in ms. */
  readonly lineMs?: number | undefined;
  /** How long the finished block holds before a loop restarts, in ms. */
  readonly holdMs?: number | undefined;
  /** Start again after the hold. Defaults to true. */
  readonly loop?: boolean | undefined;
  /** Start playing on mount. Defaults to true. */
  readonly autoplay?: boolean | undefined;
  /** Show every line at once and hide the playback controls. Defaults to the system setting on web. */
  readonly reducedMotion?: boolean | undefined;
  readonly className?: string | undefined;
  readonly writeText?: ((value: string) => Promise<unknown>) | undefined;
  readonly onCopy?: (() => M | undefined) | undefined;
};
