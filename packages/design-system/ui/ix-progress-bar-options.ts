export type IxProgressBarOptions = {
  /** Current value, or `null` for an indeterminate bar. */
  readonly value: number | null;
  readonly max?: number | undefined;
  readonly label?: string | undefined;
  readonly pendingLabel?: string | undefined;
  readonly completeLabel?: string | undefined;
  readonly className?: string | undefined;
  /** Tells two bars in one view apart (the id of the label). */
  readonly key?: string | undefined;
};
