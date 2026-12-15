export type IxReorderListOptions<M, T, Content = unknown> = {
  readonly key: string;
  readonly items: ReadonlyArray<T>;
  readonly getId: (item: T) => string;
  readonly getLabel: (item: T) => string;
  readonly children: (item: T) => Content;
  readonly onReorder: (next: ReadonlyArray<T>) => M | undefined;
  readonly onCommit?: ((next: ReadonlyArray<T>) => M | undefined) | undefined;
  readonly label: string;
  readonly disabled?: boolean | undefined;
  readonly className?: string | undefined;
};
