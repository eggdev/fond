export type IxSortDirection = 'asc' | 'desc';

export type IxSortState = {
  readonly columnId: string;
  readonly direction: IxSortDirection;
};

export type IxSortableColumn<T, C = unknown> = {
  readonly id: string;
  readonly header: string;
  readonly width?: string | undefined;
  readonly align?: 'start' | 'end' | undefined;
  readonly numeric?: boolean | undefined;
  readonly sortable?: boolean | undefined;
  readonly value?: ((row: T) => string | number | null | undefined) | undefined;
  readonly cell?: ((row: T) => C) | undefined;
};

export type IxSortableTableOptions<M, T, C = unknown> = {
  /** Tells two sortable tables in one view apart. */
  readonly key?: string | undefined;
  readonly rows: ReadonlyArray<T>;
  readonly columns: ReadonlyArray<IxSortableColumn<T, C>>;
  readonly getRowId: (row: T) => string;
  readonly label: string;
  readonly rowHeight?: number | undefined;
  readonly maxHeight?: number | undefined;
  readonly sort?: IxSortState | null | undefined;
  readonly defaultSort?: IxSortState | null | undefined;
  readonly onSortChange?: ((next: IxSortState | null) => M | undefined) | undefined;
  readonly markable?: boolean | undefined;
  readonly onMarkChange?: ((id: string | null) => M | undefined) | undefined;
  readonly getRowLabel?: ((row: T) => string) | undefined;
  readonly className?: string | undefined;
};
