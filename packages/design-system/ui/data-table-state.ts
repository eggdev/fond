import type { DataTableCell } from '@repo/design-system/ui/data-table-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';
import { ChevronDown, ChevronsUpDown, ChevronUp } from 'lucide';

export type DataTableSortDir = 'asc' | 'desc' | null;

export const DataTableMessage = UiSchema.TaggedEnum({
  SortedBy: { key: Schema.String },
  Searched: { query: Schema.String },
  Selected: { key: Schema.String },
  ChangedPage: { page: Schema.Number },
});

const dataTableEvents = UiSchema.TaggedEnum({
  SortChanged: { key: Schema.String, direction: Schema.NullOr(Schema.Literals(['asc', 'desc'])) },
  SearchChanged: { query: Schema.String },
  SelectionChanged: { keys: Schema.Array(Schema.String) },
  PageChanged: { page: Schema.Number },
});

export const dataTableSpec = {
  name: 'DataTable',
  events: dataTableEvents,
  model: Schema.Struct({
    sortKey: Schema.NullOr(Schema.String),
    sortDir: Schema.NullOr(Schema.Literals(['asc', 'desc'])),
    query: Schema.String,
    selected: Schema.Array(Schema.String),
    page: Schema.Number,
  }),
  message: DataTableMessage,
} as const;

export type DataTableModel = typeof dataTableSpec.model.Type;

type Update = Component.Update<
  DataTableModel,
  typeof DataTableMessage.Type,
  typeof dataTableEvents.Type,
  globalThis.Record<never, never>
>;

export const dataTableState = {
  init: (): DataTableModel => ({
    sortKey: null,
    sortDir: null,
    query: '',
    selected: [],
    page: 0,
  }),
  update: {
    // Click once for ascending, again for descending, a third time to clear.
    SortedBy: ($: Update, { key }: { readonly key: string }) => {
      const sorted = (sortKey: string | null, sortDir: 'asc' | 'desc' | null) =>
        $.evolve({ sortKey, sortDir }).emit(
          dataTableEvents.SortChanged({ key, direction: sortDir }),
        );
      if ($.model.sortKey !== key) {
        return sorted(key, 'asc');
      }
      if ($.model.sortDir === 'asc') {
        return sorted(key, 'desc');
      }
      return $.model.sortDir === 'desc' ? sorted(null, null) : sorted(key, 'asc');
    },
    Searched: ($: Update, { query }: { readonly query: string }) => {
      // A search starts again from the first page, and a caller that tracks the page hears it.
      const searched = $.evolve({ query, page: 0 }).emit(dataTableEvents.SearchChanged({ query }));
      return $.model.page === 0
        ? searched
        : searched.emit(dataTableEvents.PageChanged({ page: 0 }));
    },
    Selected: ($: Update, { key }: { readonly key: string }) => {
      const selected = $.model.selected.includes(key)
        ? $.model.selected.filter((value) => value !== key)
        : [...$.model.selected, key];
      return $.evolve({ selected }).emit(dataTableEvents.SelectionChanged({ keys: selected }));
    },
    ChangedPage: ($: Update, { page }: { readonly page: number }) =>
      page === $.model.page
        ? $.model
        : $.evolve({ page }).emit(dataTableEvents.PageChanged({ page })),
  },
};

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function compareCells(a: unknown, b: unknown) {
  if (typeof a === 'number' && typeof b === 'number') {
    return a - b;
  }
  return collator.compare(String(a ?? ''), String(b ?? ''));
}

/** The glyph on a sortable header: both arrows when idle, else the direction. */
export function dataTableSortIcon(active: boolean, dir: DataTableSortDir) {
  if (!active || !dir) {
    return ChevronsUpDown;
  }
  return dir === 'asc' ? ChevronUp : ChevronDown;
}

export function dataTableAriaSort(active: boolean, dir: DataTableSortDir) {
  if (!active || !dir) {
    return;
  }
  return dir === 'asc' ? 'ascending' : 'descending';
}

export function dataTableRowKey<T extends globalThis.Record<string, DataTableCell>>(
  row: T,
  columns: ReadonlyArray<{ readonly key: keyof T & string }>,
  index: number,
  rowKey?: (row: T) => string,
) {
  if (rowKey !== undefined) {
    return rowKey(row);
  }
  const firstKey = columns[0]?.key;
  if (firstKey === undefined) {
    return String(index);
  }
  return String(row[firstKey] ?? index);
}

export function dataTableRows<T extends globalThis.Record<string, DataTableCell>>(
  data: ReadonlyArray<T>,
  columns: ReadonlyArray<{ readonly key: keyof T & string }>,
  state: Pick<DataTableModel, 'query' | 'sortKey' | 'sortDir' | 'page'>,
  pageSize?: number,
) {
  const query = state.query.trim().toLocaleLowerCase();
  const filtered = query
    ? data.filter((row) =>
        columns.some((col) =>
          String(row[col.key] ?? '')
            .toLocaleLowerCase()
            .includes(query),
        ),
      )
    : data;
  const sortCol = columns.find((col) => col.key === state.sortKey);
  const sorted =
    sortCol && state.sortDir
      ? filtered.toSorted((a, b) => {
          const cmp = compareCells(a[sortCol.key], b[sortCol.key]);
          return state.sortDir === 'asc' ? cmp : -cmp;
        })
      : filtered;
  const size = Math.max(1, pageSize ?? 5);
  const pages = Math.max(1, Math.ceil(sorted.length / size));
  const page = Math.min(Math.max(0, state.page), pages - 1);
  const shown = sorted.slice(page * size, (page + 1) * size);
  const rangeStart = shown.length > 0 ? page * size + 1 : 0;
  const rangeEnd = Math.min((page + 1) * size, sorted.length);
  return { query, sorted, shown, page, pages, rangeStart, rangeEnd, total: sorted.length };
}
