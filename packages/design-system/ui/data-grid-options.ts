export type DataGridValue = string | number;

export type DataGridColumn = {
  readonly id: string;
  readonly label: string;
  /** Column width in px. */
  readonly width?: number | undefined;
  readonly sortable?: boolean | undefined;
  /** How a cell reads: `stack` is a bold line over a muted one from another field. */
  readonly kind?: 'text' | 'stack' | 'number' | 'currency' | undefined;
  /** For `stack`: the field shown in the muted second line. */
  readonly secondary?: string | undefined;
};

export type DataGridRow = { readonly id: string | number } & Readonly<
  globalThis.Record<string, DataGridValue>
>;

export type DataGridSort = {
  readonly column: string;
  readonly direction: 'asc' | 'desc' | '';
};

export type DataGridPage = { readonly page: number; readonly size: number };

/** The grid's generic words, in English by default. `{page}`, `{start}`, `{end}` and `{total}` are filled in. */
export type DataGridLabels = {
  readonly empty: string;
  readonly rowsPerPage: string;
  readonly previousPage: string;
  readonly nextPage: string;
  readonly goToPage: string;
  readonly range: string;
  readonly retry: string;
  readonly error: string;
  readonly loading: string;
};

export const dataGridLabels: DataGridLabels = {
  empty: 'No rows match your view.',
  rowsPerPage: 'Rows per page',
  previousPage: 'Go to previous page',
  nextPage: 'Go to next page',
  goToPage: 'Go to page {page}',
  range: '{start} - {end} of {total}',
  retry: 'Retry',
  error: 'The rows could not load. Check your connection.',
  loading: 'Loading rows',
};

export type DataGridOptions<M> = {
  /** Tells two grids in one view apart; unique across the page. */
  readonly key?: string | undefined;
  readonly columns: ReadonlyArray<DataGridColumn>;
  readonly rows: ReadonlyArray<DataGridRow>;
  /** Choices in the rows-per-page select. Default 5, 10, 25, 50, 100. */
  readonly pageSizes?: ReadonlyArray<number> | undefined;
  readonly defaultPageSize?: number | undefined;
  readonly defaultSort?:
    | { readonly column: string; readonly direction: 'asc' | 'desc' }
    | undefined;
  /** The table's accessible name, such as "Team members". */
  readonly label: string;
  /** A BCP 47 tag for numbers and money, such as `"de-DE"`. Default: the runtime's locale. */
  readonly locale?: string | undefined;
  /** The ISO 4217 code of `currency` columns. Default `"USD"`. */
  readonly currency?: string | undefined;
  /** `loading` draws skeleton rows; `error` shows `errorMessage` and Retry. */
  readonly status?: 'ready' | 'loading' | 'error' | undefined;
  readonly errorMessage?: string | undefined;
  readonly onRetry?: (() => M | undefined) | undefined;
  readonly labels?: Partial<DataGridLabels> | undefined;
  readonly onSortChange?: ((sort: DataGridSort) => M | undefined) | undefined;
  readonly onPageChange?: ((change: DataGridPage) => M | undefined) | undefined;
  readonly className?: string | undefined;
};
