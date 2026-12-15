export type IxExpandingSearchAlign = 'left' | 'right';

export type IxExpandingSearchOptions<M> = {
  readonly key?: string | undefined;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => M | undefined) | undefined;
  readonly onSearch?: ((value: string) => M | undefined) | undefined;
  readonly onSubmit?: ((value: string) => M | undefined) | undefined;
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined;
  readonly debounce?: number | undefined;
  readonly collapseOnBlur?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly label?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly resultCount?: number | undefined;
  readonly align?: IxExpandingSearchAlign | undefined;
  readonly className?: string | undefined;
};
