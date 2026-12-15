export type IxStreamingTextStatus = 'idle' | 'streaming' | 'paused' | 'done';

export type IxStreamingToken = {
  readonly word: string;
  readonly gap: string;
};

export type IxStreamingTextOptions<M> = {
  /** Tells two `IxStreamingText` instances in one view apart. */
  readonly key: string;
  readonly text: string;
  readonly tokensPerSecond?: number | undefined;
  readonly autoStart?: boolean | undefined;
  readonly showSkip?: boolean | undefined;
  readonly label?: string | undefined;
  readonly reducedMotion?: boolean | undefined;
  readonly onDone?: (() => M | undefined) | undefined;
  readonly className?: string | undefined;
};
