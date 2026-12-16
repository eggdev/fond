export type ThinkingTraceVariant = 'Steps' | 'Reasoning' | 'Search' | 'Coding';

export type TraceRow = {
  readonly primary: string;
  readonly secondary?: string | undefined;
  /** Sets the secondary text in the mono face: a file or a command. */
  readonly mono?: boolean | undefined;
  /** Lines added, shown as a green `+n`. */
  readonly add?: number | undefined;
  /** Lines removed, shown as a red `-n`. */
  readonly del?: number | undefined;
  readonly href?: string | undefined;
};

export type TraceVariant = {
  /** The label while the trace runs. */
  readonly active: string;
  /** The label once it has settled. */
  readonly done: string;
  readonly rows: ReadonlyArray<TraceRow>;
  /** A search query, shown above the rows. */
  readonly query?: string | undefined;
};

export type ThinkingTraceOptions = {
  /** Tells two traces in one view apart. */
  readonly key?: string | undefined;
  readonly variant?: ThinkingTraceVariant | undefined;
  /** Replaces the built-in rows of the variant. */
  readonly data?: TraceVariant | undefined;
  /** Left out, the trace plays from the first stage. `false` holds it at `stage`. */
  readonly autoplay?: boolean | undefined;
  /** The stage the trace starts at, 0 to 4. Left out, 0. */
  readonly stage?: number | undefined;
  readonly className?: string | undefined;
};

export type ThinkingTraceItemOptions<Content = unknown> = {
  readonly title: string;
  readonly className?: string | undefined;
  /** Trailing text. */
  readonly children?: Content | undefined;
};
