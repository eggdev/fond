export type TaskListOptions = {
  /** Tells two lists in one view apart. */
  readonly key?: string | undefined;
  /** The tasks to work through. Left out, the list shows the source's five. */
  readonly tasks?: ReadonlyArray<string> | undefined;
  /** Wait before the first task starts. Left out, 700 ms. */
  readonly startDelayMs?: number | undefined;
  /** How long each task stays in progress. Left out, 2250 ms. */
  readonly stepMs?: number | undefined;
  readonly className?: string | undefined;
};
