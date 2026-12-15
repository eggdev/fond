import type {
  IxSortableColumn,
  IxSortState,
} from '@repo/design-system/ui/ix-sortable-table-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixSortSchema = Schema.Struct({
  columnId: Schema.String,
  direction: Schema.Literals(['asc', 'desc']),
});

export const ixSortableMessage = UiSchema.TaggedEnum({
  Toggled: { columnId: Schema.String },
  MarkToggled: { id: Schema.String },
});

export const ixSortableEvents = UiSchema.TaggedEnum({
  SortChanged: { sort: Schema.NullOr(ixSortSchema) },
  MarkChanged: { id: Schema.NullOr(Schema.String) },
});

export const ixSortableSpec = {
  name: 'IxSortableTable',
  props: Schema.Struct({
    sort: Schema.optional(Schema.NullOr(ixSortSchema)),
    defaultSort: Schema.optional(Schema.NullOr(ixSortSchema)),
    restoreOriginal: Schema.Boolean,
  }),
  model: Schema.Struct({
    internal: Schema.NullOr(ixSortSchema),
    marked: Schema.NullOr(Schema.String),
    touched: Schema.Boolean,
  }),
  message: ixSortableMessage,
  events: ixSortableEvents,
} as const;

export type IxSortableProps = typeof ixSortableSpec.props.Type;
export type IxSortableModel = typeof ixSortableSpec.model.Type;

export type IxOrderedRow<T> = {
  readonly id: string;
  readonly row: T;
  readonly index: number;
};

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function currentIxSort(props: IxSortableProps, model: IxSortableModel): IxSortState | null {
  return props.sort === undefined ? model.internal : props.sort;
}

export function nextIxSort(
  current: IxSortState | null,
  columnId: string,
  restoreOriginal: boolean,
): IxSortState | null {
  if (!current || current.columnId !== columnId) {
    return { columnId, direction: 'asc' };
  }
  if (current.direction === 'asc') {
    return { columnId, direction: 'desc' };
  }
  return restoreOriginal ? null : { columnId, direction: 'asc' };
}

export function ariaSortState(
  current: IxSortState | null,
  columnId: string,
): 'ascending' | 'descending' | 'none' {
  if (current?.columnId !== columnId) {
    return 'none';
  }
  return current.direction === 'asc' ? 'ascending' : 'descending';
}

export function orderIxSortableRows<T, C>(
  rows: ReadonlyArray<T>,
  columns: ReadonlyArray<IxSortableColumn<T, C>>,
  getRowId: (row: T) => string,
  current: IxSortState | null,
): IxOrderedRow<T>[] {
  const base = rows.map((row, originalIndex) => ({ id: getRowId(row), row, originalIndex }));
  if (current) {
    const column = columns.find((item) => item.id === current.columnId);
    const dir = current.direction === 'asc' ? 1 : -1;
    base.sort((x, y) => {
      const a = column?.value ? column.value(x.row) : null;
      const b = column?.value ? column.value(y.row) : null;
      const emptyA = a === null || a === undefined || a === '';
      const emptyB = b === null || b === undefined || b === '';
      if (emptyA || emptyB) {
        if (emptyA && emptyB) {
          return x.originalIndex - y.originalIndex;
        }
        return emptyA ? 1 : -1;
      }
      const delta =
        isFiniteNumber(a) && isFiniteNumber(b) ? a - b : collator.compare(String(a), String(b));
      return delta === 0 ? x.originalIndex - y.originalIndex : delta * dir;
    });
  }
  return base.map(({ id, row }, index) => ({ id, row, index }));
}

export function ixSortStatusMessage<T, C>(
  touched: boolean,
  current: IxSortState | null,
  columns: ReadonlyArray<IxSortableColumn<T, C>>,
  rowCount: number,
): string {
  if (!touched) {
    return '';
  }
  const activeHeader = columns.find((column) => column.id === current?.columnId)?.header;
  if (current && activeHeader) {
    return `Sorted by ${activeHeader}, ${current.direction === 'asc' ? 'ascending' : 'descending'}. ${rowCount} rows.`;
  }
  return `Original order restored. ${rowCount} rows.`;
}
