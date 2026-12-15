import { filterTableLabels } from '@repo/design-system/ui/filter-table-options';
import type {
  FilterTableLabels,
  FilterTableOptions,
} from '@repo/design-system/ui/filter-table-options';
import { fillLabel } from '@repo/design-system/ui/labels';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const FilterTableMessage = UiSchema.TaggedEnum({
  ChoseFilter: { key: Schema.String },
  Searched: { query: Schema.String },
  Retried: {},
});

const filterTableEvents = UiSchema.TaggedEnum({
  FilterChanged: { filter: Schema.String },
  SearchChanged: { query: Schema.String },
  RetryPressed: {},
});

export const filterTableSpec = {
  name: 'FilterTable',
  props: Schema.Struct({
    label: Schema.String,
    columns: Schema.Array(
      Schema.Struct({ id: Schema.String, label: Schema.String, grow: Schema.Number }),
    ),
    rows: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        cells: Schema.Record(Schema.String, Schema.String),
        status: Schema.String,
      }),
    ),
    statuses: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        label: Schema.String,
        tone: Schema.Literals(['neutral', 'info', 'success', 'warning']),
      }),
    ),
    defaultFilter: Schema.String,
    status: Schema.Literals(['ready', 'loading', 'error']),
    errorMessage: Schema.String,
    canRetry: Schema.Boolean,
    labels: Schema.Struct({
      search: Schema.String,
      searchPlaceholder: Schema.String,
      all: Schema.String,
      filterBy: Schema.String,
      statusColumn: Schema.String,
      empty: Schema.String,
      noneWithStatus: Schema.String,
      noMatches: Schema.String,
      retry: Schema.String,
      error: Schema.String,
      loading: Schema.String,
    }),
    className: Schema.optional(Schema.String),
  }),
  model: Schema.Struct({ filter: Schema.String, query: Schema.String }),
  message: FilterTableMessage,
  events: filterTableEvents,
} as const;

type Model = typeof filterTableSpec.model.Type;
type Props = typeof filterTableSpec.props.Type;
type Update = Component.Update<
  Model,
  typeof FilterTableMessage.Type,
  typeof filterTableEvents.Type,
  Props
>;
export type FilterTableRowProps = Props['rows'][number];

export const filterTableState = {
  init: Component.define(filterTableSpec).init(($): Model => ({
    filter: $.props.defaultFilter,
    query: '',
  })),
  update: {
    ChoseFilter: ($: Update, { key }: { readonly key: string }) =>
      key === $.model.filter
        ? $.model
        : $.evolve({ filter: key }).emit(filterTableEvents.FilterChanged({ filter: key })),
    Searched: ($: Update, { query }: { readonly query: string }) =>
      $.evolve({ query }).emit(filterTableEvents.SearchChanged({ query })),
    Retried: ($: Update) => $.emit(filterTableEvents.RetryPressed()),
  },
};

/** The filter chips: All, then each status with its count. */
export function filterTableChips(props: Props) {
  return [
    { key: 'all', label: props.labels.all, tone: undefined, count: props.rows.length },
    ...props.statuses.map((s) => ({
      key: s.id,
      label: s.label,
      tone: s.tone,
      count: props.rows.filter((row) => row.status === s.id).length,
    })),
  ];
}

/** The rows that pass the filter and the search, which reads every cell and the status. */
export function filterTableVisibleRows(props: Props, model: Model) {
  const needle = model.query.trim().toLocaleLowerCase();
  const statusLabel = (id: string) => props.statuses.find((s) => s.id === id)?.label ?? id;
  return props.rows.filter(
    (row) =>
      (model.filter === 'all' || row.status === model.filter) &&
      (!needle ||
        [...Object.values(row.cells), statusLabel(row.status)]
          .join(' ')
          .toLocaleLowerCase()
          .includes(needle)),
  );
}

/** What the body says when no row shows: nothing yet, nothing with the chosen status, or nothing for the search. */
export const filterTableEmptyText = (
  props: Props,
  labels: FilterTableLabels,
  query: string,
): string => {
  if (query !== '') {
    return fillLabel(labels.noMatches, { query });
  }
  return props.rows.length === 0 ? labels.empty : labels.noneWithStatus;
};

export const filterTableStatusOf = (props: Props, id: string) =>
  props.statuses.find((s) => s.id === id) ?? { id, label: id, tone: 'neutral' as const };

export function filterTableBindings<M>(options: FilterTableOptions<M>) {
  return {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      label: options.label,
      columns: options.columns.map((c) => ({ id: c.id, label: c.label, grow: c.grow ?? 1 })),
      rows: options.rows.map((r) => ({ id: r.id, cells: { ...r.cells }, status: r.status })),
      statuses: options.statuses.map((s) => ({
        id: s.id,
        label: s.label,
        tone: s.tone ?? 'neutral',
      })),
      defaultFilter: options.defaultFilter ?? 'all',
      status: options.status ?? 'ready',
      errorMessage: options.errorMessage ?? '',
      canRetry: options.onRetry !== undefined,
      labels: { ...filterTableLabels, ...options.labels },
      className: options.className,
    },
    onEmit: {
      FilterChanged: ({ filter }: { filter: string }) => options.onFilterChange?.(filter),
      SearchChanged: ({ query }: { query: string }) => options.onSearchChange?.(query),
      RetryPressed: () => options.onRetry?.(),
    },
  };
}
