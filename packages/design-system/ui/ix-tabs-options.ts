export type IxTabItem = {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean | undefined;
};

export type IxTabsActivation = 'automatic' | 'manual';

export type IxTabsOptions<M, C> = {
  /** Tells two tab groups in one view apart. */
  readonly key?: string | undefined;
  readonly items: ReadonlyArray<IxTabItem>;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onValueChange?: ((value: string) => M | undefined) | undefined;
  readonly label?: string | undefined;
  readonly activation?: IxTabsActivation | undefined;
  readonly renderPanel?: ((value: string) => C) | undefined;
  readonly className?: string | undefined;
  readonly panelClassName?: string | undefined;
};
