export type IxDropdownItem = {
  readonly value: string;
  readonly label: string;
  readonly hint?: string | undefined;
  readonly disabled?: boolean | undefined;
};

export type IxDropdownOptions<M> = {
  /** Tells two dropdowns in one view apart. */
  readonly key?: string | undefined;
  readonly items: ReadonlyArray<IxDropdownItem>;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => M | undefined) | undefined;
  readonly label?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly disabled?: boolean | undefined;
  readonly emptyLabel?: string | undefined;
  readonly className?: string | undefined;
};
