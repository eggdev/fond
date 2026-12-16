export type IxLoadingButtonStatus = 'idle' | 'loading' | 'success' | 'error';

export type IxLoadingButtonOptions<M> = {
  readonly key: string;
  readonly action: () => unknown;
  readonly label: string;
  readonly loadingLabel?: string | undefined;
  readonly successLabel?: string | undefined;
  readonly errorLabel?: string | undefined;
  readonly resetAfter?: number | undefined;
  readonly disabled?: boolean | undefined;
  readonly onSuccess?: (() => M | undefined) | undefined;
  readonly onError?: (() => M | undefined) | undefined;
  readonly className?: string | undefined;
};
