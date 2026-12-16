export type StreamingSource = {
  readonly name: string;
  readonly host: string;
  readonly href?: string | undefined;
};

/** An answer that streams in word by word, with a citation, actions, sources and follow-ups. */
export type StreamingTextOptions<M = never> = {
  readonly key?: string | undefined;
  /** The answer. `**bold**` and `` `code` `` render as formatting. */
  readonly text?: string | undefined;
  readonly sources?: ReadonlyArray<StreamingSource> | undefined;
  /** Total source count shown next to the sources toggle. */
  readonly totalSources?: number | undefined;
  readonly followUps?: ReadonlyArray<string> | undefined;
  /** Word index after which the inline citation chip appears. */
  readonly citeAfterWord?: number | undefined;
  /** Wait between words, in ms. */
  readonly wordMs?: number | undefined;
  /** How long the finished answer holds before a loop restarts, in ms. */
  readonly holdMs?: number | undefined;
  /** Start again after the hold. Defaults to true. */
  readonly loop?: boolean | undefined;
  /** Start playing on mount. Defaults to true. */
  readonly autoplay?: boolean | undefined;
  /** Show the whole answer at once and hide the playback controls. Defaults to the system setting on web. */
  readonly reducedMotion?: boolean | undefined;
  readonly className?: string | undefined;
  readonly writeText?: ((value: string) => Promise<unknown>) | undefined;
  readonly onCopy?: (() => M | undefined) | undefined;
  readonly onFollowUp?: ((item: string) => M | undefined) | undefined;
};
