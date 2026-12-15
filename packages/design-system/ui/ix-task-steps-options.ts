export type IxTaskStep = {
  readonly id: string;
  readonly label: string;
  readonly meta?: string | undefined;
};

export type IxTaskStepStatus = 'pending' | 'active' | 'done' | 'error';

export type IxTaskStepsOptions<M = never> = {
  readonly steps: ReadonlyArray<IxTaskStep>;
  readonly current: number;
  readonly failed?: boolean | undefined;
  readonly label?: string | undefined;
  /** Optional handler to make each step row an interactive completion toggle. */
  readonly onToggleStep?: ((id: string, index: number) => M | undefined) | undefined;
  readonly className?: string | undefined;
  /** Tells two lists in one view apart. */
  readonly key?: string | undefined;
};
