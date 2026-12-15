import type { View } from 'effect/ui';

export type DataTableCell = string | number | boolean | null | undefined;

export type DataTableColumn<T, Content = View.Input<never>> = {
  readonly key: keyof T & string;
  readonly header: string;
  readonly sortable?: boolean | undefined;
  readonly render?: ((value: T[keyof T], row: T) => Content) | undefined;
  readonly className?: string | undefined;
  /** `end` right-aligns the header and the cells, as for numbers. */
  readonly align?: 'start' | 'end' | undefined;
  /** Sets the cells in the medium weight, as for a row's name. */
  readonly emphasis?: boolean | undefined;
};

/** The table's generic words, in English by default. `{row}`, `{query}`, `{start}`, `{end}`, `{total}` and `{count}` are filled in. */
export type DataTableLabels = {
  readonly search: string;
  readonly searchPlaceholder: string;
  readonly clearSearch: string;
  /** The checkbox column's header. */
  readonly select: string;
  readonly selectRow: string;
  readonly selected: string;
  readonly noMatches: string;
  readonly empty: string;
  readonly range: string;
  readonly previous: string;
  readonly next: string;
  readonly previousPage: string;
  readonly nextPage: string;
  readonly retry: string;
  readonly error: string;
  readonly loading: string;
};

export const dataTableLabels: DataTableLabels = {
  search: 'Search rows',
  searchPlaceholder: 'Search rows…',
  clearSearch: 'Clear search',
  select: 'Select',
  selectRow: 'Select {row}',
  selected: '{count} selected',
  noMatches: 'No rows match “{query}”.',
  empty: 'No data available',
  range: '{start}–{end} of {total}',
  previous: 'Previous',
  next: 'Next',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  retry: 'Retry',
  error: 'The rows could not load. Check your connection.',
  loading: 'Loading rows',
};

export type DataTableSort = { readonly key: string; readonly direction: 'asc' | 'desc' | null };

export type DataTableOptions<
  M,
  T extends globalThis.Record<string, DataTableCell>,
  Content = View.Input<M>,
> = {
  readonly key?: string | undefined;
  /** The table's accessible name, such as "Residents". */
  readonly label: string;
  readonly data: ReadonlyArray<T>;
  readonly columns: ReadonlyArray<DataTableColumn<T, Content>>;
  /** A row's stable id. Left out, the first column's value. */
  readonly rowKey?: ((row: T) => string) | undefined;
  readonly pageSize?: number | undefined;
  readonly searchable?: boolean | undefined;
  readonly selectable?: boolean | undefined;
  /** `loading` draws skeleton rows; `error` shows `errorMessage` and Retry. */
  readonly status?: 'ready' | 'loading' | 'error' | undefined;
  readonly errorMessage?: string | undefined;
  readonly onRetry?: (() => M | undefined) | undefined;
  /** The checked rows changed: their ids. */
  readonly onSelectionChange?: ((keys: ReadonlyArray<string>) => M | undefined) | undefined;
  readonly onSortChange?: ((sort: DataTableSort) => M | undefined) | undefined;
  readonly onPageChange?: ((page: number) => M | undefined) | undefined;
  readonly onSearchChange?: ((query: string) => M | undefined) | undefined;
  readonly labels?: Partial<DataTableLabels> | undefined;
  readonly className?: string | undefined;
};
