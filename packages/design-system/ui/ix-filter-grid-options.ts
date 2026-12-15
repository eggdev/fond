export type IxFilterDefinition<T> = {
  readonly id: string;
  readonly label: string;
  readonly match: (item: T) => boolean;
};

export type IxFilterGridOptions<M, T, C> = {
  /** Tells two filter grids in one view apart. */
  readonly key?: string | undefined;
  readonly items: ReadonlyArray<T>;
  readonly filters: ReadonlyArray<IxFilterDefinition<T>>;
  readonly getKey: (item: T) => string;
  readonly renderItem: (item: T) => C;
  readonly label: string;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onValueChange?: ((id: string) => M | undefined) | undefined;
  readonly columns?: number | undefined;
  readonly rowHeight?: number | undefined;
  readonly maxRows?: number | undefined;
  readonly gap?: number | undefined;
  readonly emptyLabel?: string | undefined;
  readonly className?: string | undefined;
};
