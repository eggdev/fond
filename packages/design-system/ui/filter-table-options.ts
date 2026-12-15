/** A status's color role: the pill and the dot of its filter. */
export type FilterTableTone = 'neutral' | 'info' | 'success' | 'warning';

export type FilterTableStatus = {
  readonly id: string;
  readonly label: string;
  readonly tone?: FilterTableTone | undefined;
};

export type FilterTableColumn = {
  readonly id: string;
  readonly label: string;
  /** How much of the row's width the column takes, against the others. Default 1. */
  readonly grow?: number | undefined;
};

export type FilterTableRow = {
  readonly id: string;
  /** The row's text by column id. */
  readonly cells: Readonly<globalThis.Record<string, string>>;
  /** The id of one of `statuses`. */
  readonly status: string;
};

/** The table's generic words, in English by default. `{query}` is filled in. */
export type FilterTableLabels = {
  readonly search: string;
  readonly searchPlaceholder: string;
  readonly all: string;
  readonly filterBy: string;
  readonly statusColumn: string;
  readonly empty: string;
  /** A status chip is on and none of the rows has that status. */
  readonly noneWithStatus: string;
  readonly noMatches: string;
  readonly retry: string;
  readonly error: string;
  readonly loading: string;
};

export const filterTableLabels: FilterTableLabels = {
  search: 'Search',
  searchPlaceholder: 'Search…',
  all: 'All',
  filterBy: 'Filter by status',
  statusColumn: 'Status',
  empty: 'Nothing here yet',
  noneWithStatus: 'Nothing with this status',
  noMatches: 'Nothing matches “{query}”',
  retry: 'Retry',
  error: 'The list could not load. Check your connection.',
  loading: 'Loading',
};

/** A table of rows with a status, a search box and a filter chip per status with its count. */
export type FilterTableOptions<M> = {
  readonly key?: string | undefined;
  /** The table's accessible name, such as "Tasks". */
  readonly label: string;
  readonly columns: ReadonlyArray<FilterTableColumn>;
  readonly rows: ReadonlyArray<FilterTableRow>;
  readonly statuses: ReadonlyArray<FilterTableStatus>;
  /** A status id, or `'all'`. */
  readonly defaultFilter?: string | undefined;
  readonly onFilterChange?: ((filter: string) => M | undefined) | undefined;
  readonly onSearchChange?: ((query: string) => M | undefined) | undefined;
  /** `loading` draws skeleton rows; `error` shows `errorMessage` and Retry. */
  readonly status?: 'ready' | 'loading' | 'error' | undefined;
  readonly errorMessage?: string | undefined;
  readonly onRetry?: (() => M | undefined) | undefined;
  readonly labels?: Partial<FilterTableLabels> | undefined;
  readonly className?: string | undefined;
};
