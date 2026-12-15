import { fillLabel } from '@repo/design-system/ui/labels';

export type RecordStrength = 'strong' | 'weak' | 'veryweak' | 'none';

export type RecordRow = {
  readonly id: string;
  readonly name: string;
  readonly tags: ReadonlyArray<string>;
  /** When you last heard from them, already worded, such as "9 days ago". */
  readonly last: string;
  readonly strength: RecordStrength;
  readonly website?: string;
};

/** The table's generic words, in English by default. `{count}` and `{name}` are filled in. */
export type RecordsTableLabels = {
  readonly search: string;
  readonly filterBy: string;
  readonly allStrengths: string;
  readonly strong: string;
  readonly weak: string;
  readonly veryweak: string;
  readonly none: string;
  readonly company: string;
  readonly categories: string;
  readonly lastInteraction: string;
  readonly strength: string;
  readonly links: string;
  readonly noLink: string;
  readonly actions: string;
  readonly selectRow: string;
  readonly empty: string;
  /** The row count, such as "4 companies". */
  readonly count: string;
  /** The row count when it is one, such as "1 company". */
  readonly countOne: string;
  readonly retry: string;
  readonly error: string;
  readonly loading: string;
};

export const recordsTableLabels: RecordsTableLabels = {
  search: 'Search {many}',
  filterBy: 'Filter by strength',
  allStrengths: 'All strengths',
  strong: 'Very strong',
  weak: 'Weak',
  veryweak: 'Very weak',
  none: 'No communication',
  company: 'Company',
  categories: 'Categories',
  lastInteraction: 'Last interaction',
  strength: 'Connection strength',
  links: 'Links',
  noLink: '—',
  actions: 'Actions ({count})',
  selectRow: 'Select {name}',
  empty: 'No matching {many}.',
  count: '{count} {many}',
  countOne: '{count} {one}',
  retry: 'Retry',
  error: 'This list could not load. Check your connection.',
  loading: 'Loading {many}',
};

/** What one row is and what several are, such as `{ one: 'company', many: 'companies' }`. */
export type RecordsTableNoun = { readonly one: string; readonly many: string };

/** A CRM-style grid of companies: search, a strength filter, selectable rows and a count. The caller owns all of it. */
export type RecordsTableOptions<M = never> = {
  /** The table's accessible name, such as "Companies". */
  readonly label: string;
  /** The caller's word for a row, which the search, count, empty and loading words use. */
  readonly noun: RecordsTableNoun;
  readonly records: ReadonlyArray<RecordRow>;
  readonly search?: string;
  /** A strength, or `'all'`. */
  readonly filter?: RecordStrength | 'all';
  readonly selected?: ReadonlyArray<string>;
  readonly onSearch?: (value: string) => M;
  readonly onFilter?: (value: RecordStrength | 'all') => M;
  readonly onSelect?: (id: string, selected: boolean) => M;
  /** The Actions button acts on the selected rows. Left out, no button. */
  readonly onBulkAction?: () => M;
  /** `loading` draws skeleton rows; `error` shows `errorMessage` and Retry. */
  readonly status?: 'ready' | 'loading' | 'error';
  readonly errorMessage?: string;
  readonly onRetry?: () => M;
  readonly labels?: Partial<RecordsTableLabels>;
  readonly className?: string;
};

/** The table's words with the caller's noun in every `{one}` and `{many}` slot. */
export function recordsTableWords(options: Pick<RecordsTableOptions, 'labels' | 'noun'>) {
  const labels: RecordsTableLabels = { ...recordsTableLabels, ...options.labels };
  const fill = (text: string) =>
    fillLabel(text, { one: options.noun.one, many: options.noun.many });
  return {
    ...labels,
    search: fill(labels.search),
    empty: fill(labels.empty),
    count: fill(labels.count),
    countOne: fill(labels.countOne),
    loading: fill(labels.loading),
    error: fill(labels.error),
  };
}
