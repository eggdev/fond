import type { IxPaginationItem } from '@repo/design-system/ui/ix-pagination-options';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

const range = (from: number, to: number): number[] =>
  globalThis.Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);

export function clampIxPage(value: number, count: number): number {
  return Math.min(Math.max(1, Math.trunc(value)), Math.max(1, Math.trunc(count)));
}

export function paginateIx(
  page: number,
  count: number,
  siblings: number,
  boundaries: number,
): IxPaginationItem[] {
  const safeCount = Math.max(1, Math.trunc(count));
  const current = clampIxPage(page, safeCount);
  const total = 2 * boundaries + 2 * siblings + 3;
  if (safeCount <= total) {
    return range(1, safeCount);
  }
  const nearStart = current < boundaries + siblings + 2;
  const nearEnd = current > safeCount - boundaries - siblings - 1;
  if (nearStart) {
    return [
      ...range(1, 2 * siblings + boundaries + 2),
      'gap-r',
      ...range(safeCount - boundaries + 1, safeCount),
    ];
  }
  if (nearEnd) {
    return [
      ...range(1, boundaries),
      'gap-l',
      ...range(safeCount - 2 * siblings - boundaries - 1, safeCount),
    ];
  }
  return [
    ...range(1, boundaries),
    'gap-l',
    ...range(current - siblings, current + siblings),
    'gap-r',
    ...range(safeCount - boundaries + 1, safeCount),
  ];
}

export function ixPaginationSlotWidth(count: number): number {
  const digits = String(Math.max(1, Math.trunc(count))).length;
  return Math.max(32, 18 + digits * 8);
}

export const ixPaginationGap = 4;

export const ixPaginationMessage = UiSchema.TaggedEnum({
  Went: { page: Schema.Number },
});

export const ixPaginationEvents = UiSchema.TaggedEnum({
  ChangedPage: { page: Schema.Number },
});

export const ixPaginationSpec = {
  name: 'IxPagination',
  props: Schema.Struct({
    count: Schema.Number,
    page: Schema.optional(Schema.Number),
    defaultPage: Schema.optional(Schema.Number),
    siblings: Schema.Number,
    boundaries: Schema.Number,
  }),
  model: Schema.Struct({
    internal: Schema.Number,
    spoken: Schema.String,
  }),
  message: ixPaginationMessage,
  events: ixPaginationEvents,
} as const;

export type IxPaginationProps = typeof ixPaginationSpec.props.Type;
export type IxPaginationModel = typeof ixPaginationSpec.model.Type;

export function deriveIxPagination(props: IxPaginationProps, model: IxPaginationModel) {
  const safeCount = Math.max(1, Math.trunc(props.count));
  const page = clampIxPage(props.page ?? model.internal, safeCount);
  const items = paginateIx(page, safeCount, props.siblings, props.boundaries);
  return {
    page,
    count: safeCount,
    items,
    thumbIndex: Math.max(0, items.indexOf(page)),
    canPrev: page > 1,
    canNext: page < safeCount,
  };
}
