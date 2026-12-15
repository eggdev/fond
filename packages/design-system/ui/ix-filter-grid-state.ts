import type { IxFilterDefinition } from '@repo/design-system/ui/ix-filter-grid-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

export const ixFilterGridMessage = UiSchema.TaggedEnum({
  Chose: { index: Schema.Number },
  PressedKey: { index: Schema.Number, key: Schema.String },
});

export const ixFilterGridEvents = UiSchema.TaggedEnum({
  ValueChanged: { id: Schema.String },
});

export const ixFilterGridSpec = {
  name: 'IxFilterGrid',
  props: Schema.Struct({
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String),
    ids: Schema.Array(Schema.String),
  }),
  model: Schema.Struct({
    active: Schema.String,
    focusSeq: Schema.Number,
    focusIndex: Schema.Number,
  }),
  message: ixFilterGridMessage,
  events: ixFilterGridEvents,
} as const;

export type IxFilterGridProps = typeof ixFilterGridSpec.props.Type;
export type IxFilterGridModel = typeof ixFilterGridSpec.model.Type;

export function initialIxFilterGridActive(props: IxFilterGridProps): string {
  const requested = props.defaultValue ?? props.ids[0] ?? '';
  return props.ids.includes(requested) ? requested : (props.ids[0] ?? '');
}

export function currentIxFilterGridActive(
  props: IxFilterGridProps,
  model: IxFilterGridModel,
): string {
  const requested = props.value ?? model.active;
  return props.ids.includes(requested) ? requested : (props.ids[0] ?? '');
}

export function nextIxFilterGridIndex(
  count: number,
  index: number,
  key: string,
): number | undefined {
  if (count <= 0) {
    return undefined;
  }
  if (key === 'ArrowRight' || key === 'ArrowDown') {
    return (index + 1) % count;
  }
  if (key === 'ArrowLeft' || key === 'ArrowUp') {
    return (index - 1 + count) % count;
  }
  if (key === 'Home') {
    return 0;
  }
  if (key === 'End') {
    return count - 1;
  }
  return undefined;
}

export type IxFilterGridCounts<T> = {
  readonly counts: Readonly<globalThis.Record<string, number>>;
  readonly visibleByFilter: Readonly<globalThis.Record<string, ReadonlyArray<T>>>;
};

export function partitionIxFilterGridItems<T>(
  items: ReadonlyArray<T>,
  filters: ReadonlyArray<IxFilterDefinition<T>>,
): IxFilterGridCounts<T> {
  const counts: globalThis.Record<string, number> = {};
  const visibleByFilter: globalThis.Record<string, T[]> = {};
  for (const filter of filters) {
    const { match } = filter;
    const matched: T[] = [];
    for (const item of items) {
      if (match(item)) {
        matched.push(item);
      }
    }
    counts[filter.id] = matched.length;
    visibleByFilter[filter.id] = matched;
  }
  return { counts, visibleByFilter };
}
