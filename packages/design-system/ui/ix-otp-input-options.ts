export type IxOtpMode = 'numeric' | 'alphanumeric';

export type IxOtpStatus = 'idle' | 'error' | 'success';

export type IxOtpInputOptions<M> = {
  /** Tells two instances in one view apart. */
  readonly key?: string | undefined;
  readonly length?: number | undefined;
  readonly mode?: IxOtpMode | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => M | undefined) | undefined;
  readonly onComplete?: ((value: string) => M | undefined) | undefined;
  readonly status?: IxOtpStatus | undefined;
  readonly errorMessage?: string | undefined;
  readonly successMessage?: string | undefined;
  readonly hint?: string | undefined;
  readonly label?: string | undefined;
  readonly groupEvery?: number | undefined;
  readonly disabled?: boolean | undefined;
  readonly autoFocus?: boolean | undefined;
  readonly focusOnError?: boolean | undefined;
  /** Imperative clear trigger: a new number clears the cells and focuses the first. */
  readonly clearToken?: number | undefined;
  /** Imperative focus trigger: a new number focuses the first cell. */
  readonly focusToken?: number | undefined;
  /** Stretch the cells to the width of the container instead of fixed 40px cells. */
  readonly fill?: boolean | undefined;
  readonly className?: string | undefined;
};
