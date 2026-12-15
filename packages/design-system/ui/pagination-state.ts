import type {
  PaginationLabels,
  PaginationOptions,
  PaginationRangeItem,
} from '@repo/design-system/ui/pagination-options';
import { Schema } from 'effect';
import type { Component } from 'effect/ui';
import { UiSchema } from 'effect/ui';

const span = (from: number, to: number) =>
  globalThis.Array.from({ length: Math.max(0, to - from + 1) }, (_, index) => from + index);

/** `page` kept inside 1 to `count`. */
export function clampPage(page: number, count: number) {
  return Math.min(Math.max(1, Math.trunc(page)), Math.max(1, Math.trunc(count)));
}

/**
 * The pages to show for `count` pages around `page`: `boundaries` at each
 * end, `siblings` on each side of the current page, and a gap where pages
 * are skipped. The list always has the same length once `count` is large
 * enough, so the control does not change width as the page moves.
 */
export function paginationRange(
  count: number,
  page: number,
  siblings = 1,
  boundaries = 1,
): PaginationRangeItem[] {
  const last = Math.max(1, Math.trunc(count));
  const current = clampPage(page, last);
  if (last <= 2 * boundaries + 2 * siblings + 3) {
    return span(1, last);
  }
  // Inclusive edges, so a gap never stands for one page where the page itself would fit.
  if (current <= boundaries + siblings + 2) {
    return [
      ...span(1, 2 * siblings + boundaries + 2),
      'gap-end',
      ...span(last - boundaries + 1, last),
    ];
  }
  if (current >= last - boundaries - siblings - 1) {
    return [
      ...span(1, boundaries),
      'gap-start',
      ...span(last - 2 * siblings - boundaries - 1, last),
    ];
  }
  return [
    ...span(1, boundaries),
    'gap-start',
    ...span(current - siblings, current + siblings),
    'gap-end',
    ...span(last - boundaries + 1, last),
  ];
}

/** The words a whole pagination speaks and shows, with the English defaults filled in. */
export function paginationLabels(labels: PaginationLabels = {}) {
  return {
    nav: labels.nav ?? 'Pagination',
    previous: labels.previous ?? 'Previous',
    next: labels.next ?? 'Next',
    previousPage: labels.previousPage ?? 'Go to previous page',
    nextPage: labels.nextPage ?? 'Go to next page',
    page: labels.page ?? ((page: string) => `Page ${page}`),
    more: labels.more ?? 'More pages',
  };
}

export const paginationMessage = UiSchema.TaggedEnum({ Selected: { page: Schema.Number } });
export const paginationEvents = UiSchema.TaggedEnum({ Changed: { page: Schema.Number } });
export const paginationSpec = {
  name: 'DesignSystemPagination',
  props: Schema.Struct({
    count: Schema.Number,
    page: Schema.optional(Schema.Number),
    defaultPage: Schema.optional(Schema.Number),
  }),
  model: Schema.Struct({ page: Schema.Number }),
  message: paginationMessage,
  events: paginationEvents,
} as const;
type Props = typeof paginationSpec.props.Type;
type Model = typeof paginationSpec.model.Type;
type Update = Component.Update<
  Model,
  typeof paginationMessage.Type,
  typeof paginationEvents.Type,
  Props
>;

/** The page a pagination shows: the controlled one, or the one it keeps. */
export const currentPage = (props: Props, model: Model) =>
  clampPage(props.page ?? model.page, props.count);

export const paginationState = {
  init: ($: { readonly props: Props }) => ({
    page: clampPage($.props.defaultPage ?? 1, $.props.count),
  }),
  update: {
    Selected: ($: Update, { page }: { readonly page: number }) => {
      const next = clampPage(page, $.props.count);
      if (next === currentPage($.props, $.model)) {
        return $.model;
      }
      return ($.props.page === undefined ? $.evolve({ page: next }) : $).emit(
        paginationEvents.Changed({ page: next }),
      );
    },
  },
};

export function paginationBindings<M>(options: PaginationOptions<M>) {
  return {
    key: options.key,
    props: { count: options.count, page: options.page, defaultPage: options.defaultPage },
    onEmit: { Changed: ({ page }: { readonly page: number }) => options.onPageChange?.(page) },
  };
}
