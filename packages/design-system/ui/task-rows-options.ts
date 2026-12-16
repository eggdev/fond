export type TaskRowsOptions = {
  /** Tells two in one view apart. */
  readonly key?: string | undefined;
  /** "Capsules" (default) floats the rows; "List" joins them into one card. */
  readonly variant?: 'Capsules' | 'List' | undefined;
  /** Replaces every wait between ticks, in ms. Left out, the source's schedule runs. */
  readonly tickMs?: number | undefined;
  readonly className?: string | undefined;
};

export type TaskRowStatus = 'pending' | 'running' | 'completed' | 'failed';

export type TaskRowOptions<Content> = {
  readonly title: string;
  readonly index?: number | undefined;
  readonly meta?: string | undefined;
  readonly status?: TaskRowStatus | undefined;
  /** Sub rows under the title. */
  readonly children?: Content | undefined;
  readonly className?: string | undefined;
};

export type TaskSubRowOptions = {
  readonly title: string;
  readonly meta?: string | undefined;
  readonly className?: string | undefined;
};
