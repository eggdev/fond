import { dataGridLabels } from '@repo/design-system/ui/data-grid-options';
import type {
  DataGridColumn,
  DataGridOptions,
  DataGridValue,
} from '@repo/design-system/ui/data-grid-options';
import { fillLabel } from '@repo/design-system/ui/labels';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide';

const columnSchema = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  width: Schema.Number,
  sortable: Schema.Boolean,
  kind: Schema.String,
  secondary: Schema.String,
});

export const dataGridMessage = UiSchema.TaggedEnum({
  Sorted: { column: Schema.String },
  WentTo: { page: Schema.Number },
  ResizedPage: { size: Schema.Number },
  Retried: {},
});

const dataGridEvents = UiSchema.TaggedEnum({
  SortChanged: { column: Schema.String, direction: Schema.String },
  PageChanged: { page: Schema.Number, size: Schema.Number },
  RetryPressed: {},
});

export const dataGridSpec = {
  name: 'DesignSystemDataGrid',
  props: Schema.Struct({
    columns: Schema.Array(columnSchema),
    rows: Schema.Array(Schema.Record(Schema.String, Schema.Union([Schema.String, Schema.Number]))),
    pageSizes: Schema.Array(Schema.Number),
    defaultPageSize: Schema.Number,
    defaultSortColumn: Schema.String,
    defaultSortDirection: Schema.String,
    label: Schema.String,
    locale: Schema.UndefinedOr(Schema.String),
    currency: Schema.String,
    status: Schema.Literals(['ready', 'loading', 'error']),
    errorMessage: Schema.String,
    canRetry: Schema.Boolean,
    labels: Schema.Struct({
      empty: Schema.String,
      rowsPerPage: Schema.String,
      previousPage: Schema.String,
      nextPage: Schema.String,
      goToPage: Schema.String,
      range: Schema.String,
      retry: Schema.String,
      error: Schema.String,
      loading: Schema.String,
    }),
    className: Schema.String,
  }),
  model: Schema.Struct({
    sortColumn: Schema.String,
    /** `asc`, `desc` or empty. */
    sortDirection: Schema.String,
    page: Schema.Number,
    size: Schema.Number,
  }),
  message: dataGridMessage,
  events: dataGridEvents,
} as const;

type Model = typeof dataGridSpec.model.Type;
type Props = typeof dataGridSpec.props.Type;
type Msg = typeof dataGridMessage.Type;
type Update = Component.Update<Model, Msg, typeof dataGridEvents.Type, Props>;
export type DataGridColumnProps = Props['columns'][number];
export type DataGridRowProps = Props['rows'][number];

const nextDirection = (current: string) => {
  if (current === 'asc') {
    return 'desc';
  }
  return current === 'desc' ? '' : 'asc';
};

const pageCount = (rows: number, size: number) => Math.max(1, Math.ceil(rows / size));

export const dataGridState = {
  init: Component.define(dataGridSpec).init(($): Model => ({
    sortColumn: $.props.defaultSortColumn,
    sortDirection: $.props.defaultSortColumn === '' ? '' : $.props.defaultSortDirection,
    page: 0,
    size: $.props.defaultPageSize,
  })),
  update: ($: Update, message: Msg) => {
    if (message._tag === 'Retried') {
      return $.emit(dataGridEvents.RetryPressed());
    }
    if (message._tag === 'Sorted') {
      // Ascending, then descending, then off.
      const direction = nextDirection(
        $.model.sortColumn === message.column ? $.model.sortDirection : '',
      );
      const column = direction === '' ? '' : message.column;
      return $.evolve({ sortColumn: column, sortDirection: direction, page: 0 }).emit(
        dataGridEvents.SortChanged({ column, direction }),
      );
    }
    if (message._tag === 'WentTo') {
      const next = Math.max(
        0,
        Math.min(pageCount($.props.rows.length, $.model.size) - 1, message.page),
      );
      return next === $.model.page
        ? $.model
        : $.evolve({ page: next }).emit(
            dataGridEvents.PageChanged({ page: next, size: $.model.size }),
          );
    }
    return $.evolve({ size: message.size, page: 0 }).emit(
      dataGridEvents.PageChanged({ page: 0, size: message.size }),
    );
  },
};

/** What the source's `DataGrid(h, options)` hands the component as props. */
export const dataGridProps = <M>(options: DataGridOptions<M>): Props => ({
  columns: options.columns.map((c) => ({
    id: c.id,
    label: c.label,
    width: c.width ?? 0,
    sortable: c.sortable === true,
    kind: c.kind ?? 'text',
    secondary: c.secondary ?? '',
  })),
  rows: options.rows.map((r) => ({ ...r, id: String(r.id) })),
  pageSizes: [...(options.pageSizes ?? [5, 10, 25, 50, 100])],
  defaultPageSize: options.defaultPageSize ?? options.pageSizes?.[0] ?? 5,
  defaultSortColumn: options.defaultSort?.column ?? '',
  defaultSortDirection: options.defaultSort?.direction ?? 'asc',
  label: options.label,
  locale: options.locale,
  currency: options.currency ?? 'USD',
  status: options.status ?? 'ready',
  errorMessage: options.errorMessage ?? '',
  canRetry: options.onRetry !== undefined,
  labels: { ...dataGridLabels, ...options.labels },
  className: options.className ?? '',
});

/** The options' callbacks, bound to the component's events. */
export const dataGridEmit = <M>(options: DataGridOptions<M>) => ({
  SortChanged: ({ column, direction }: { column: string; direction: string }) =>
    options.onSortChange?.({
      column,
      direction: direction === 'desc' || direction === 'asc' ? direction : '',
    }),
  PageChanged: (change: { page: number; size: number }) => options.onPageChange?.(change),
  RetryPressed: () => options.onRetry?.(),
});

const compare = (a: DataGridValue | undefined, b: DataGridValue | undefined): number =>
  typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a ?? '').localeCompare(String(b ?? ''), undefined, {
        numeric: true,
        sensitivity: 'base',
      });

/** The page a model shows: the sorted rows of the current page and the footer's range text. */
export function dataGridPage(props: Props, model: Model) {
  const sorted =
    model.sortColumn === ''
      ? props.rows
      : props.rows.toSorted((a, b) => {
          const result = compare(a[model.sortColumn], b[model.sortColumn]);
          return model.sortDirection === 'desc' ? -result : result;
        });
  const pages = pageCount(props.rows.length, model.size);
  const page = Math.min(model.page, pages - 1);
  const from = page * model.size;
  const range = fillLabel(props.labels.range, {
    start: props.rows.length === 0 ? 0 : from + 1,
    end: Math.min(props.rows.length, from + model.size),
    total: props.rows.length,
  });
  return { visible: sorted.slice(from, from + model.size), pages, page, range };
}

/** The page numbers to show: all of them up to five, else a window around the current page. */
export function dataGridWindow(page: number, pages: number): ReadonlyArray<number> {
  const count = Math.min(5, pages);
  const start = Math.max(0, Math.min(pages - count, page - Math.floor(count / 2)));
  return globalThis.Array.from({ length: count }, (_, i) => start + i);
}

/** A cell's text: a currency or number column prints in the locale, the others print the value. */
export function dataGridText(
  column: DataGridColumnProps | DataGridColumn,
  value: DataGridValue | undefined,
  format?: { readonly locale: string | undefined; readonly currency: string },
) {
  if (typeof value !== 'number') {
    return String(value ?? '');
  }
  if (column.kind === 'currency') {
    return new Intl.NumberFormat(format?.locale, {
      style: 'currency',
      currency: format?.currency ?? 'USD',
    }).format(value);
  }
  return column.kind === 'number'
    ? new Intl.NumberFormat(format?.locale).format(value)
    : String(value);
}

/** `ascending`, `descending` or `none` for a sortable column header. */
export function dataGridAriaSort(column: string, model: Model) {
  if (model.sortColumn !== column) {
    return 'none';
  }
  return model.sortDirection === 'desc' ? 'descending' : 'ascending';
}

/** The glyph on a sortable header: both arrows when idle, else the direction. */
export const dataGridSortIcon = {
  none: ChevronsUpDown,
  ascending: ArrowUp,
  descending: ArrowDown,
} as const;
