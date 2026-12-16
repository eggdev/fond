export type StepStatus = 'complete' | 'active' | 'pending';

export type ThinkingStepsOptions = {
  readonly key?: string | undefined;
  readonly className?: string | undefined;
};

export type ThinkingStepOptions<Content = unknown> = {
  /** Tells two steps in one view apart. Left out, the title is the key. */
  readonly key?: string | undefined;
  readonly status?: StepStatus | undefined;
  readonly title: string;
  /** Shown under the title once the step is no longer pending. */
  readonly description?: Content | undefined;
  /** When false, hides the vertical connector below this step. */
  readonly showConnector?: boolean | undefined;
  readonly className?: string | undefined;
};

export type ThinkingStepSourcesOptions<Content = unknown> = {
  readonly className?: string | undefined;
  readonly children: ReadonlyArray<Content>;
};
