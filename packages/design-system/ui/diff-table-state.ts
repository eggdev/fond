import { diffTableLabels } from '@repo/design-system/ui/diff-table-options';
import type { DiffTableOptions } from '@repo/design-system/ui/diff-table-options';
import { Schema } from 'effect';
import { Component, UiSchema } from 'effect/ui';

export const diffTableMessage = UiSchema.TaggedEnum({
  ToggledFilter: {},
  /** A row was clicked or activated with Enter or Space: it toggles its selection. */
  Selected: { id: Schema.String },
});

const diffTableEvents = UiSchema.TaggedEnum({
  SelectionChanged: { id: Schema.UndefinedOr(Schema.String) },
});

const Change = Schema.Literals(['added', 'removed', 'unchanged']);

export const diffTableSpec = {
  name: 'DesignSystemDiffTable',
  props: Schema.Struct({
    title: Schema.String,
    columns: Schema.Array(Schema.Struct({ id: Schema.String, label: Schema.String })),
    rows: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        cells: Schema.Record(Schema.String, Schema.String),
        change: Change,
      }),
    ),
    defaultChangedOnly: Schema.Boolean,
    labels: Schema.Struct({
      changedOnly: Schema.String,
      added: Schema.String,
      removed: Schema.String,
      empty: Schema.String,
    }),
    className: Schema.String,
  }),
  model: Schema.Struct({
    changedOnly: Schema.Boolean,
    selected: Schema.UndefinedOr(Schema.String),
  }),
  message: diffTableMessage,
  events: diffTableEvents,
} as const;

type Model = typeof diffTableSpec.model.Type;
type Props = typeof diffTableSpec.props.Type;
type Update = Component.Update<
  Model,
  typeof diffTableMessage.Type,
  typeof diffTableEvents.Type,
  Props
>;

export const diffTableState = {
  init: Component.define(diffTableSpec).init(($): Model => ({
    changedOnly: $.props.defaultChangedOnly,
    selected: undefined,
  })),
  update: {
    ToggledFilter: ($: Update) => $.evolve({ changedOnly: !$.model.changedOnly }),
    Selected: ($: Update, { id }: { readonly id: string }) => {
      const selected = $.model.selected === id ? undefined : id;
      return $.evolve({ selected }).emit(diffTableEvents.SelectionChanged({ id: selected }));
    },
  },
};

/** The rows on show: every row, or only the changed ones. */
export const diffTableRows = (props: Props, model: Model) =>
  model.changedOnly ? props.rows.filter((row) => row.change !== 'unchanged') : props.rows;

/** The words a screen reader hears before a changed row, so color is not the only signal. */
export const changeWord = (labels: Props['labels'], change: Props['rows'][number]['change']) => {
  if (change === 'added') {
    return labels.added;
  }
  return change === 'removed' ? labels.removed : '';
};

/** What the options hand the component as props. */
export const diffTableProps = <M>(options: DiffTableOptions<M>): Props => ({
  title: options.title,
  columns: options.columns.map((c) => ({ id: c.id, label: c.label })),
  rows: options.rows.map((r) => ({ id: r.id, cells: { ...r.cells }, change: r.change })),
  defaultChangedOnly: options.defaultChangedOnly === true,
  labels: { ...diffTableLabels, ...options.labels },
  className: options.className ?? '',
});
