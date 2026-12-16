export type IxWizardDirection = 1 | -1;

export type IxWizardStep<Content = unknown> = {
  readonly id: string;
  readonly label: string;
  readonly content: Content;
};

export type IxWizardStepsOptions<M, Content = unknown> = {
  readonly key?: string | undefined;
  readonly steps: ReadonlyArray<IxWizardStep<Content>>;
  readonly index?: number | undefined;
  readonly defaultIndex?: number | undefined;
  readonly onIndexChange?:
    | ((index: number, direction: IxWizardDirection) => M | undefined)
    | undefined;
  readonly onComplete?: (() => M | undefined) | undefined;
  readonly complete?: boolean | undefined;
  readonly height?: number | undefined;
  readonly backLabel?: string | undefined;
  readonly nextLabel?: string | undefined;
  readonly finishLabel?: string | undefined;
  readonly completeLabel?: string | undefined;
  readonly completeHint?: string | undefined;
  readonly label?: string | undefined;
  readonly className?: string | undefined;
};
